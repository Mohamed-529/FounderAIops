"""Application configuration and strict bounded-budget settings."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Providers
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_fallback_models: str = "gemini-3.8-flash,gemini-3.5-flash"
    tavily_api_key: str = ""

    # Storage: MongoDB Atlas when MONGODB_URI is provided; otherwise local JSON file store.
    mongodb_uri: str = ""
    mongodb_db_name: str = "founderops_ai"
    local_data_dir: str = "data"

    # API / CORS
    cors_allowed_origins: str = "*"

    @property
    def cors_origins_list(self) -> list[str]:
        raw = self.cors_allowed_origins.strip()
        if not raw or raw == "*":
            return ["*"]
        return [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]

    # Strict bounded research budget (Precision Over Scale)
    max_search_queries: int = 6
    max_results_per_query: int = 6
    max_target_businesses: int = 8
    max_total_page_fetches: int = 15
    max_pages_per_domain: int = 2
    fetch_timeout_seconds: int = 12
    max_page_chars: int = 12_000
    max_llm_retries: int = 2
    user_agent: str = "FounderOpsAI/0.1 (bounded public research; respectful fetching)"

    @property
    def local_store_path(self) -> Path:
        return Path(self.local_data_dir) / "missions.json"


@lru_cache
def get_settings() -> Settings:
    return Settings()
