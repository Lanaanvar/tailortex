from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

API_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    direct_database_url: str
    database_url: str | None = None

    google_client_id: str | None = None
    authorized_google_email: str | None = None


    frontend_origin: str = "http://localhost:3000"
    session_cookie_secure: bool = False


    model_config = SettingsConfigDict(
        env_file=API_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


def get_settings() -> Settings:
    return Settings()
