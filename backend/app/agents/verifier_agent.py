import time

from app.agents.state import GraphState
from app.services.llm_client import chat_completion_json
from app.config.config import settings

SYSTEM_PROMPT = """You are the Verification Agent. You fact-check a draft answer against
the numbered source excerpts it was built from. For every factual claim in the draft,
decide whether it is directly supported by the sources.

Return strict JSON:
{
  "verified": <true if ALL claims are supported, false otherwise>,
  "verified_claims": <int, count of supported claims>,
  "unsupported_claims": <int, count of unsupported/hallucinated claims>,
  "issues": [<short string describing each unsupported claim, if any>],
  "confidence": <float 0-1, overall confidence the draft is fully grounded>
}"""


def verify_node(state: GraphState) -> GraphState:
    start = time.time()
    chunks = state.get("retrieved_chunks", [])
    sources_block = "\n\n".join(
        f"[S{i+1}]: {c['text']}" for i, c in enumerate(chunks)
    )
    user_prompt = (
        f"Draft answer:\n{state['draft_answer']}\n\nSource excerpts:\n{sources_block}"
    )

    result = chat_completion_json(SYSTEM_PROMPT, user_prompt, model=settings.groq_model)
    if not result:
        result = {
            "verified": False,
            "verified_claims": 0,
            "unsupported_claims": 1,
            "issues": ["Verifier returned no structured result"],
            "confidence": 0.0,
        }

    latency = int((time.time() - start) * 1000)
    state["verification_result"] = result
    state.setdefault("trace", []).append(
        {
            "agent": "Verification",
            "status": "pass" if result.get("verified") else "fail",
            "latency_ms": latency,
            "detail": f"{result.get('verified_claims', 0)} verified / "
                      f"{result.get('unsupported_claims', 0)} unsupported claims",
        }
    )
    return state


def verification_router(state: GraphState) -> str:
    result = state.get("verification_result", {})
    if result.get("verified"):
        return "pass"
    if state.get("correction_attempts", 0) >= 2:
        return "pass"  # avoid infinite loop; surface best-effort answer with low confidence
    return "fail"