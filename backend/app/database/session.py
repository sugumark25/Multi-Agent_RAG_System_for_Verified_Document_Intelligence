import os

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.utils.env import DATABASE_URL


def _get_database_url() -> str:
    # Prefer the OS environment variable if set, otherwise fall back to
    # the value loaded from app.utils.env (which itself reads .env).
    # Finally default to a local sqlite DB for development.
    return os.getenv("DATABASE_URL") or DATABASE_URL or "sqlite:///./docchat.db"


DB_URL = _get_database_url()
connect_args = {}

if DB_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}


engine = create_engine(
    DB_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

# This was missing and caused your ImportError
Base = declarative_base()


def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()