from app.memory.conversation_store import get_history


def load_conversation_history(db, owner_id: str, chat_id: str):
    return get_history(db, owner_id, chat_id)


def format_history_to_string(history: list[dict], budget=10000):
    # Bounding characters as well as turns limits request size without extra LLM calls.
    parts = []
    for item in history[-12:]:
        if item["role"] in ("user", "assistant"):
            parts.append(f"{item['role'].title()}: {item['content'][:2000]}")
    return "\n".join(parts)[-budget:]
