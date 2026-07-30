import logging
from typing import List

from app.vectorDB.vector_store import upsert_chunks
from app.rag.chunking import Chunk

logger = logging.getLogger(__name__)


class IngestionError(Exception):
    """Raised when document ingestion fails."""


def ingest_documents(
    document_id: str,
    filename: str,
    chunks: List[Chunk],
) -> int:
    if not document_id.strip():
        raise ValueError("Document ID cannot be empty")

    if not chunks:
        return 0

    try:
        inserted = upsert_chunks(document_id, filename, chunks)
        return inserted
    except Exception as exc:
        logger.exception("Failed to ingest chunks for document %s", document_id)
        raise IngestionError(f"Ingestion failed: {exc}") from exc