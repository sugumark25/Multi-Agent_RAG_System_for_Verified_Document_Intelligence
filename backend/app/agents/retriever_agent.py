from time import perf_counter

from app.agents.state import GraphState, step
from app.config.config import get_settings
from app.rag.hybrid_search import hybrid_retrieve


def retrieve_node(state: GraphState):
    start = perf_counter()
    chunks = hybrid_retrieve(
        state.get("rewritten_query") or state["question"],
        state["owner_id"],
        state["document_ids"],
        get_settings().top_k,
    )
    return step(
        state,
        "Retriever",
        "pass" if chunks else "skipped",
        start,
        f"Retrieved {len(chunks)} relevant chunks",
        retrieved_chunks=chunks,
    )
