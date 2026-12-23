from concurrent.futures import ThreadPoolExecutor

from app.rag import bm25, reranker
from app.vectorDB import vector_store


def hybrid_retrieve(query: str, owner_id: str, document_ids: list[str], top_k=6):
    if not document_ids:
        return []

    def lexical():
        corpus = bm25.cached_corpus(
            owner_id, document_ids, lambda: vector_store.fetch_all_chunks_for_bm25(owner_id, document_ids)
        )
        return bm25.search(corpus, query)

    with ThreadPoolExecutor(max_workers=2) as pool:
        vectors = pool.submit(vector_store.vector_search, query, owner_id, document_ids)
        words = pool.submit(lexical)
        semantic = [r for r in vectors.result() if r["score"] >= 0.25]
        keywords = [r for r, _ in words.result()]
    merged = {}
    for results, weight in ((semantic, 0.6), (keywords, 0.4)):
        for position, row in enumerate(results, 1):
            if row.get("owner_id") != owner_id or row.get("document_id") not in document_ids:
                continue
            key = row["id"]
            entry = merged.setdefault(key, {**row, "hybrid_score": 0.0})
            entry["hybrid_score"] += weight * 61 / (60 + position)
    candidates = sorted(merged.values(), key=lambda x: x["hybrid_score"], reverse=True)[:20]
    return reranker.rerank(query, candidates, top_k)
