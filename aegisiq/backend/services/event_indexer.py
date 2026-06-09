from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime
from typing import Any

from sqlalchemy.orm import Session

from config.settings import get_settings
from database.models import IndexedEvent, IndexerCursor
from database.session import SessionLocal
from services.blockchain import blockchain
from services.contract import contract_service
from websocket.socket import manager

logger = logging.getLogger(__name__)

INDEXED_EVENT_NAMES = (
    "Registered",
    "VoteCast",
    "WalletClassified",
    "EpochFinalised",
    "FeedbackGiven",
    "ValidationRecorded",
)

CURSOR_NAME = "contract_events"


def _serialize_value(value: Any) -> Any:
    if hasattr(value, "hex"):
        try:
            return value.hex()
        except TypeError:
            return str(value)
    if isinstance(value, (list, tuple)):
        return [_serialize_value(item) for item in value]
    if isinstance(value, dict):
        return {key: _serialize_value(val) for key, val in value.items()}
    if isinstance(value, bytes):
        return value.hex()
    return value


def serialize_event_args(args: Any) -> dict[str, Any]:
    if args is None:
        return {}
    payload = dict(args)
    return {key: _serialize_value(val) for key, val in payload.items()}


class ContractEventIndexer:
    def __init__(self) -> None:
        self.settings = get_settings()
        self.running = False
        self._block_timestamp_cache: dict[int, int] = {}

    def _block_timestamp(self, block_number: int) -> int:
        if block_number in self._block_timestamp_cache:
            return self._block_timestamp_cache[block_number]
        block = blockchain.get_block(block_number, full_transactions=False)
        timestamp = int(block.get("timestamp", 0))
        self._block_timestamp_cache[block_number] = timestamp
        if len(self._block_timestamp_cache) > 500:
            oldest = min(self._block_timestamp_cache)
            self._block_timestamp_cache.pop(oldest, None)
        return timestamp

    def _get_cursor(self, db: Session) -> int | None:
        row = db.query(IndexerCursor).filter(IndexerCursor.name == CURSOR_NAME).one_or_none()
        return row.last_block if row else None

    def _set_cursor(self, db: Session, block_number: int) -> None:
        row = db.query(IndexerCursor).filter(IndexerCursor.name == CURSOR_NAME).one_or_none()
        if row:
            row.last_block = block_number
            row.updated_at = datetime.utcnow()
        else:
            db.add(IndexerCursor(name=CURSOR_NAME, last_block=block_number))
        db.commit()

    def _initial_start_block(self, latest: int) -> int:
        if self.settings.indexer_start_block is not None:
            return max(0, int(self.settings.indexer_start_block))
        if self.settings.chain_start_block is not None:
            return max(0, int(self.settings.chain_start_block))

        lookback = max(1, int(self.settings.indexer_initial_lookback))
        return max(0, latest - lookback)

    async def start(self) -> None:
        self.running = True
        logger.info("Contract event indexer loop started")
        while self.running:
            try:
                await self.poll_once()
            except Exception:
                logger.exception("Contract indexer poll failed")
            await asyncio.sleep(self.settings.event_indexer_poll_seconds)

    def stop(self) -> None:
        self.running = False

    async def poll_once(self) -> dict[str, Any]:
        result = await asyncio.to_thread(self._poll_once_sync)
        broadcasts = result.pop("broadcasts", None) or []
        for payload in broadcasts:
            await manager.broadcast(payload)
        return result

    def _poll_once_sync(self) -> dict[str, Any]:
        if not blockchain.is_connected():
            return {"indexed": 0, "error": "RPC not connected"}

        latest = blockchain.latest_block()
        with SessionLocal() as db:
            cursor = self._get_cursor(db)
            from_block = (cursor + 1) if cursor is not None else self._initial_start_block(latest)
            if from_block > latest:
                return {"indexed": 0, "from_block": from_block, "to_block": latest, "last_block": cursor}

            max_blocks = max(1, int(self.settings.indexer_max_blocks_per_scan))
            to_block = min(latest, from_block + max_blocks - 1)

            indexed = 0
            broadcasts: list[dict[str, Any]] = []
            for block_number in range(from_block, to_block + 1):
                if not self.running:
                    break
                for event_name in INDEXED_EVENT_NAMES:
                    count, payloads = self._index_event_range(db, event_name, block_number, block_number)
                    indexed += count
                    broadcasts.extend(payloads)
                self._set_cursor(db, block_number)

            return {
                "indexed": indexed,
                "from_block": from_block,
                "to_block": to_block,
                "last_block": self._get_cursor(db),
                "latest_block": latest,
                "broadcasts": broadcasts,
            }

    def _index_event_range(
        self,
        db: Session,
        event_name: str,
        from_block: int,
        to_block: int,
    ) -> tuple[int, list[dict[str, Any]]]:
        event = getattr(contract_service.contract.events, event_name, None)
        if event is None:
            return 0, []

        count = 0
        broadcasts: list[dict[str, Any]] = []
        try:
            logs = event.get_logs(from_block=from_block, to_block=to_block)
        except Exception:
            return 0, []

        for log in logs:
            tx_hash = log["transactionHash"].hex() if hasattr(log["transactionHash"], "hex") else str(log["transactionHash"])
            log_index = int(log["logIndex"])
            exists = (
                db.query(IndexedEvent.id)
                .filter(IndexedEvent.tx_hash == tx_hash, IndexedEvent.log_index == log_index)
                .first()
            )
            if exists:
                continue

            block_number = int(log["blockNumber"])
            args = serialize_event_args(log["args"])
            row = IndexedEvent(
                event_name=event_name,
                block_number=block_number,
                block_timestamp=self._block_timestamp(block_number),
                tx_hash=tx_hash,
                log_index=log_index,
                args_json=json.dumps(args),
            )
            db.add(row)
            count += 1
            broadcasts.append(
                {
                    "type": "contract_event",
                    "event": event_name,
                    "args": args,
                    "tx_hash": tx_hash,
                    "block_number": block_number,
                }
            )

        if count:
            db.commit()

        return count, broadcasts


event_indexer = ContractEventIndexer()
