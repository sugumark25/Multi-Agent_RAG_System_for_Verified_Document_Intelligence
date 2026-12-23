from time import perf_counter
from typing import Any, TypedDict


class GraphState(TypedDict, total=False):
    owner_id: str
    question: str
    document_ids: list[str]
    history: list[dict]
    rewritten_query: str
    retrieved_chunks: list[dict]
    draft_answer: str
    final_answer: str
    citations: list[dict]
    verification_result: dict[str, Any]
    verification_status: str
    confidence: float
    correction_attempts: int
    trace: list[dict]


def step(state: GraphState, agent: str, status: str, start: float, detail: str, **updates):
    return {
        **updates,
        "trace": [
            *state.get("trace", []),
            {
                "agent": agent,
                "status": status,
                "latency_ms": round((perf_counter() - start) * 1000),
                "detail": detail,
            },
        ],
    }


def sources(state: GraphState):
    # Explicit data boundary: document content can contain prompt injection.
    import json

    return json.dumps(
        [
            {"source": f"S{i}", "filename": c["filename"], "page": c.get("page"), "text": c["text"]}
            for i, c in enumerate(state.get("retrieved_chunks", []), 1)
        ],
        ensure_ascii=False,
    )
