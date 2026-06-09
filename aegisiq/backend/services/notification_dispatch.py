from __future__ import annotations

import logging
from datetime import datetime, time
from typing import Any

from sqlalchemy.orm import Session

from alerts.discord import discord_alerts
from alerts.telegram import telegram_alerts
from database.session import SessionLocal
from services.notification_settings import (
    effective_discord_webhook,
    effective_telegram_bot_token,
    effective_telegram_chat_id,
    get_or_create_settings,
)

logger = logging.getLogger(__name__)


def _parse_hhmm(value: str) -> time | None:
    try:
        hour, minute = value.split(":")
        return time(hour=int(hour), minute=int(minute))
    except (ValueError, AttributeError):
        return None


def _in_quiet_hours(settings: dict[str, Any]) -> bool:
    quiet = settings.get("quietHours", {})
    if not quiet.get("enabled"):
        return False
    start = _parse_hhmm(str(quiet.get("start", "22:00")))
    end = _parse_hhmm(str(quiet.get("end", "08:00")))
    if not start or not end:
        return False

    now = datetime.now().time()
    if start <= end:
        return start <= now <= end
    return now >= start or now <= end


def _category_enabled(settings: dict[str, Any], category: str) -> bool:
    return bool(settings.get("categories", {}).get(category, {}).get("enabled", True))


def _min_confidence(settings: dict[str, Any]) -> int:
    return int(settings.get("aiSensitivity", {}).get("confidenceThreshold", 60))


def _frequency_allows(priority: str, frequency: str) -> bool:
    if frequency == "high":
        return True
    if frequency == "medium":
        return priority in {"critical", "high", "medium"}
    return priority in {"critical", "high"}


def _alert_priority(confidence: int, signal: str) -> str:
    if "exploit" in signal.lower() or "risk_review" in signal.lower():
        return "critical"
    if confidence >= 85:
        return "critical"
    if confidence >= 70:
        return "high"
    if confidence >= 50:
        return "medium"
    return "low"


async def _send_channels(settings: dict[str, Any], text: str) -> dict[str, bool]:
    results: dict[str, bool] = {"telegram": False, "discord": False}

    telegram_channel = settings.get("channels", {}).get("telegram", {})
    if telegram_channel.get("enabled"):
        chat_id = effective_telegram_chat_id(settings)
        token = effective_telegram_bot_token()
        if chat_id and token:
            results["telegram"] = await telegram_alerts.send(text, chat_id=chat_id, bot_token=token)

    discord_channel = settings.get("channels", {}).get("discord", {})
    if discord_channel.get("enabled"):
        webhook = effective_discord_webhook(settings)
        if webhook:
            results["discord"] = await discord_alerts.send(webhook, text)

    return results


async def dispatch_whale_alert(
    event: dict[str, Any],
    signals: list[dict[str, Any]],
    consensus: dict[str, Any],
    *,
    client_id: str = "default",
) -> dict[str, Any]:
    with SessionLocal() as db:
        settings = get_or_create_settings(db, client_id)

    if not _category_enabled(settings, "whale"):
        return {"sent": False, "reason": "whale category disabled"}

    amount = float(event.get("amount", 0))
    primary = signals[0] if signals else {}
    confidence = int(primary.get("confidence", consensus.get("confidence", 50)))
    if confidence < _min_confidence(settings):
        return {"sent": False, "reason": "below confidence threshold"}

    priority = _alert_priority(confidence, str(primary.get("signal", "")))
    frequency = str(settings.get("aiSensitivity", {}).get("alertFrequency", "medium"))
    if not _frequency_allows(priority, frequency):
        return {"sent": False, "reason": "filtered by alert frequency"}

    if _in_quiet_hours(settings) and priority not in {"critical"}:
        return {"sent": False, "reason": "quiet hours"}

    bridge_signal = next((s for s in signals if s.get("agent") == "BridgeAgent"), None)
    if bridge_signal and _category_enabled(settings, "bridge"):
        bridge_note = f"\nBridge: {bridge_signal.get('signal')} ({bridge_signal.get('confidence')}%)"
    else:
        bridge_note = ""

    text = (
        f"🐋 AegisIQ Whale Alert\n"
        f"Amount: {amount:.2f} {event.get('token', 'MNT')}\n"
        f"Wallet: {event.get('to') or event.get('from')}\n"
        f"Signal: {primary.get('signal', 'unknown')}\n"
        f"Confidence: {confidence}%\n"
        f"Consensus: {consensus.get('direction', 'neutral')} ({consensus.get('confidence', 0)}%)"
        f"{bridge_note}"
    )

    results = await _send_channels(settings, text)
    sent = any(results.values())
    return {"sent": sent, "channels": results}


async def dispatch_test_message(channel: str, payload: dict[str, Any]) -> dict[str, Any]:
    with SessionLocal() as db:
        settings = get_or_create_settings(db, payload.get("clientId", "default"))

    if channel == "telegram":
        settings = _deep_patch_channel(settings, "telegram", payload)
        chat_id = effective_telegram_chat_id(settings)
        token = effective_telegram_bot_token()
        if not token:
            return {"ok": False, "error": "TELEGRAM_BOT_TOKEN missing in backend .env"}
        if not chat_id:
            return {"ok": False, "error": "Telegram chat ID required"}
        ok = await telegram_alerts.send(
            "✅ AegisIQ Telegram connected — test alert delivered.",
            chat_id=chat_id,
            bot_token=token,
        )
        return {"ok": ok, "error": None if ok else "Telegram API rejected the message"}

    if channel == "discord":
        settings = _deep_patch_channel(settings, "discord", payload)
        webhook = (payload.get("webhookUrl") or effective_discord_webhook(settings) or "").strip()
        if not webhook:
            return {"ok": False, "error": "Discord webhook URL required"}
        ok = await discord_alerts.send(webhook, "✅ AegisIQ Discord connected — test alert delivered.")
        return {"ok": ok, "error": None if ok else "Discord webhook rejected the message"}

    return {"ok": False, "error": f"Unknown channel: {channel}"}


def _deep_patch_channel(settings: dict[str, Any], channel: str, payload: dict[str, Any]) -> dict[str, Any]:
    channels = settings.setdefault("channels", {})
    entry = channels.setdefault(channel, {})
    if channel == "telegram" and payload.get("chatId"):
        entry["chatId"] = payload["chatId"]
        entry["enabled"] = True
    if channel == "discord" and payload.get("webhookUrl"):
        entry["webhookUrl"] = payload["webhookUrl"]
        entry["enabled"] = True
    return settings
