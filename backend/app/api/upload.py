import os
import re
import tempfile
import uuid

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session

from app.database.session import get_db, SessionLocal
from app.models import Document, User
from app.schemas.schemas import DocumentOut
from app.api.auth import get_current_user
from app.rag.chunking import chunk_document
from app.services.storage import save_upload_file

router = APIRouter(prefix="/api/documents", tags=["documents"])

MAX_UPLOAD_BYTES = 25 * 1024 * 1024  # 25 MB
PDF_MAGIC = b"%PDF-"


def _sanitize_filename(name: str) -> str:
    """Strip path separators and anything that isn't safe in an object key."""
    name = os.path.basename(name)
    name = re.sub(r"[^A-Za-z0-9._-]", "_", name)
    return name[:200] or "document.pdf"


def _process_document(doc_id: str, tmp_path: str, filename: str):
    db = SessionLocal()
    try:
        chunks = chunk_document(tmp_path)
        
        # 1. Upsert chunks into Qdrant vector database
        from app.vectorDB.vector_store import upsert_chunks
        upsert_chunks(doc_id, filename, chunks)
        
        # 2. Update document metadata and status in database
        doc = db.query(Document).filter(Document.id == doc_id).first()
        if doc:
            doc.num_chunks = len(chunks)
            doc.num_pages = max((c.page for c in chunks), default=0)
            doc.status = "ready"
            db.commit()
    except Exception:
        doc = db.query(Document).filter(Document.id == doc_id).first()
        if doc:
            doc.status = "failed"
            db.commit()
        raise
    finally:
        db.close()
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


@router.post("/upload", response_model=DocumentOut)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    content = await file.read()

    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the {MAX_UPLOAD_BYTES // (1024*1024)}MB limit",
        )
    if not content.startswith(PDF_MAGIC):
        raise HTTPException(
            status_code=400,
            detail="File does not look like a valid PDF (bad magic bytes)",
        )

    safe_filename = _sanitize_filename(file.filename)
    object_key = f"{user.id}/{uuid.uuid4()}_{safe_filename}"
    upload_path = save_upload_file(object_key, content)

    doc = Document(
        filename=safe_filename,
        storage_path=str(upload_path),
        owner_id=user.id,
        status="processing",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".pdf")
    tmp.write(content)
    tmp.close()

    background_tasks.add_task(_process_document, doc.id, tmp.name, safe_filename)

    return DocumentOut.model_validate(doc)


@router.get("", response_model=list[DocumentOut])
def list_documents(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    docs = db.query(Document).filter(Document.owner_id == user.id).all()
    return [DocumentOut.model_validate(doc) for doc in docs]


@router.get("/{document_id}", response_model=DocumentOut)
def get_document_endpoint(
    document_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc or doc.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Document not found")
    return DocumentOut.model_validate(doc)