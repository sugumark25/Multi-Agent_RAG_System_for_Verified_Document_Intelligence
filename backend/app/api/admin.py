from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from typing import Optional

from app.database.session import get_db
from app.models import User, Document, AnalyticsEvent
from app.api.auth import require_admin
from app.services.analytics_service import get_summary
from app.config.security import hash_password

router = APIRouter(prefix="/api/admin", tags=["admin"])


class UserAdminCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: Optional[str] = None
    role: Optional[str] = "user"


@router.get("/overview")
def overview(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    total_users = db.query(User).count()
    total_documents = db.query(Document).count()
    error_events = db.query(AnalyticsEvent).filter(AnalyticsEvent.success == False).count()  # noqa: E712
    total_events = db.query(AnalyticsEvent).count()
    error_rate = round(error_events / total_events, 3) if total_events else 0.0

    summary = get_summary(db)

    return {
        "active_users": total_users,
        "total_documents": total_documents,
        "error_rate": error_rate,
        **summary,
    }


@router.get("/users")
def list_users(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).all()
    return [
        {"id": u.id, "email": u.email, "full_name": u.full_name, "role": u.role, "created_at": u.created_at}
        for u in users
    ]


@router.post("/users")
def add_user(payload: UserAdminCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    new_user = User(
        email=payload.email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
        role=payload.role or "user"
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {
        "id": new_user.id,
        "email": new_user.email,
        "full_name": new_user.full_name,
        "role": new_user.role,
        "created_at": new_user.created_at
    }


@router.delete("/users/{user_id}")
def delete_user(user_id: str, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    # Prevent self-deletion
    if user.id == user_id:
        raise HTTPException(status_code=400, detail="Cannot delete your own admin account")

    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    db.delete(target)
    db.commit()
    return {"message": "User deleted successfully"}


class VerifyDocumentPayload(BaseModel):
    status: str


@router.get("/documents")
def list_documents(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    docs = db.query(Document).all()
    return [
        {
            "id": d.id,
            "filename": d.filename,
            "status": d.status,
            "verification_status": d.verification_status,
            "num_chunks": d.num_chunks,
            "num_pages": d.num_pages,
            "created_at": d.created_at,
            "owner": {
                "id": d.owner.id,
                "email": d.owner.email,
                "full_name": d.owner.full_name
            } if d.owner else None
        }
        for d in docs
    ]


@router.post("/documents/{document_id}/verify")
def verify_document(
    document_id: str,
    payload: VerifyDocumentPayload,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    if payload.status not in ["verified", "rejected", "unverified"]:
        raise HTTPException(status_code=400, detail="Invalid verification status")

    doc.verification_status = payload.status
    db.commit()
    db.refresh(doc)
    return {
        "id": doc.id,
        "filename": doc.filename,
        "verification_status": doc.verification_status
    }