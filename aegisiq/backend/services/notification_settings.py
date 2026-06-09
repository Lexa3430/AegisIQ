from __future__ import annotations

import json
from copy import deepcopy
from typing import Any

from sqlalchemy.orm import Session

from config.settings import get_settings
from database.models import NotificationSettings

DEFAULT_SETTINGS: dict[str, Any] = {
    "channels": {
        "telegram": {"enabled": False, "chatId": ""},
        "discord": {"enabled": False, "webhookUrl": ""},
        "push": {"enabled": True},
        "sound": {"enabled": True},
    },
    "categories": {
        "consensus": {"enabled": True, "threshold": 10},
        "whale": {"enabled": True, "threshold": 1_000_000},
        "price": {"enabled": True, "threshold": 5},
        "portfolio": {"enabled": True, "threshold": 10},
        "exploit": {"enabled": True, "threshold": 0},
        "bridge": {"enabled": True, "threshold": 5_000_000},
    },
    "quietHours": {"enabled": False, "start": "22:00", "end": "08:00"},
    "aiSensitivity": {"alertFrequency": "medium", "confidenceThreshold": 60},
    "thresholds": {
        "whaleMin": 1_000_000,
        "priceChange": 5,
        "consensusShift": 10,
    },
}


def _deep_merge(base: dict[str, Any], patch: dict[str, Any]) -> dict[str, Any]:
    merged = deepcopy(base)
    for key, value in patch.items():
        if isinstance(value, dict) and isinstance(merged.get(key), dict):
            merged[key] = _deep_merge(merged[key], value)
        else:
            merged[key] = value
    return merged


def get_or_create_settings(db: Session, client_id: str = "default") -> dict[str, Any]:
    row = db.query(NotificationSettings).filter(NotificationSettings.client_id == client_id).one_or_none()
    if not row:
        return deepcopy(DEFAULT_SETTINGS)

    try:
        stored = json.loads(row.settings_json)
    except json.JSONDecodeError:
        stored = {}
    return _deep_merge(DEFAULT_SETTINGS, stored)


def save_settings(db: Session, payload: dict[str, Any], client_id: str = "default") -> dict[str, Any]:
    merged = _deep_merge(get_or_create_settings(db, client_id), payload)
    row = db.query(NotificationSettings).filter(NotificationSettings.client_id == client_id).one_or_none()
    if row:
        row.settings_json = json.dumps(merged)
    else:
        db.add(NotificationSettings(client_id=client_id, settings_json=json.dumps(merged)))
    db.commit()
    return merged


def effective_telegram_chat_id(settings: dict[str, Any]) -> str | None:
    env = get_settings()
    chat_id = (settings.get("channels", {}).get("telegram", {}).get("chatId") or "").strip()
    if chat_id:
        return chat_id
    if settings.get("channels", {}).get("telegram", {}).get("enabled") and env.telegram_chat_id:
        return env.telegram_chat_id
    return env.telegram_chat_id if env.telegram_bot_token and env.telegram_chat_id else None


def effective_discord_webhook(settings: dict[str, Any]) -> str | None:
    webhook = (settings.get("channels", {}).get("discord", {}).get("webhookUrl") or "").strip()
    return webhook or None


def effective_telegram_bot_token() -> str | None:
    return get_settings().telegram_bot_token
