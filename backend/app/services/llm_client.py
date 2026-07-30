"""LLM client: chat completions via Groq (OpenAI-compatible API),
embeddings via a local sentence-transformers model (no API key, no quota).
"""
import json
from typing import List

from openai import (
    OpenAI,
    RateLimitError,
    AuthenticationError,
    APIConnectionError,
    APIStatusError,
)
from sentence_transformers import SentenceTransformer

from app.config.config import settings

_groq_client: OpenAI | None = None
_embedder: SentenceTransformer | None = None


class LLMQuotaError(Exception):
    """Raised when the provider account has no available quota/credit."""


class LLMAuthError(Exception):
    """Raised when the API key is missing or invalid."""


class LLMConnectionError(Exception):
    """Raised when the provider API cannot be reached at all."""


def get_client() -> OpenAI:
    global _groq_client
    if _groq_client is None:
        if not settings.groq_api_key:
            raise LLMAuthError(
                "GROQ_API_KEY is not set. Add it to backend/.env "
                "(get a free key at https://console.groq.com/keys)."
            )
        _groq_client = OpenAI(
            api_key=settings.groq_api_key,
            base_url="https://api.groq.com/openai/v1",
        )
    return _groq_client


def get_embedder() -> SentenceTransformer:
    global _embedder
    if _embedder is None:
        _embedder = SentenceTransformer(settings.embedding_model)
    return _embedder


def _translate_provider_error(e: Exception) -> Exception:
    if isinstance(e, RateLimitError):
        return LLMQuotaError(f"Groq rate limit / quota hit: {e}")
    if isinstance(e, AuthenticationError):
        return LLMAuthError(f"Groq rejected the API key: {e}")
    if isinstance(e, APIConnectionError):
        return LLMConnectionError(f"Could not reach the Groq API: {e}")
    if isinstance(e, APIStatusError):
        return LLMConnectionError(f"Groq API returned an error (status {e.status_code}): {e}")
    return e


def embed_texts(texts: List[str]) -> List[List[float]]:
    """Runs locally — no network call, no API key, no quota limit."""
    embedder = get_embedder()
    vectors = embedder.encode(texts, normalize_embeddings=True)
    return vectors.tolist()


def chat_completion(system: str, user: str, model: str | None = None, temperature: float = 0.2) -> str:
    client = get_client()
    try:
        resp = client.chat.completions.create(
            model=model or settings.groq_model_mini,
            temperature=temperature,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
        )
    except Exception as e:
        raise _translate_provider_error(e) from e
    return resp.choices[0].message.content or ""


def chat_completion_json(system: str, user: str, model: str | None = None) -> dict:
    """Forces a JSON-only response for structured agent outputs."""
    client = get_client()
    try:
        resp = client.chat.completions.create(
            model=model or settings.groq_model_mini,
            temperature=0,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
        )
    except Exception as e:
        raise _translate_provider_error(e) from e
    raw = resp.choices[0].message.content or "{}"
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {}


def score_relevance_batch(query: str, passages: List[str]) -> List[float]:
    if not passages:
        return []
    numbered = "\n".join(f"[{i}] {p[:600]}" for i, p in enumerate(passages))
    system = (
        "You are a relevance scoring engine. Score how relevant each numbered "
        "passage is to the query, from 0.0 (irrelevant) to 1.0 (directly answers it). "
        'Return strict JSON: {"scores": [<float>, ...]} in the same order as given.'
    )
    user = f"Query: {query}\n\nPassages:\n{numbered}"
    result = chat_completion_json(system, user)
    scores = result.get("scores")
    if not scores or len(scores) != len(passages):
        return [0.5 for _ in passages]
    return scores