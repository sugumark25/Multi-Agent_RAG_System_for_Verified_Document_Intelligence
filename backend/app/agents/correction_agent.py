import time

from app.agents.state import GraphState
from app.services.llm_client import chat_completion
from app.config.config import settings

SYSTEM_PROMPT = """You are the Correction Agent. The previous draft answer contained claims
that were NOT supported by the source excerpts. Rewrite the answer so that every claim is
directly grounded in the sources. Remove or soften any unsupported claims; if something
cannot be answered from the sources, say so explicitly rather than speculating."""


def correction_node(state: GraphState) -> GraphState:
    start = time.time()
    chunks = state.get("retrieved_chunks", [])
    sources_block = "\n\n".join(
        f"[S{i+1}] (from {c['filename']}, page {c.get('page', '?')}):\n{c['text']}"
        for i, c in enumerate(chunks)
    )
    issues = state.get("verification_result", {}).get("issues", [])
    user_prompt = (
        f"Original question: {state['question']}\n\n"
        f"Draft answer:\n{state['draft_answer']}\n\n"
        f"Flagged issues:\n" + "\n".join(f"- {i}" for i in issues) + "\n\n"
        f"Sources:\n{sources_block}\n\nRewritten, fully-grounded answer:"
    )

    corrected = chat_completion(
        SYSTEM_PROMPT, user_prompt, model=settings.groq_model_mini, temperature=0.1
    )

    latency = int((time.time() - start) * 1000)
    state["draft_answer"] = corrected
    state["correction_attempts"] = state.get("correction_attempts", 0) + 1
    state.setdefault("trace", []).append(
        {
            "agent": "Correction",
            "status": "pass",
            "latency_ms": latency,
            "detail": f"Rewrote answer (attempt {state['correction_attempts']})",
        }
    )
    return state