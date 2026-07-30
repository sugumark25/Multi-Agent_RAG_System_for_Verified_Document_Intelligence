import os
import sys
from pathlib import Path

# Add backend folder to python path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest
from app.memory.conversation_store import InMemoryConversationStore, SQLiteConversationStore
from app.memory.history_formatter import format_history_to_string
from app.memory.query_rewriter import rewrite_query
from app.memory.memory_service import save_conversation_turn, load_conversation_history, reformulate_query


def test_in_memory_conversation_store():
    store = InMemoryConversationStore()
    conv_id = "test-session-123"

    # Initially empty
    assert len(store.get_history(conv_id)) == 0

    # Save a turn
    store.save_message(
        conversation_id=conv_id,
        user_message="Hello!",
        assistant_message="Hi there!",
        rewritten_query="Hello!",
        retrieved_documents=[],
        confidence=1.0,
        agent_trace=[]
    )

    history = store.get_history(conv_id)
    assert len(history) == 2
    assert history[0]["role"] == "user"
    assert history[0]["content"] == "Hello!"
    assert history[1]["role"] == "assistant"
    assert history[1]["content"] == "Hi there!"

    # Clear history
    store.clear_history(conv_id)
    assert len(store.get_history(conv_id)) == 0


def test_sqlite_conversation_store(tmp_path):
    # Configure path for a temporary sqlite db
    db_file = tmp_path / "test_memory.db"
    store = SQLiteConversationStore(db_path=str(db_file))
    conv_id = "test-session-456"

    # Initially empty
    assert len(store.get_history(conv_id)) == 0

    # Save a turn
    store.save_message(
        conversation_id=conv_id,
        user_message="Explain Transformer Architecture.",
        assistant_message="The Transformer architecture is based on self-attention...",
        rewritten_query="Explain Transformer Architecture.",
        retrieved_documents=[{"document_id": "doc1", "filename": "t.pdf", "text": "self-attention", "page": 1, "score": 0.9}],
        confidence=0.95,
        agent_trace=[{"agent": "Retriever", "status": "pass", "latency_ms": 10}]
    )

    history = store.get_history(conv_id)
    assert len(history) == 2
    assert history[0]["role"] == "user"
    assert history[0]["content"] == "Explain Transformer Architecture."
    assert history[1]["role"] == "assistant"
    assert history[1]["content"] == "The Transformer architecture is based on self-attention..."
    assert history[1]["rewritten_query"] == "Explain Transformer Architecture."
    assert history[1]["confidence"] == 0.95
    assert len(history[1]["retrieved_documents"]) == 1
    assert history[1]["retrieved_documents"][0]["document_id"] == "doc1"
    assert len(history[1]["agent_trace"]) == 1
    assert history[1]["agent_trace"][0]["agent"] == "Retriever"

    # Clear history
    store.clear_history(conv_id)
    assert len(store.get_history(conv_id)) == 0


def test_history_formatter():
    history = [
        {"role": "user", "content": "What is attention?"},
        {"role": "assistant", "content": "Attention is a mechanism..."},
        {"role": "user", "content": "Who invented it?"},
        {"role": "assistant", "content": "Vaswani et al. invented it..."}
    ]

    history_str = format_history_to_string(history)
    expected = (
        "User: What is attention?\n"
        "Assistant: Attention is a mechanism...\n"
        "User: Who invented it?\n"
        "Assistant: Vaswani et al. invented it..."
    )
    assert history_str == expected


def test_query_rewriter(monkeypatch):
    # Mock chat_completion to return rewritten query
    def mock_chat_completion(system, user, *args, **kwargs):
        if "Who invented it?" in user:
            return "Who invented the Transformer attention mechanism?"
        return user

    monkeypatch.setattr("app.memory.query_rewriter.chat_completion", mock_chat_completion)

    # Empty history
    assert rewrite_query("Who invented it?", "") == "Who invented it?"

    # With history
    history_str = "User: What is the Transformer?\nAssistant: It is a deep learning architecture..."
    rewritten = rewrite_query("Who invented it?", history_str)
    assert rewritten == "Who invented the Transformer attention mechanism?"
