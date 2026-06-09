from __future__ import annotations

import json
import logging
from typing import Any

from sqlalchemy.orm import Session

from database.session import SessionLocal
from services.blockchain import blockchain
from services.contract import contract_service
from services.event_indexer import event_indexer, serialize_event_args

logger = logging.getLogger(__name__)

AGENT_PANEL: tuple[tuple[str, int, str], ...] = (
    ("WhaleAgent", 1, "aegisiq://agent/whale"),
    ("RiskAgent", 2, "aegisiq://agent/risk"),
    ("BridgeAgent", 3, "aegisiq://agent/bridge"),
)

AGENT_ID_TO_NAME = {agent_id: name for name, agent_id, _ in AGENT_PANEL}
AGENT_NAME_TO_ID = {name: agent_id for name, agent_id, _ in AGENT_PANEL}

# Populated at bootstrap from on-chain Registered events (falls back to defaults above).
PANEL_AGENT_IDS: dict[str, int] = dict(AGENT_NAME_TO_ID)


def agent_display_name(agent_id: str | int) -> str:
    key = str(agent_id)
    return AGENT_ID_TO_NAME.get(int(key) if key.isdigit() else -1, f"Agent #{key}")


def signal_vote_direction(signal: dict[str, Any]) -> str:
    direction = str(signal.get("direction", "")).lower()
    if direction in {"bullish", "bearish", "neutral"}:
        return direction
    label = str(signal.get("signal", "")).lower()
    if "bear" in label or "risk" in label or "sell" in label:
        return "bearish"
    if "neutral" in label:
        return "neutral"
    return "bullish"


def _agent_id_from_receipt(tx_hash: str) -> int | None:
    if not blockchain.is_connected():
        return None
    try:
        receipt = blockchain.web3.eth.wait_for_transaction_receipt(tx_hash, timeout=120)
    except Exception:
        return None

    for log in receipt["logs"]:
        if log["address"].lower() != contract_service.contract.address.lower():
            continue
        try:
            decoded = contract_service.contract.events.Registered().process_log(log)
            return int(decoded["args"]["agentId"])
        except Exception:
            continue
    return None


def _index_receipt_logs(tx_hash: str) -> int:
    from database.models import IndexedEvent

    if not blockchain.is_connected():
        return 0

    try:
        receipt = blockchain.web3.eth.wait_for_transaction_receipt(tx_hash, timeout=120)
    except Exception:
        logger.exception("Failed waiting for receipt %s", tx_hash)
        return 0

    indexed = 0
    block_number = int(receipt["blockNumber"])
    with SessionLocal() as db:
        for log in receipt["logs"]:
            if log["address"].lower() != contract_service.contract.address.lower():
                continue
            try:
                decoded = contract_service.contract.events.VoteCast().process_log(log)
            except Exception:
                try:
                    decoded = contract_service.contract.events.Registered().process_log(log)
                except Exception:
                    try:
                        decoded = contract_service.contract.events.WalletClassified().process_log(log)
                    except Exception:
                        continue

            event_name = decoded.event
            tx = tx_hash if tx_hash.startswith("0x") else f"0x{tx_hash}"
            tx = tx if len(tx) > 2 else tx_hash
            log_index = int(log["logIndex"])
            exists = (
                db.query(IndexedEvent.id)
                .filter(IndexedEvent.tx_hash == tx, IndexedEvent.log_index == log_index)
                .first()
            )
            if exists:
                continue

            args = serialize_event_args(decoded["args"])
            db.add(
                IndexedEvent(
                    event_name=event_name,
                    block_number=block_number,
                    block_timestamp=event_indexer._block_timestamp(block_number),
                    tx_hash=tx,
                    log_index=log_index,
                    args_json=json.dumps(args),
                )
            )
            indexed += 1

        if indexed:
            db.commit()
            try:
                event_indexer._set_cursor(db, block_number)
            except Exception:
                pass

    return indexed


