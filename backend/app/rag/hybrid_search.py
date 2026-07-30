"""Combines BM25 (keyword) + vector (semantic) retrieval, then reranks."""
from typing import List, Dict, Optional

from app.rag import bm25, reranker
from app.vectorDB import vector_store


def _normalize(scores: List[float]) -> List[float]:
    if not scores:
        return []
    lo, hi = min(scores), max(scores)
    if hi - lo < 1e-9:
        return [1.0 for _ in scores]
    return [(s - lo) / (hi - lo) for s in scores]


def hybrid_retrieve(
    query: str,
    document_ids: Optional[List[str]] = None,
    top_k: int = 6,
    bm25_weight: float = 0.4,
    vector_weight: float = 0.6,
) -> List[Dict]:
    vec_results = vector_store.vector_search(query, document_ids, top_k=20)

    doc_scope = document_ids or list({r["document_id"] for r in vec_results})
    corpus = vector_store.fetch_all_chunks_for_bm25(doc_scope) if doc_scope else []
    bm25_results = bm25.search(doc_scope, corpus, query, top_k=20) if corpus else []

    merged: Dict[str, Dict] = {}
    vec_scores = _normalize([r["score"] for r in vec_results])
    for r, norm_score in zip(vec_results, vec_scores):
        merged[r["id"]] = {**r, "vector_score": norm_score, "bm25_score": 0.0}

    bm25_raw_scores = [s for _, s in bm25_results]
    bm25_norm = _normalize(bm25_raw_scores)
    for (chunk, _), norm_score in zip(bm25_results, bm25_norm):
        key = chunk["id"]
        if key in merged:
            merged[key]["bm25_score"] = norm_score
        else:
            merged[key] = {**chunk, "vector_score": 0.0, "bm25_score": norm_score, "score": 0.0}

    for item in merged.values():
        item["hybrid_score"] = (
            bm25_weight * item["bm25_score"] + vector_weight * item["vector_score"]
        )

    candidates = sorted(merged.values(), key=lambda x: x["hybrid_score"], reverse=True)[:15]
    return reranker.rerank(query, candidates, top_k=top_k)