class BridgeAgent:
    name = "BridgeAgent"

    @staticmethod
    def _calldata_size(data: str | None) -> int:
        if not data or data == "0x":
            return 0
        return max(0, (len(data) - 2) // 2)

    async def analyze(self, event: dict) -> dict:
        amount = float(event.get("amount", 0))
        to_is_contract = bool(event.get("to_is_contract"))
        calldata_size = self._calldata_size(event.get("input_data"))
        tx_type = str(event.get("type") or "")

        if tx_type == "simulation":
            signal = "bridge_watch"
            confidence = 45
            reason = "Simulated transfer observed; bridge route cannot be verified from chain state."
            risk_score = 35
        elif to_is_contract and calldata_size >= 4:
            signal = "bridge_contract_interaction"
            confidence = 82
            reason = (
                f"Large transfer ({amount:.2f} MNT) sent to a contract with calldata "
                f"({calldata_size} bytes), consistent with bridge/router interaction."
            )
            risk_score = 62
        elif to_is_contract:
            signal = "bridge_watch"
            confidence = 64
            reason = (
                f"Large transfer ({amount:.2f} MNT) sent to a contract address. "
                "Contract flow detected, but calldata signature is weak for bridge confirmation."
            )
            risk_score = 48
        else:
            signal = "bridge_watch"
            confidence = 57
            reason = (
                f"Large wallet-to-wallet transfer ({amount:.2f} MNT) observed. "
                "No contract interaction fingerprint for a bridge route."
            )
            risk_score = 38

        return {
            "agent": self.name,
            "signal": signal,
            "confidence": confidence,
            "reason": reason,
            "wallet": event.get("to") or event.get("from"),
            "tx_hash": event.get("tx_hash"),
            "direction": "neutral",
            "risk_score": risk_score,
        }


bridge_agent = BridgeAgent()
