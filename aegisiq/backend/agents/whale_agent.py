from typing import Any

from ai.classifier import classifier


class WhaleAgent:
    name = "WhaleAgent"

    async def analyze(self, event: dict[str, Any]) -> dict[str, Any]:
        classification = await classifier.classify_whale_activity(event)
        return {
            "agent": self.name,
            "wallet": event.get("to") or event.get("from"),
            "tx_hash": event.get("tx_hash"),
            **classification,
        }


whale_agent = WhaleAgent()
