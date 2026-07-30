import time

from app.agents.state import GraphState
from app.rag.hybrid_search import hybrid_retrieve


def retrieve_node(state: GraphState) -> GraphState:
    start = time.time()
    query_to_search = state.get("rewritten_query") or state["question"]
    chunks = hybrid_retrieve(query_to_search, state.get("document_ids"), top_k=6)
    latency = int((time.time() - start) * 1000)

    state["retrieved_chunks"] = chunks
    state.setdefault("trace", []).append(
        {
            "agent": "Retriever",
            "status": "pass" if chunks else "fail",
            "latency_ms": latency,
            "detail": f"Hybrid search (BM25 + vector) returned {len(chunks)} chunks",
        }
    )
    return state