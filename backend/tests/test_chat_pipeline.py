import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.agents.graph import _build_fallback_state, run_pipeline


def test_run_pipeline_returns_fallback_when_agents_fail(monkeypatch):
    def fail_chat(*args, **kwargs):
        raise RuntimeError("LLM unavailable")

    monkeypatch.setattr("app.agents.research_agent.chat_completion", fail_chat)
    monkeypatch.setattr("app.agents.correction_agent.chat_completion", fail_chat)
    monkeypatch.setattr("app.services.llm_client.chat_completion", fail_chat)
    monkeypatch.setattr(
        "app.agents.verifier_agent.chat_completion_json",
        lambda *args, **kwargs: {
            "verified": False,
            "verified_claims": 0,
            "unsupported_claims": 1,
            "issues": ["verification unavailable"],
            "confidence": 0.0,
        },
    )

    result = run_pipeline("Summarize the uploaded documents")

    assert result["final_answer"]
    assert "unable" in result["final_answer"].lower() or "available" in result["final_answer"].lower()
    assert result["trace"]


def test_run_pipeline_returns_guidance_when_no_chunks_are_retrieved(monkeypatch):
    monkeypatch.setattr("app.agents.retriever_agent.hybrid_retrieve", lambda *args, **kwargs: [])
    monkeypatch.setattr("app.agents.research_agent.chat_completion", lambda *args, **kwargs: "")
    monkeypatch.setattr(
        "app.services.llm_client.chat_completion",
        lambda *args, **kwargs: "Mocked conversational response about documents",
    )
    monkeypatch.setattr(
        "app.agents.verifier_agent.chat_completion_json",
        lambda *args, **kwargs: {
            "verified": False,
            "verified_claims": 0,
            "unsupported_claims": 1,
            "issues": ["no relevant excerpts"],
            "confidence": 0.0,
        },
    )

    result = run_pipeline("Summarize the uploaded documents")

    assert result["final_answer"]
    assert any(keyword in result["final_answer"].lower() for keyword in ["quota", "service", "documents", "document"])


def test_build_fallback_state_mentions_quota_and_service_status():
    result = _build_fallback_state(
        "Summarize the uploaded documents",
        error=RuntimeError("Error code: 429 - insufficient_quota and connection refused"),
    )

    assert result["final_answer"]
    assert "quota" in result["final_answer"].lower() or "service" in result["final_answer"].lower()
