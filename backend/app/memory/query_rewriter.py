import logging

from app.config.config import settings
from app.services.llm_client import chat_completion

logger = logging.getLogger(__name__)


def rewrite_query(question: str, history_str: str) -> str:
    """Uses LLM to rewrite the query into a standalone question based on history.
    If history is empty, returns the original question.
    """
    if not history_str.strip():
        return question

    system_prompt = (
        "You are an expert query reformulator. Your task is to analyze the conversation history and the latest user query, "
        "and rewrite the query into a fully self-contained, standalone question that can be understood without any history. "
        "Rules:\n"
        "1. Do NOT answer the question. Only rewrite it.\n"
        "2. If the query does not depend on the history (e.g. it is already standalone or a general greeting), output the original query verbatim.\n"
        "3. Output ONLY the rewritten question. Do not add any introduction, explanations, or quotes."
    )

    user_prompt = (
        f"Conversation History:\n{history_str}\n\n"
        f"Latest User Query: {question}\n\n"
        f"Standalone Query:"
    )

    try:
        rewritten = chat_completion(
            system=system_prompt,
            user=user_prompt,
            model=settings.groq_model_mini,
            temperature=0.0
        )
        rewritten = rewritten.strip().strip('"').strip("'")
        if not rewritten:
            return question
        logger.info("Rewrote query: '%s' -> '%s'", question, rewritten)
        return rewritten
    except Exception as e:
        logger.warning("Failed to rewrite query: %s. Using original query.", e)
        return question
