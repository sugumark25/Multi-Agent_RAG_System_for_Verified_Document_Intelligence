from functools import lru_cache
from uuid import NAMESPACE_URL, uuid5

from qdrant_client import QdrantClient, models

from app.config.config import get_settings
from app.services import llm_client


@lru_cache
def get_client():
    s = get_settings()
    return QdrantClient(
        url=s.qdrant_url, api_key=s.qdrant_api_key or None, timeout=15, check_compatibility=False
    )


def ensure_collection():
    client = get_client()
    s = get_settings()
    if not client.collection_exists(s.qdrant_collection):
        try:
            client.create_collection(
                s.qdrant_collection,
                vectors_config=models.VectorParams(size=s.embedding_dim, distance=models.Distance.COSINE),
            )
        except Exception:
            if not client.collection_exists(s.qdrant_collection):
                raise
        for key in ("owner_id", "document_id"):
            client.create_payload_index(s.qdrant_collection, key, models.PayloadSchemaType.KEYWORD)
    info = client.get_collection(s.qdrant_collection)
    config = info.config.params.vectors
    if (
        not isinstance(config, models.VectorParams)
        or config.size != s.embedding_dim
        or config.distance != models.Distance.COSINE
    ):
        raise RuntimeError("Qdrant collection does not match embedding configuration")


def scope(owner_id: str, document_ids: list[str]):
    if not owner_id or not document_ids:
        raise ValueError("A user and explicit document scope are required")
    return models.Filter(
        must=[
            models.FieldCondition(key="owner_id", match=models.MatchValue(value=owner_id)),
            models.FieldCondition(key="document_id", match=models.MatchAny(any=document_ids)),
        ]
    )


def upsert_chunks(owner_id: str, document_id: str, filename: str, chunks) -> int:
    ensure_collection()
    client = get_client()
    collection = get_settings().qdrant_collection
    for start in range(0, len(chunks), 64):
        batch = chunks[start : start + 64]
        vectors = llm_client.embed_texts([c.text for c in batch])
        points = [
            models.PointStruct(
                id=str(uuid5(NAMESPACE_URL, f"docchat:{owner_id}:{document_id}:{c.chunk_index}")),
                vector=vector,
                payload={
                    "owner_id": owner_id,
                    "document_id": document_id,
                    "filename": filename,
                    "page": c.page,
                    "chunk_index": c.chunk_index,
                    "text": c.text,
                },
            )
            for c, vector in zip(batch, vectors, strict=True)
        ]
        client.upsert(collection_name=collection, points=points, wait=True)
    return len(chunks)


def vector_search(query: str, owner_id: str, document_ids: list[str], top_k=20):
    if not document_ids:
        return []
    ensure_collection()
    result = get_client().query_points(
        collection_name=get_settings().qdrant_collection,
        query=llm_client.embed_texts([query], query=True)[0],
        query_filter=scope(owner_id, document_ids),
        limit=top_k,
        with_payload=True,
        with_vectors=False,
    )
    return [{"id": str(p.id), **(p.payload or {}), "score": float(p.score)} for p in result.points]


def fetch_all_chunks_for_bm25(owner_id: str, document_ids: list[str]):
    if not document_ids:
        return []
    ensure_collection()
    client = get_client()
    result, offset = [], None
    while True:
        points, offset = client.scroll(
            collection_name=get_settings().qdrant_collection,
            scroll_filter=scope(owner_id, document_ids),
            limit=256,
            offset=offset,
            with_payload=True,
            with_vectors=False,
        )
        result.extend({"id": str(p.id), **(p.payload or {})} for p in points)
        if offset is None:
            return result
        if len(result) > 100000:
            raise RuntimeError("Document scope too large; select fewer documents")


def delete_document(owner_id: str, document_id: str):
    client = get_client()
    name = get_settings().qdrant_collection
    if client.collection_exists(name):
        client.delete(
            collection_name=name,
            points_selector=models.FilterSelector(filter=scope(owner_id, [document_id])),
            wait=True,
        )
