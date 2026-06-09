from __future__ import annotations

import httpx


class DiscordAlerts:
    async def send(self, webhook_url: str, text: str) -> bool:
        url = webhook_url.strip()
        if not url.startswith("https://discord.com/api/webhooks/"):
            return False

        payload = {
            "content": text[:2000],
            "username": "AegisIQ",
        }
        async with httpx.AsyncClient(timeout=12) as client:
            response = await client.post(url, json=payload)
            return response.is_success


discord_alerts = DiscordAlerts()
