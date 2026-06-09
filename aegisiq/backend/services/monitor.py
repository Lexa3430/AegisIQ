import asyncio
from datetime import datetime
from typing import Any

from sqlalchemy.orm import Session

from agents.bridge_agent import bridge_agent
from agents.consensus_agent import consensus_agent
from agents.risk_agent import risk_agent
from agents.whale_agent import whale_agent
from services.notification_dispatch import dispatch_whale_alert
from config.settings import get_settings
from database.models import Signal, Transaction, Whale
from database.session import SessionLocal
from services.blockchain import blockchain
from services.agent_onchain import cast_panel_votes
from services.contract import contract_service
from websocket.socket import manager


class WhaleMonitor:
    def __init__(self) -> None:
        self.settings = get_settings()
        self.running = False
        self.last_scanned_block: int | None = self.settings.chain_start_block

    async def start(self) -> None:
        self.running = True
        if self.last_scanned_block is None:
            self.last_scanned_block = blockchain.latest_block()

        while self.running:
            await self.scan_once()
            await asyncio.sleep(self.settings.monitor_poll_seconds)

    def stop(self) -> None:
        self.running = False

    async def scan_once(self) -> list[dict[str, Any]]:
        latest = blockchain.latest_block()
        if self.last_scanned_block is None:
            self.last_scanned_block = latest

        alerts: list[dict[str, Any]] = []
        start = self.last_scanned_block + 1
        for block_number in range(start, latest + 1):
            block = blockchain.get_block(block_number, full_transactions=True)
            for tx in block.get("transactions", []):
                event = self._event_from_tx(tx, block_number)
                if event:
                    alerts.append(await self.handle_whale_event(event))

            self.last_scanned_block = block_number

        return alerts

    def _event_from_tx(self, tx: Any, block_number: int) -> dict[str, Any] | None:
        value = int(tx.get("value", 0))
        if value < self.settings.whale_threshold_wei:
            return None

        to_address = tx.get("to")
        to_is_contract = False
        if to_address:
            try:
                code = blockchain.web3.eth.get_code(to_address)
                to_is_contract = bool(code and code != b"")
            except Exception:
                to_is_contract = False

        tx_input = tx.get("input")
        input_data = "0x" if tx_input in (None, "") else (tx_input.hex() if hasattr(tx_input, "hex") else str(tx_input))

        return {
            "type": "native_transfer",
            "from": tx.get("from"),
            "to": to_address,
            "value_wei": value,
            "amount": blockchain.native_amount(value),
            "token": "MNT",
            "tx_hash": tx.get("hash").hex() if hasattr(tx.get("hash"), "hex") else str(tx.get("hash")),
            "block_number": block_number,
            "input_data": input_data,
            "to_is_contract": to_is_contract,
            "timestamp": datetime.utcnow().isoformat(),
        }

    async def handle_whale_event(self, event: dict[str, Any]) -> dict[str, Any]:
        whale_signal = await whale_agent.analyze(event)
        risk_signal = await risk_agent.analyze(event)
        bridge_signal = await bridge_agent.analyze(event)
        signals = [whale_signal, risk_signal, bridge_signal]
        consensus = consensus_agent.combine(signals)

        with SessionLocal() as db:
            self._persist_event(db, event, signals)

        payload = {
            "type": "whale_alert",
            "message": f"Whale moved {event['amount']:.2f} {event['token']}",
            "event": event,
            "signals": signals,
            "consensus": consensus,
        }
        await manager.broadcast(payload)
        notification_result = await dispatch_whale_alert(event, signals, consensus)
        if notification_result.get("channels"):
            payload["notifications"] = notification_result

        onchain_result = cast_panel_votes(signals, event)
        if onchain_result.get("vote_txs") or onchain_result.get("classification_tx_hash"):
            payload["onchain"] = onchain_result
        elif onchain_result.get("reason"):
            payload["onchain_skipped"] = onchain_result.get("reason")
        elif onchain_result.get("errors"):
            payload["contract_error"] = "; ".join(onchain_result["errors"])

        agent_id = int(event.get("agent_id", 0) or 0)
        if agent_id and contract_service.can_write():
            try:
                payload["vote_tx_hash"] = contract_service.cast_vote(agent_id, consensus)
                payload["classification_tx_hash"] = contract_service.classify_wallet(
                    agent_id, event.get("to"), whale_signal
                )
            except Exception as exc:
                payload["contract_error"] = str(exc)

        return payload

    def _persist_event(self, db: Session, event: dict[str, Any], signals: list[dict[str, Any]]) -> None:
        from_wallet = event.get("from") or ""
        to_wallet = event.get("to") or ""
        wallet = to_wallet or from_wallet
        direction = "in" if wallet == to_wallet else "out"
        whale = db.query(Whale).filter(Whale.wallet == wallet).one_or_none()
        if whale:
            whale.label = signals[0]["signal"]
            whale.risk_score = float(signals[0]["risk_score"])
        else:
            db.add(Whale(wallet=wallet, label=signals[0]["signal"], risk_score=float(signals[0]["risk_score"])))

        existing_tx = db.query(Transaction).filter(Transaction.tx_hash == event["tx_hash"]).one_or_none()
        if existing_tx:
            db.commit()
            return

        db.add(
            Transaction(
                wallet=wallet,
                from_wallet=from_wallet,
                amount=float(event["amount"]),
                token=event["token"],
                direction=direction,
                tx_hash=event["tx_hash"],
                block_number=int(event["block_number"]),
            )
        )
        for signal in signals:
            db.add(
                Signal(
                    agent=signal["agent"],
                    signal=signal["signal"],
                    confidence=int(signal["confidence"]),
                    reason=signal["reason"],
                    wallet=wallet,
                    tx_hash=event["tx_hash"],
                )
            )
        db.commit()


monitor = WhaleMonitor()
