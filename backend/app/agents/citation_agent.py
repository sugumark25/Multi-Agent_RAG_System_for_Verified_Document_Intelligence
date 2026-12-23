from time import perf_counter

from app.agents.state import GraphState, step
from app.agents.verifier_agent import references


def citation_node(state: GraphState):
    start = perf_counter()
    result = state["verification_result"]
    verified = bool(result["verified"])
    refs = references(state["draft_answer"])
    citations = []
    for i, c in enumerate(state["retrieved_chunks"], 1):
        source = f"S{i}"
        if source in refs:
            citations.append(
                {
                    "source": source,
                    "document_id": c["document_id"],
                    "filename": c["filename"],
                    "page": c.get("page"),
                    "chunk_text": c["text"][:1000],
                    "score": round(float(c.get("rerank_score", 0)), 4),
                    "verification_status": "verified" if verified else "unverified",
                }
            )
    answer = state["draft_answer"]
    if not verified:
        answer = "The available document evidence could not fully verify this answer.\n\n" + answer
    return step(
        state,
        "Citation",
        "pass" if verified else "fail",
        start,
        f"Attached {len(citations)} cited excerpts",
        final_answer=answer,
        citations=citations,
        confidence=result["confidence"] if verified else 0.0,
        verification_status="verified" if verified else "unverified",
    )
