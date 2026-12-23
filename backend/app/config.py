from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = BASE_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "FirstOption Sales Intelligence API"
    ENVIRONMENT: str = "development"  # development | production
    DEBUG: bool = False

    # PostgreSQL in production (Render injects DATABASE_URL starting with postgres:// or postgresql://)
    # Local fallback uses SQLite ONLY when DATABASE_URL is not configured.
    DATABASE_URL: str = ""

    JWT_SECRET_KEY: str = "dev-only-change-me-in-production-firstoption-2026"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60 * 12

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Bootstrap admin account (override via env in production)
    ADMIN_EMAIL: str = "admin@firstoptiontech.com"
    ADMIN_PASSWORD: str = "FirstOption@2026"
    ADMIN_NAME: str = "Executive Administrator"

    # Optional default path to real historical CSV for initial import CLI
    REAL_CSV_PATH: str = str(REPO_ROOT / "data" / "sales_data_2026.csv")

    @property
    def effective_database_url(self) -> str:
        url = (self.DATABASE_URL or "").strip()
        if not url:
            if self.ENVIRONMENT.lower() == "production":
                raise RuntimeError("DATABASE_URL must be set in production (PostgreSQL required).")
            db_path = BASE_DIR / "firstoption_local.db"
            return f"sqlite:///{db_path.as_posix()}"
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+psycopg2://", 1)
        elif url.startswith("postgresql://") and "+psycopg" not in url:
            url = url.replace("postgresql://", "postgresql+psycopg2://", 1)
        return url

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def is_postgres(self) -> bool:
        return self.effective_database_url.startswith("postgresql")


@lru_cache
def get_settings() -> Settings:
    return Settings()
