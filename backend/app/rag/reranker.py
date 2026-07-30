"""Cross-encoder-style reranking.

Uses an LLM-scored relevance pass as a lightweight stand-in for a
BAAI bge-reranker-large cross-encoder, keeping the service dependency-light.
Swap `score_relevance` for a local cross-encoder model call if GPU is available.
"""
from typing import List, Dict

from app.services.llm_client import score_relevance_batch


def rerank(query: str, candidates: List[Dict], top_k: int = 6) -> List[Dict]:
    if not candidates:
        return []
    scores = score_relevance_batch(query, [c["text"] for c in candidates])
    for c, s in zip(candidates, scores):
        c["rerank_score"] = s
    ranked = sorted(candidates, key=lambda c: c["rerank_score"], reverse=True)
    return ranked[:top_k]