from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore", case_sensitive=False)
    app_name: str = "DocChat AI"
    app_env: Literal["development", "production", "test"] = "development"
    database_url: str = f"sqlite:///{ROOT / 'docchat.db'}"
    jwt_secret: str = Field(min_length=32)
    jwt_expire_minutes: int = Field(60, ge=5, le=1440)
    google_client_id: str = ""
    google_nonce_expire_seconds: int = Field(300, ge=60, le=900)
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_from_name: str = "DocChat AI"
    smtp_mode: Literal["starttls", "ssl", "plain"] = "starttls"
    allowed_email_domains: str = ""
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    groq_model_mini: str = "llama-3.1-8b-instant"
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    embedding_dim: int = 384
    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: str = ""
    qdrant_collection: str = "docchat_chunks_v2"
    redis_url: str = "redis://localhost:6379/0"
    upload_dir: Path = ROOT / "uploads"
    max_upload_mb: int = Field(25, ge=1, le=100)
    max_pdf_pages: int = Field(500, ge=1, le=2000)
    max_chunks: int = Field(5000, ge=1, le=20000)
    top_k: int = Field(6, ge=1, le=20)
    max_corrections: int = Field(2, ge=0, le=3)
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"
    host_email: str = ""

    @model_validator(mode="after")
    def validate_security(self):
        if not self.database_url.startswith("sqlite:"):
            raise ValueError("This release is designed for SQLite")
        if self.app_env == "production":
            if not self.google_client_id:
                raise ValueError("Production requires GOOGLE_CLIENT_ID")
            if self.smtp_host and (not self.smtp_from_email or self.smtp_mode == "plain"):
                raise ValueError("Configured production SMTP requires TLS and a sender address")
            if not self.groq_api_key:
                raise ValueError("Production requires GROQ_API_KEY")
        if "*" in self.origins:
            raise ValueError("Wildcard CORS origins are not permitted")
        return self

    @property
    def origins(self):
        return [s.strip() for s in self.cors_origins.split(",") if s.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
