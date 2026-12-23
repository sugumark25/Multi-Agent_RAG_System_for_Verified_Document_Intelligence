from concurrent.futures import ThreadPoolExecutor

import redis
from fastapi import APIRouter, Depends
from sqlalchemy import text

from app.api.auth import require_host
from app.config.config import get_settings
from app.database.session import SessionLocal
from app.models import User
from app.vectorDB.vector_store import get_client

router = APIRouter(prefix="/api/health", tags=["health"])


def service_status():
    def database():
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))

    def qdrant():
        get_client().get_collections()

    def cache():
        if not get_settings().redis_url:
            return False
        return redis.Redis.from_url(
            get_settings().redis_url, socket_timeout=2, socket_connect_timeout=2
        ).ping()

    def check(fn):
        try:
            return "available" if fn() is not False else "disabled"
        except Exception:
            return "unavailable"

    with ThreadPoolExecutor(max_workers=3) as pool:
        results = dict(zip(("database", "qdrant", "redis"), pool.map(check, (database, qdrant, cache))))
    s = get_settings()
    results["groq"] = "configured_not_tested" if s.groq_api_key else "not_configured"
    results["google_auth"] = "configured_not_tested" if s.google_client_id else "not_configured"
    results["smtp"] = (
        "configured_not_tested"
        if s.smtp_host and (s.smtp_from_email or s.smtp_username)
        else "not_configured"
    )
    return results


@router.get("")
def health_check():
    return {"status": "running", "service": "DocChat AI"}


@router.get("/services")
def check_services(host: User = Depends(require_host)):
    return service_status()
