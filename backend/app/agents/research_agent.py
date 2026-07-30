import time

from app.agents.state import GraphState
from app.services.llm_client import chat_completion
from app.config.config import settings

SYSTEM_PROMPT = """You are the Research Agent in a document intelligence pipeline.
Answer the user's question using ONLY the provided source excerpts.
Every factual claim must be traceable to a source. Cite sources inline as [S1], [S2], etc,
matching the source numbers given. If the sources do not contain the answer, say so plainly
instead of guessing."""


def research_node(state: GraphState) -> GraphState:
    start = time.time()
    chunks = state.get("retrieved_chunks", [])

    sources_block = "\n\n".join(
        f"[S{i+1}] (from {c['filename']}, page {c.get('page', '?')}):\n{c['text']}"
        for i, c in enumerate(chunks)
    )
    user_prompt = f"Question: {state['question']}\n\nSources:\n{sources_block}\n\nAnswer:"

    answer = chat_completion(
        SYSTEM_PROMPT, user_prompt, model=settings.groq_model_mini, temperature=0.2
    )

    latency = int((time.time() - start) * 1000)
    state["draft_answer"] = answer
    state.setdefault("trace", []).append(
        {
            "agent": "Research",
            "status": "pass" if answer else "fail",
            "latency_ms": latency,
            "detail": f"Drafted answer from {len(chunks)} sources",
        }
    )
    return state