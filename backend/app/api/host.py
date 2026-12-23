from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.auth import require_host
from app.database.session import get_db
from app.models import AnalyticsEvent, Document, Task, User
from app.services.analytics_service import get_summary

router = APIRouter(prefix="/api/host", tags=["host"])


@router.get("/overview")
def overview(host: User = Depends(require_host), db: Session = Depends(get_db)):
    summary = get_summary(db, None)
    return {
        **summary,
        "verified_users": db.scalar(
            select(func.count(User.id)).where(
                User.is_verified.is_(True), User.google_sub.is_not(None), User.role == "user"
            )
        ),
        "failed_documents": db.scalar(select(func.count(Document.id)).where(Document.status == "failed")),
        "failed_queries": db.scalar(
            select(func.count(AnalyticsEvent.id)).where(
                AnalyticsEvent.event_type == "query", AnalyticsEvent.success.is_(False)
            )
        ),
        "pending_tasks": db.scalar(
            select(func.count(Task.id)).where(Task.assigned_by_id == host.id, Task.status != "completed")
        ),
    }
