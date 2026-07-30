"""Qdrant-backed vector store for chunk embeddings.

This module defensively handles Qdrant being unavailable so the rest of the
application can continue to run (e.g. during local development without
containers). When Qdrant is unreachable the functions return safe fallbacks
and log a warning.
"""
from typing import List, Optional
import uuid
import logging

from qdrant_client import QdrantClient
from qdrant_client.http import models as qm

from app.config.config import settings
from app.services.llm_client import embed_texts

logger = logging.getLogger(__name__)


def _get_client() -> Optional[QdrantClient]:
    try:
        return QdrantClient(url=settings.qdrant_url)
    except Exception as e:
        logger.warning("Qdrant client init failed: %s", e)
        return None


_VECTOR_SIZE = 384  # BAAI/bge-small-en-v1.5 dimension


def ensure_collection():
    client = _get_client()
    if not client:
        logger.debug("Skipping ensure_collection because Qdrant is unavailable")
        return

    try:
        collections = [c.name for c in client.get_collections().collections]
        if settings.qdrant_collection not in collections:
            client.create_collection(
                collection_name=settings.qdrant_collection,
                vectors_config=qm.VectorParams(size=_VECTOR_SIZE, distance=qm.Distance.COSINE),
            )
    except Exception as e:
        logger.warning("Could not ensure Qdrant collection: %s", e)


def upsert_chunks(document_id: str, filename: str, chunks: List) -> int:
    """chunks: List[rag.chunking.Chunk]"""
    client = _get_client()
    if not client:
        return 0

    try:
        ensure_collection()
        texts = [c.text for c in chunks]
        vectors = embed_texts(texts)

        points = []
        for chunk, vector in zip(chunks, vectors):
            points.append(
                qm.PointStruct(
                    id=str(uuid.uuid4()),
                    vector=vector,
                    payload={
                        "document_id": document_id,
                        "filename": filename,
                        "page": chunk.page,
                        "chunk_index": chunk.chunk_index,
                        "text": chunk.text,
                    },
                )
            )
        client.upsert(collection_name=settings.qdrant_collection, points=points)
        return len(points)
    except Exception as e:
        logger.warning("Failed to upsert chunks to Qdrant: %s", e)
        return 0


def vector_search(query: str, document_ids: Optional[List[str]] = None, top_k: int = 10):
    client = _get_client()
    if not client:
        logger.debug("Qdrant unavailable, returning empty vector search result")
        return []

    try:
        ensure_collection()
        query_vector = embed_texts([query])[0]

        query_filter = None
        if document_ids:
            query_filter = qm.Filter(
                must=[qm.FieldCondition(key="document_id", match=qm.MatchAny(any=document_ids))]
            )

        results = client.search(
            collection_name=settings.qdrant_collection,
            query_vector=query_vector,
            query_filter=query_filter,
            limit=top_k,
        )
        return [
            {
                "id": r.id,
                "score": r.score,
                "document_id": r.payload.get("document_id"),
                "filename": r.payload.get("filename"),
                "page": r.payload.get("page"),
                "text": r.payload.get("text"),
            }
            for r in results
        ]
    except Exception as e:
        logger.warning("Vector search failed: %s", e)
        return []


def fetch_all_chunks_for_bm25(document_ids: List[str]) -> List[dict]:
    """Scroll through Qdrant to build the BM25 corpus for a doc set."""
    client = _get_client()
    if not client:
        logger.debug("Qdrant unavailable, returning empty BM25 corpus")
        return []

    try:
        ensure_collection()
        query_filter = qm.Filter(
            must=[qm.FieldCondition(key="document_id", match=qm.MatchAny(any=document_ids))]
        )
        points, _ = client.scroll(
            collection_name=settings.qdrant_collection,
            scroll_filter=query_filter,
            limit=1000,
            with_payload=True,
        )
        return [
            {
                "id": p.id,
                "document_id": p.payload.get("document_id"),
                "filename": p.payload.get("filename"),
                "page": p.payload.get("page"),
                "text": p.payload.get("text"),
            }
            for p in points
        ]
    except Exception as e:
        logger.warning("Failed to scroll Qdrant points: %s", e)
        return []
