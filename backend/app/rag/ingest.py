from app.rag.chunking import chunk_document
from app.vectorDB import vector_store


def ingest_document(owner_id: str, document_id: str, filename: str, path):
    chunks, pages = chunk_document(path)
    try:
        count = vector_store.upsert_chunks(owner_id, document_id, filename, chunks)
    except Exception:
        # Idempotent point IDs allow retry; remove partial batches when possible.
        try:
            vector_store.delete_document(owner_id, document_id)
        except Exception:
            pass
        raise
    return count, pages