def bootstrap_panel_agents() -> dict[str, Any]:
    global PANEL_AGENT_IDS

    if not contract_service.can_write():
        return {"ok": False, "reason": "PRIVATE_KEY not configured", "agent_ids": dict(PANEL_AGENT_IDS)}

    if not blockchain.is_connected():
        return {"ok": False, "reason": "RPC not connected", "agent_ids": dict(PANEL_AGENT_IDS)}

    total = contract_service.get_total_agents()
    registered: dict[str, int] = dict(PANEL_AGENT_IDS)
    txs: list[str] = []

    for name, default_id, uri in AGENT_PANEL:
        if registered.get(name) and registered[name] <= total:
            continue
        try:
            tx_hash = contract_service.register_agent(uri)
            txs.append(tx_hash)
            _index_receipt_logs(tx_hash)
            agent_id = _agent_id_from_receipt(tx_hash) or contract_service.get_total_agents()
            registered[name] = agent_id
            PANEL_AGENT_IDS[name] = agent_id
        except Exception as exc:
            logger.warning("Agent bootstrap failed for %s: %s", name, exc)

    PANEL_AGENT_IDS.update(registered)
    return {
        "ok": True,
        "agent_ids": registered,
        "register_txs": txs,
        "total_agents": contract_service.get_total_agents(),
    }


def cast_panel_votes(signals: list[dict[str, Any]], event: dict[str, Any]) -> dict[str, Any]:
    if not contract_service.can_write():
        return {"ok": False, "reason": "PRIVATE_KEY not configured"}

    if not blockchain.is_connected():
        return {"ok": False, "reason": "RPC not connected"}

    bootstrap = bootstrap_panel_agents()
    if not bootstrap.get("ok"):
        return bootstrap

    by_name = {signal.get("agent"): signal for signal in signals if signal.get("agent")}
    vote_txs: dict[str, str] = {}
    classify_tx: str | None = None
    errors: list[str] = []

    for name, default_id, _ in AGENT_PANEL:
        agent_id = PANEL_AGENT_IDS.get(name, default_id)
        signal = by_name.get(name)
        if not signal:
            continue
        try:
            vote_txs[name] = contract_service.cast_vote(agent_id, signal)
            _index_receipt_logs(vote_txs[name])
        except Exception as exc:
            message = str(exc)
            if "already voted" in message.lower():
                logger.info("Skipping %s vote: already voted this epoch", name)
            else:
                errors.append(f"{name}: {message}")
                logger.warning("Vote cast failed for %s: %s", name, exc)

    whale_signal = by_name.get("WhaleAgent")
    wallet = event.get("to") or event.get("from")
    if whale_signal and wallet:
        try:
            whale_id = PANEL_AGENT_IDS.get("WhaleAgent", 1)
            classify_tx = contract_service.classify_wallet(whale_id, wallet, whale_signal)
            _index_receipt_logs(classify_tx)
        except Exception as exc:
            errors.append(f"classify: {exc}")

    return {
        "ok": not errors,
        "vote_txs": vote_txs,
        "classification_tx_hash": classify_tx,
        "errors": errors,
        "bootstrap": bootstrap,
    }


def backfill_votes_from_signals(db: Session, limit: int = 20) -> dict[str, Any]:
    from database.models import Signal

    if not contract_service.can_write():
        return {"ok": False, "reason": "PRIVATE_KEY not configured"}

    rows = (
        db.query(Signal)
        .filter(Signal.tx_hash != "0xsimulation")
        .order_by(Signal.created_at.desc())
        .limit(limit * 3)
        .all()
    )
    by_tx: dict[str, list[dict[str, Any]]] = {}
    for row in rows:
        by_tx.setdefault(row.tx_hash, []).append(
            {
                "agent": row.agent,
                "signal": row.signal,
                "confidence": row.confidence,
                "reason": row.reason,
                "direction": _direction_from_signal_row(row),
                "tx_hash": row.tx_hash,
            }
        )

    cast_count = 0
    errors: list[str] = []
    for tx_hash, signals in list(by_tx.items())[:limit]:
        event = {"to": signals[0].get("wallet"), "from": "", "tx_hash": tx_hash}
        result = cast_panel_votes(signals, event)
        if result.get("vote_txs"):
            cast_count += len(result["vote_txs"])
        errors.extend(result.get("errors") or [])

    return {"ok": True, "cast_count": cast_count, "errors": errors}


def _direction_from_signal_row(row) -> str:
    label = row.signal.lower()
    if "bear" in label or "risk" in label or "sell" in label:
        return "bearish"
    if "neutral" in label:
        return "neutral"
    return "bullish"
