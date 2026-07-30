from typing import Any, Dict, List


def format_history_to_string(history: List[Dict[str, Any]], max_turns: int = 10) -> str:
    """Formats the conversation history into a standard string:
    User: <question>
    Assistant: <answer>
    ...
    """
    if not history:
        return ""

    formatted_turns = []
    # history contains individual role entries. Keep the last max_turns * 2 messages.
    for msg in history[-(max_turns * 2):]:
        role = "User" if msg["role"] == "user" else "Assistant"
        formatted_turns.append(f"{role}: {msg['content']}")

    return "\n".join(formatted_turns)
