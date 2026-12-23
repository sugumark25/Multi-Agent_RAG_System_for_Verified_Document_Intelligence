import hashlib
import logging
from pathlib import PurePath
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from app.database.session import SessionLocal
from app.models import Document
from app.rag.ingest import ingest_document
from app.services import storage
from app.vectorDB import vector_store

logger = logging.getLogger(__name__)


def owned_document(db, owner_id, document_id):
    doc = db.scalar(select(Document).where(Document.id == document_id, Document.owner_id == owner_id))
    if not doc:
        raise HTTPException(404, "Document not found")
    return doc


def create_document(db, owner_id: str, filename: str, data: bytes):
    sha = hashlib.sha256(data).hexdigest()
    existing = db.scalar(select(Document).where(Document.owner_id == owner_id, Document.content_hash == sha))
    if existing:
        return existing, False
    safe_name = PurePath(filename.replace("\\", "/")).name[:240] or "document.pdf"
    doc_id = str(uuid4())
    key = f"{owner_id}/{doc_id}.pdf"
    storage.save_upload_file(key, data)
    doc = Document(id=doc_id, owner_id=owner_id, filename=safe_name, storage_path=key, content_hash=sha)
    db.add(doc)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        storage.delete_upload_file(key)
        existing = db.scalar(
            select(Document).where(Document.owner_id == owner_id, Document.content_hash == sha)
        )
        if existing:
            return existing, False
        raise
    except Exception:
        db.rollback()
        storage.delete_upload_file(key)
        raise
    return doc, True


def process_document(doc_id: str, owner_id: str):
    with SessionLocal() as db:
        doc = db.scalar(
            select(Document).where(
                Document.id == doc_id, Document.owner_id == owner_id, Document.status == "processing"
            )
        )
        if not doc:
            return
        try:
            count, pages = ingest_document(
                owner_id, doc.id, doc.filename, storage.resolve_storage(doc.storage_path)
            )
            doc.num_chunks, doc.num_pages, doc.status = count, pages, "ready"
            db.commit()
        except Exception:
            db.rollback()
            logger.exception("Document ingestion failed for %s", doc_id)
            db.execute(
                update(Document)
                .where(Document.id == doc_id, Document.owner_id == owner_id)
                .values(status="failed")
            )
            db.commit()


def retry_document(db, doc):
    result = db.execute(
        update(Document)
        .where(Document.id == doc.id, Document.owner_id == doc.owner_id, Document.status == "failed")
        .values(status="processing")
    )
    db.commit()
    if result.rowcount != 1:
        raise HTTPException(409, "Only failed documents can be retried")


def delete_document(db, doc):
    if doc.status == "processing":
        raise HTTPException(409, "Wait for document processing to finish")
    # First remove document from retrieval scope, then clean external resources.
    doc.status = "deleting"
    db.commit()
    try:
        vector_store.delete_document(doc.owner_id, doc.id)
        storage.delete_upload_file(doc.storage_path)
    except Exception:
        raise HTTPException(503, "Deletion incomplete; retry to finish cleanup")
    db.delete(doc)
    db.commit()
