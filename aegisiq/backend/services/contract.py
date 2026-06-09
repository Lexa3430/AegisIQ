import json
from pathlib import Path
from typing import Any

from eth_account import Account

from config.settings import get_settings
from services.blockchain import blockchain


VOTE_BULLISH = 1
VOTE_NEUTRAL = 2
VOTE_BEARISH = 3

WALLET_INTENTS = {
    "unknown": 0,
    "accumulation": 1,
    "exit_liquidity": 2,
    "hedging": 3,
    "bridging": 4,
    "exploit": 5,
    "risk_review": 5,
}


class ContractService:
    def __init__(self) -> None:
        self.settings = get_settings()
        abi_path = Path(__file__).resolve().parents[1] / "abi/AIWhaleTracker.json"
        artifact_path = Path(__file__).resolve().parents[2] / "artifacts/contracts/AegisIQ.sol/AIWhaleTracker.json"
        abi_payload = json.loads(abi_path.read_text()) if abi_path.exists() else json.loads(artifact_path.read_text())
        abi = abi_payload["abi"] if isinstance(abi_payload, dict) and "abi" in abi_payload else abi_payload
        self.contract = blockchain.web3.eth.contract(
            address=blockchain.web3.to_checksum_address(self.settings.contract_address),
            abi=abi,
        )
        self.account = Account.from_key(self.settings.private_key) if self.settings.private_key else None

    def can_write(self) -> bool:
        return self.account is not None

    def get_total_agents(self) -> int:
        return int(self.contract.functions.totalAgents().call())

    def current_epoch(self) -> int:
        return int(self.contract.functions.currentEpoch().call())

    def direction_to_vote(self, direction: str) -> int:
        if direction == "bullish":
            return VOTE_BULLISH
        if direction == "bearish":
            return VOTE_BEARISH
        return VOTE_NEUTRAL

    def signal_to_intent(self, signal: str) -> int:
        return WALLET_INTENTS.get(signal, WALLET_INTENTS["unknown"])

    def _apply_fee_fields(self, tx: dict[str, Any]) -> None:
        """Mantle Sepolia uses EIP-1559; do not mix gasPrice with maxFeePerGas."""
        if tx.get("maxFeePerGas") or tx.get("maxPriorityFeePerGas"):
            tx.pop("gasPrice", None)
            return

        try:
            latest = blockchain.web3.eth.get_block("latest")
            base_fee = int(latest.get("baseFeePerGas") or 0)
        except Exception:
            base_fee = 0

        if base_fee > 0:
            priority = int(blockchain.web3.eth.max_priority_fee)
            tx["maxPriorityFeePerGas"] = priority
            tx["maxFeePerGas"] = base_fee * 2 + priority
            tx.pop("gasPrice", None)
        else:
            tx.setdefault("gasPrice", int(blockchain.web3.eth.gas_price))

    def _send_transaction(self, tx: dict[str, Any]) -> str:
        if not self.account:
            raise RuntimeError("PRIVATE_KEY is required for contract writes.")

        tx.setdefault("from", self.account.address)
        tx.setdefault("nonce", blockchain.web3.eth.get_transaction_count(self.account.address))
        tx.setdefault("chainId", blockchain.web3.eth.chain_id)
        self._apply_fee_fields(tx)

        estimated_gas = blockchain.web3.eth.estimate_gas(tx)
        tx.setdefault("gas", int(estimated_gas * 1.2))

        signed = self.account.sign_transaction(tx)
        tx_hash = blockchain.web3.eth.send_raw_transaction(signed.raw_transaction)
        return tx_hash.hex()

    def cast_vote(self, agent_id: int, signal: dict[str, Any], token: str = "0x0000000000000000000000000000000000000000") -> str:
        direction = self.direction_to_vote(signal.get("direction", "neutral"))
        confidence = int(signal.get("confidence", 50))
        rationale = signal.get("reason", "")[:240]
        tx = self.contract.functions.castVote(agent_id, direction, confidence, token, rationale).build_transaction()
        return self._send_transaction(tx)

    def classify_wallet(self, agent_id: int, wallet: str, signal: dict[str, Any]) -> str:
        intent = self.signal_to_intent(signal.get("signal", "unknown"))
        confidence = int(signal.get("confidence", 50))
        evidence_uri = signal.get("tx_hash", "")
        tx = self.contract.functions.classifyWallet(wallet, intent, confidence, evidence_uri, agent_id).build_transaction()
        return self._send_transaction(tx)

    def register_agent(self, uri: str) -> str:
        tx = self.contract.functions.register(uri).build_transaction()
        return self._send_transaction(tx)


contract_service = ContractService()
