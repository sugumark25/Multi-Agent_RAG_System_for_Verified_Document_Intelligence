from fastapi import APIRouter
from sqlalchemy import text
import redis as redis_lib
from qdrant_client import QdrantClient

from app.config.config import settings
from app.database.session import engine

router = APIRouter(prefix="/api/health", tags=["health"])


@router.get("/services")
def check_services():
    results = {}

    # Postgres
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        results["postgres"] = "ok"
    except Exception as e:
        results["postgres"] = f"error: {e}"

    # Redis
    try:
        r = redis_lib.Redis.from_url(settings.redis_url, socket_connect_timeout=2)
        r.ping()
        results["redis"] = "ok"
    except Exception as e:
        results["redis"] = f"error: {e}"

    # Qdrant
    try:
        client = QdrantClient(url=settings.qdrant_url, timeout=2)
        collections = [c.name for c in client.get_collections().collections]
        results["qdrant"] = f"ok ({len(collections)} collections)"
    except Exception as e:
        results["qdrant"] = f"error: {e}"

    # OpenAI — key presence only, no paid API call
    results["openai_key_configured"] = bool(settings.openai_api_key)

    all_ok = (
        results["postgres"] == "ok"
        and results["redis"] == "ok"
        and results["qdrant"].startswith("ok")
        and results["openai_key_configured"]
    )

    return {"healthy": all_ok, "checks": results}