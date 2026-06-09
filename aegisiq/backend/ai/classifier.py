import json
from typing import Any

from openai import OpenAI

from config.settings import get_settings


class AIClassifier:
    def __init__(self) -> None:
        self.settings = get_settings()
        self.client = OpenAI(api_key=self.settings.openai_api_key) if self.settings.openai_api_key else None

    async def classify_whale_activity(self, event: dict[str, Any]) -> dict[str, Any]:
        if not self.client:
            return self._heuristic_classification(event)

        prompt = (
            "Classify this on-chain whale activity for AegisIQ. "
            "Return compact JSON with signal, confidence, reason, direction, and risk_score.\n\n"
            f"Event: {json.dumps(event, default=str)}"
        )

        response = self.client.chat.completions.create(
            model="gpt-4.1-mini",
            messages=[
                {"role": "system", "content": "You are a crypto market intelligence analyst. Return valid JSON only."},
                {"role": "user", "content": prompt},
            ],
            temperature=0.2,
        )
        content = response.choices[0].message.content or "{}"
        return json.loads(content)

    def _heuristic_classification(self, event: dict[str, Any]) -> dict[str, Any]:
        amount = float(event.get("amount", 0))
        to_address = str(event.get("to") or "")
        from_address = str(event.get("from") or "")

        signal = "accumulation"
        direction = "bullish"
        risk_score = 22
        reason = f"Large native transfer of {amount:.2f} MNT detected."

        if to_address == "0x0000000000000000000000000000000000000000":
            signal = "exit_liquidity"
            direction = "bearish"
            risk_score = 72
            reason = "Large transfer to the zero address pattern needs review."
        elif from_address.lower() == to_address.lower():
            signal = "unknown"
            direction = "neutral"
            risk_score = 45

        confidence = min(95, max(55, int(amount / 10)))
        return {
            "signal": signal,
            "confidence": confidence,
            "reason": reason,
            "direction": direction,
            "risk_score": risk_score,
        }


classifier = AIClassifier()
