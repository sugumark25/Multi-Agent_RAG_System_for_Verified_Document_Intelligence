from app.agents import graph, retriever_agent
from app.services import llm_client

CHUNK = {
    "id": "1",
    "owner_id": "u",
    "document_id": "d",
    "filename": "facts.pdf",
    "text": "The project uses FastAPI.",
    "page": 1,
    "rerank_score": 0.9,
}


def test_verified_pipeline(monkeypatch):
    monkeypatch.setattr(retriever_agent, "hybrid_retrieve", lambda *a, **k: [CHUNK])
    monkeypatch.setattr(llm_client, "chat_completion", lambda *a, **k: "The project uses FastAPI [S1].")
    monkeypatch.setattr(
        llm_client,
        "chat_completion_json",
        lambda *a, **k: {
            "verified": True,
            "verified_claims": 1,
            "unsupported_claims": 0,
            "issues": [],
            "confidence": 0.9,
        },
    )
    result = graph.run_pipeline("What framework?", owner_id="u", document_ids=["d"])
    assert result["verification_status"] == "verified", result
    assert result["citations"][0]["page"] == 1


def test_failed_verification_not_relabelled(monkeypatch):
    monkeypatch.setattr(retriever_agent, "hybrid_retrieve", lambda *a, **k: [CHUNK])
    monkeypatch.setattr(llm_client, "chat_completion", lambda *a, **k: "Unsupported [S99].")
    monkeypatch.setattr(
        llm_client,
        "chat_completion_json",
        lambda *a, **k: {
            "verified": True,
            "verified_claims": 1,
            "unsupported_claims": 0,
            "issues": [],
            "confidence": 0.9,
        },
    )
    result = graph.run_pipeline("What framework?", owner_id="u", document_ids=["d"])
    assert result["verification_status"] == "unverified"
    assert result["correction_attempts"] == 2 and result["confidence"] == 0
    assert not result["citations"]


def test_empty_retrieval(monkeypatch):
    monkeypatch.setattr(retriever_agent, "hybrid_retrieve", lambda *a, **k: [])

    def forbidden(*a, **k):
        raise AssertionError("LLM should not be called")

    monkeypatch.setattr(llm_client, "chat_completion", forbidden)
    result = graph.run_pipeline("Summarize", owner_id="u", document_ids=["d"])
    assert result["verification_status"] == "unverified"
    assert "No relevant" in result["final_answer"]


def test_general_and_offline(monkeypatch):
    monkeypatch.setattr(llm_client, "chat_completion", lambda *a, **k: "Hello")
    result = graph.run_pipeline("Hi", owner_id="u", document_ids=[], mode="general")
    assert result["verification_status"] == "not_applicable" and result["confidence"] == 0

    def fail(*a, **k):
        raise RuntimeError("service offline")

    monkeypatch.setattr(retriever_agent, "hybrid_retrieve", fail)
    result = graph.run_pipeline("Summarize", owner_id="u", document_ids=["d"])
    assert result["verification_status"] == "failed"


def test_correction_then_verified(monkeypatch):
    monkeypatch.setattr(retriever_agent, "hybrid_retrieve", lambda *a, **k: [CHUNK])
    answers = iter(["The project uses Flask [S1].", "The project uses FastAPI [S1]."])
    monkeypatch.setattr(llm_client, "chat_completion", lambda *a, **k: next(answers))
    reviews = iter(
        [
            {
                "verified": False,
                "verified_claims": 0,
                "unsupported_claims": 1,
                "issues": ["Wrong framework"],
                "confidence": 0.0,
            },
            {
                "verified": True,
                "verified_claims": 1,
                "unsupported_claims": 0,
                "issues": [],
                "confidence": 0.95,
            },
        ]
    )
    monkeypatch.setattr(llm_client, "chat_completion_json", lambda *a, **k: next(reviews))
    result = graph.run_pipeline("Framework?", owner_id="u", document_ids=["d"])
    assert result["verification_status"] == "verified"
    assert result["correction_attempts"] == 1
    assert "FastAPI" in result["final_answer"]
