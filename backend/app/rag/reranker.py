from app.rag.bm25 import tokenize


def rerank(query: str, candidates: list[dict], top_k=6):
    # Deterministic lexical overlap complements reciprocal-rank fusion without
    # another LLM request. It is not an independently calibrated confidence score.
    terms = set(tokenize(query))
    ranked = []
    for row in candidates:
        overlap = len(terms & set(tokenize(row["text"]))) / max(len(terms), 1)
        ranked.append({**row, "rerank_score": 0.8 * row["hybrid_score"] + 0.2 * overlap})
    return sorted(ranked, key=lambda row: row["rerank_score"], reverse=True)[:top_k]
