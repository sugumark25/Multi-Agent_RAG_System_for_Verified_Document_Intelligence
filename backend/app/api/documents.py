from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.config.config import get_settings
from app.database.session import get_db
from app.models import Document, User
from app.schemas.schemas import DocumentOut
from app.services import document_service as svc

router = APIRouter(prefix="/api/documents", tags=["documents"])


@router.post("/upload", response_model=DocumentOut, status_code=202)
def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    filename = file.filename or ""
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Only PDF files are supported")
    limit = get_settings().max_upload_mb * 1024 * 1024
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, "File exceeds upload limit")
    if not data.startswith(b"%PDF-"):
        raise HTTPException(400, "Invalid PDF")
    doc, created = svc.create_document(db, user.id, filename, data)
    if created:
        background_tasks.add_task(svc.process_document, doc.id, user.id)
    return doc


@router.get("", response_model=list[DocumentOut])
def list_documents(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(Document).where(Document.owner_id == user.id).order_by(Document.created_at.desc()).limit(500)
    ).all()


@router.get("/{document_id}", response_model=DocumentOut)
def get_document(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return svc.owned_document(db, user.id, document_id)


@router.post("/{document_id}/retry", status_code=202)
def retry(
    document_id: str,
    background_tasks: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = svc.owned_document(db, user.id, document_id)
    svc.retry_document(db, doc)
    background_tasks.add_task(svc.process_document, doc.id, user.id)
    return {"status": "processing"}


@router.delete("/{document_id}")
def delete_document(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    svc.delete_document(db, svc.owned_document(db, user.id, document_id))
    return {"message": "Document deleted"}


@router.get("/{document_id}/download")
def download(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from fastapi.responses import FileResponse

    from app.services.storage import resolve_storage

    doc = svc.owned_document(db, user.id, document_id)
    path = resolve_storage(doc.storage_path)
    if doc.status == "deleting" or not path.is_file():
        raise HTTPException(404, "File unavailable")
    return FileResponse(path, filename=doc.filename, media_type="application/pdf")


@router.post("/{document_id}/verify-integrity", response_model=DocumentOut)
def verify_integrity(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from hashlib import sha256

    from app.services.storage import resolve_storage

    doc = svc.owned_document(db, user.id, document_id)
    if doc.status != "ready":
        raise HTTPException(409, "Document must be ready")
    path = resolve_storage(doc.storage_path)
    if not path.is_file():
        raise HTTPException(404, "File unavailable")
    digest = sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(65536), b""):
            digest.update(block)
    doc.verification_status = (
        "integrity_verified" if digest.hexdigest() == doc.content_hash else "integrity_failed"
    )
    db.commit()
    return doc
