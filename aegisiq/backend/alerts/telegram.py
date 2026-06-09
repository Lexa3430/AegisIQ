import httpx

from config.settings import get_settings


class TelegramAlerts:
    def __init__(self) -> None:
        self.settings = get_settings()

    async def send(
        self,
        text: str,
        *,
        chat_id: str | None = None,
        bot_token: str | None = None,
    ) -> bool:
        token = bot_token or self.settings.telegram_bot_token
        target_chat = chat_id or self.settings.telegram_chat_id
        if not token or not target_chat:
            return False

        url = f"https://api.telegram.org/bot{token}/sendMessage"
        async with httpx.AsyncClient(timeout=12) as client:
            response = await client.post(url, json={"chat_id": target_chat, "text": text})
            return response.is_success


telegram_alerts = TelegramAlerts()
