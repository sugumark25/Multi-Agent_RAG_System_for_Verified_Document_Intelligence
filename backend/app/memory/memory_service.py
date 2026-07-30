from typing import Any, Dict, List, Tuple

from app.memory.history_formatter import format_history_to_string
from app.memory.memory_manager import get_memory_store
from app.memory.query_rewriter import rewrite_query


def load_conversation_history(conversation_id: str) -> List[Dict[str, Any]]:
    store = get_memory_store()
    return store.get_history(conversation_id)


def save_conversation_turn(
    conversation_id: str,
    user_message: str,
    assistant_message: str,
    rewritten_query: str,
    retrieved_documents: List[Dict[str, Any]],
    confidence: float,
    agent_trace: List[Dict[str, Any]],
) -> None:
    store = get_memory_store()
    store.save_message(
        conversation_id=conversation_id,
        user_message=user_message,
        assistant_message=assistant_message,
        rewritten_query=rewritten_query,
        retrieved_documents=retrieved_documents,
        confidence=confidence,
        agent_trace=agent_trace
    )


def clear_conversation_history(conversation_id: str) -> None:
    store = get_memory_store()
    store.clear_history(conversation_id)


def reformulate_query(question: str, conversation_id: str) -> Tuple[str, List[Dict[str, Any]]]:
    """Loads history, formats it, rewrites the query, and returns (rewritten_query, history)."""
    history = load_conversation_history(conversation_id)
    history_str = format_history_to_string(history)
    rewritten = rewrite_query(question, history_str)
    return rewritten, history
