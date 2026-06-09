from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "AegisIQ Backend"
    environment: str = "development"
    host: str = "0.0.0.0"
    port: int = 8000
    bootstrap_agents_on_startup: bool = False
    cors_origins: str = (
        "http://localhost:3000,"
        "http://127.0.0.1:3000,"
        "http://localhost:3001,"
        "http://127.0.0.1:3001"
    )
    cors_origin_regex: str | None = r"https://.*\.vercel\.app"
    database_url: str = "sqlite:///./aegisiq.db"
    mantle_rpc_url: str = "https://rpc.sepolia.mantle.xyz"
    contract_address: str = "0x42CF3742024Df63b4aEF53345349BBFE27C8Ee96"
    private_key: str | None = None
    openai_api_key: str | None = None
    whale_threshold_mnt: float = 500
    monitor_poll_seconds: int = 8
    chain_start_block: int | None = None
    indexer_start_block: int | None = None
    indexer_initial_lookback: int = 100
    indexer_max_blocks_per_scan: int = 25
    event_indexer_poll_seconds: int = 6
    rpc_timeout_seconds: int = 10
    telegram_bot_token: str | None = None
    telegram_chat_id: str | None = None
    defillama_pro_api_key: str | None = None

    @field_validator(
        "private_key",
        "openai_api_key",
        "chain_start_block",
        "indexer_start_block",
        "telegram_bot_token",
        "telegram_chat_id",
        "defillama_pro_api_key",
        mode="before",
    )
    @classmethod
    def blank_to_none(cls, value):
        if value == "":
            return None
        return value

    model_config = SettingsConfigDict(
        env_file=(Path(__file__).resolve().parents[1] / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def whale_threshold_wei(self) -> int:
        return int(self.whale_threshold_mnt * 10**18)

    @property
    def is_production(self) -> bool:
        return self.environment.lower() in {"production", "prod"}

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
