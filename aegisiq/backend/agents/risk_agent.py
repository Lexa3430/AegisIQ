class RiskAgent:
    name = "RiskAgent"

    async def analyze(self, event: dict) -> dict:
        amount = float(event.get("amount", 0))
        risk_score = 80 if amount > 10_000 else 40
        return {
            "agent": self.name,
            "signal": "risk_review" if risk_score >= 70 else "normal_large_flow",
            "confidence": 70 if risk_score >= 70 else 55,
            "reason": "Risk model flagged unusually large movement." if risk_score >= 70 else "Large transfer, no exploit heuristic matched.",
            "wallet": event.get("from"),
            "tx_hash": event.get("tx_hash"),
            "direction": "bearish" if risk_score >= 70 else "neutral",
            "risk_score": risk_score,
        }


risk_agent = RiskAgent()
