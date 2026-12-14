from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


# Resolve backend directory
BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    DATABASE_URL: str
    FRONTEND_URL: str = "http://localhost:3000"

    # JWT Authentication Settings
    SECRET_KEY: str
    ALGORITHM: str = "HS256"

    # Access Token: 5 minutes
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 5

    # Refresh Token: 7 days
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()