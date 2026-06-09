class ConsensusAgent:
    name = "ConsensusAgent"

    def combine(self, signals: list[dict]) -> dict:
        if not signals:
            return {"direction": "neutral", "confidence": 0, "index": 0}

        score = 0
        total_weight = 0
        for signal in signals:
            confidence = int(signal.get("confidence", 0))
            direction = signal.get("direction", "neutral")
            total_weight += confidence
            if direction == "bullish":
                score += confidence
            elif direction == "bearish":
                score -= confidence

        index = score / total_weight if total_weight else 0
        direction = "bullish" if index > 0.15 else "bearish" if index < -0.15 else "neutral"
        return {
            "agent": self.name,
            "direction": direction,
            "confidence": min(100, abs(int(index * 100))),
            "index": round(index, 4),
        }


consensus_agent = ConsensusAgent()
