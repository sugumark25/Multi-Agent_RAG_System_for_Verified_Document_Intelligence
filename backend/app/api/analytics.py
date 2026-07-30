from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.schemas import AnalyticsSummary
from app.api.auth import get_current_user
from app.services.analytics_service import get_summary

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/summary", response_model=AnalyticsSummary)
def summary(user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    return get_summary(db)