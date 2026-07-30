from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    # App
    app_name: str = "DocChat AI"
    app_env: str = "development"
    debug: bool = False

    # LLM (Groq)
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    groq_model_mini: str = "llama-3.1-8b-instant"

    # Local Embeddings
    embedding_model: str = "BAAI/bge-small-en-v1.5"

    # PostgreSQL / local development
    database_url: str = "sqlite:///./docchat.db"

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # Qdrant
    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: str = ""
    qdrant_collection: str = "docchat_chunks"

    # MinIO
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "docchat-files"
    minio_secure: bool = False

    # JWT
    jwt_secret: str = "dev-jwt-secret-key-change-me-123456"
    jwt_algorithm: str = "HS256"

    # Accept ACCESS_TOKEN_EXPIRE_MINUTES from .env
    jwt_expire_minutes: int = Field(
        default=1440,
        validation_alias="ACCESS_TOKEN_EXPIRE_MINUTES",
    )

    # SMTP Configuration
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_from_name: str = "DocChat AI"

    # Allowed Email Domains (comma-separated, e.g. "gmail.com,company.com")
    allowed_email_domains: str = ""

    model_config = SettingsConfigDict(
        env_file=[BASE_DIR / ".env", Path(".env")],
        env_file_encoding="utf-8",
        populate_by_name=True,
        extra="ignore",
    )

    @field_validator("jwt_secret")
    @classmethod
    def jwt_secret_must_be_strong(cls, v: str) -> str:
        if len(v) < 32:
            raise ValueError(
                "JWT_SECRET must be at least 32 characters."
            )
        return v


settings = Settings()
