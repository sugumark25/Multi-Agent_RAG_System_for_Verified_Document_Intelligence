import json
import math
from functools import lru_cache
from threading import Lock

from openai import OpenAI

from app.config.config import get_settings

import logging
from openai import BadRequestError

logger = logging.getLogger(__name__)

@lru_cache
def get_client():
    s = get_settings()
    if not s.groq_api_key:
        raise RuntimeError("Groq API key is not configured")
    return OpenAI(
        base_url="https://api.groq.com/openai/v1", api_key=s.groq_api_key, timeout=30.0, max_retries=1
    )


@lru_cache
def get_embedder():
    from sentence_transformers import SentenceTransformer

    return SentenceTransformer(get_settings().embedding_model)


_embedding_lock = Lock()


def embed_texts(texts: list[str], *, query=False) -> list[list[float]]:
    if not texts:
        return []
    if query and "bge-small" in get_settings().embedding_model.lower():
        texts = ["Represent this sentence for searching relevant passages: " + t for t in texts]
    with _embedding_lock:
        vectors = get_embedder().encode(texts, normalize_embeddings=True, batch_size=32).tolist()
    if any(len(v) != get_settings().embedding_dim or not all(math.isfinite(x) for x in v) for v in vectors):
        raise RuntimeError("Embedding model dimension or values do not match configuration")
    return vectors



def chat_completion(
    system: str,
    user: str,
    *,
    model: str | None = None,
    temperature=0.1
) -> str:

    selected_model = (
        model or get_settings().groq_model_mini
    )

    messages = [
        {
            "role": "system",
            "content": system,
        },
        {
            "role": "user",
            "content": user,
        },
    ]

    for attempt in range(2):

        params = {
            "model": selected_model,
            "temperature": temperature,
            "messages": messages,
            "max_completion_tokens": (
                4096 if attempt == 0 else 8192
            ),
        }

        # GPT-OSS reasoning configuration
        if selected_model.startswith("openai/gpt-oss"):
            params["reasoning_effort"] = "low"

        result = get_client().chat.completions.create(
            **params
        )

        if not result.choices:

            logger.warning(
                "No completion choices: model=%s attempt=%s",
                selected_model,
                attempt + 1,
            )

            continue

        choice = result.choices[0]

        content = (
            choice.message.content or ""
        ).strip()

        finish_reason = choice.finish_reason

        logger.info(
            "LLM response: model=%s finish_reason=%s "
            "content_length=%s",
            selected_model,
            finish_reason,
            len(content),
        )

        if content and finish_reason == "stop":
            return content

        logger.warning(
            "Empty or incomplete LLM response: "
            "model=%s attempt=%s finish_reason=%s",
            selected_model,
            attempt + 1,
            finish_reason,
        )

    raise RuntimeError(
        f"Model {selected_model} failed to produce "
        "a complete answer after two attempts"
    )


def chat_completion_json(
    system: str,
    user: str,
    *,
    model: str | None = None
) -> dict:

    selected_model = model or get_settings().groq_model

    messages = [
        {
            "role": "system",
            "content": (
                system
                + "\nReturn exactly one valid JSON object."
                + "\nDo not include Markdown or code fences."
                + "\nUse valid JSON booleans and numbers."
            ),
        },
        {
            "role": "user",
            "content": user,
        },
    ]

    for attempt in range(2):

        try:
            params = {
                "model": selected_model,
                "temperature": 0,
                "messages": messages,
                "response_format": {"type": "json_object"},
                "max_completion_tokens": 4096,
            }

            if selected_model.startswith("openai/gpt-oss"):
                params["reasoning_effort"] = "low"

            result = get_client().chat.completions.create(
                **params
            )

            content = result.choices[0].message.content

            if not content:
                raise ValueError("Empty JSON response")

            data = json.loads(content)

            if not isinstance(data, dict):
                raise ValueError("Expected a JSON object")

            return data

        except (BadRequestError, ValueError) as error:

            logger.warning(
                "JSON generation failed: model=%s attempt=%s",
                selected_model,
                attempt + 1,
            )

            if isinstance(error, BadRequestError):
                if "failed to validate json" not in str(error).lower():
                    raise

            if attempt == 1:
                raise

            messages[0]["content"] += (
                "\nEnsure the JSON object is complete, "
                "concise and syntactically valid."
            )

    raise RuntimeError("JSON generation failed")
