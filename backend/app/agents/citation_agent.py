import time

from app.agents.state import GraphState
from app.database.session import SessionLocal
from app.models import Document


def citation_node(state: GraphState) -> GraphState:
    """Attaches structured citation metadata (no LLM call needed - deterministic)."""
    start = time.time()
    chunks = state.get("retrieved_chunks", [])

    db = SessionLocal()
    doc_verifications = {}
    try:
        for c in chunks:
            doc_id = c["document_id"]
            if doc_id not in doc_verifications:
                doc = db.query(Document).filter(Document.id == doc_id).first()
                doc_verifications[doc_id] = doc.verification_status if doc else "unverified"
    except Exception:
        pass
    finally:
        db.close()

    citations = [
        {
            "document_id": c["document_id"],
            "filename": c["filename"],
            "page": c.get("page"),
            "chunk_text": c["text"][:400],
            "score": round(c.get("rerank_score", c.get("hybrid_score", 0.0)), 3),
            "verification_status": doc_verifications.get(c["document_id"], "unverified"),
        }
        for c in chunks
    ]

    verification = state.get("verification_result", {})
    confidence = verification.get("confidence", 0.5)

    state["final_answer"] = state["draft_answer"]
    state["citations"] = citations
    state["confidence"] = confidence

    latency = int((time.time() - start) * 1000)
    state.setdefault("trace", []).append(
        {
            "agent": "Citation",
            "status": "pass",
            "latency_ms": latency,
            "detail": f"Attached {len(citations)} source citations",
        }
    )
    return state