import hashlib
import logging
import pickle
import re
from typing import Any

import redis
from rank_bm25 import BM25Okapi

from app.config.config import settings

logger = logging.getLogger(__name__)

_redis = redis.Redis.from_url(
    settings.redis_url,
    decode_responses=False,
    socket_connect_timeout=2,
    socket_timeout=2,
)


def _tokenize(text: str) -> list[str]:
    return re.findall(r"\b[a-z0-9]+\b", text.lower())


def build_index_key(
    document_ids: list[str],
    corpus: list[dict[str, Any]] | None = None,
) -> str:
    raw_parts = sorted(str(document_id) for document_id in document_ids)

    if corpus:
        raw_parts.extend(
            f"{item.get('id')}:{len(str(item.get('text', '')))}"
            for item in corpus
        )

    raw_value = "|".join(raw_parts)
    digest = hashlib.sha256(raw_value.encode("utf-8")).hexdigest()

    return f"bm25:{digest}"


def build_index(
    corpus: list[dict[str, Any]],
) -> BM25Okapi | None:
    tokenized_corpus = [
        _tokenize(str(item.get("text", "")))
        for item in corpus
    ]

    tokenized_corpus = [
        tokens for tokens in tokenized_corpus if tokens
    ]

    if not tokenized_corpus:
        return None

    return BM25Okapi(tokenized_corpus)


def build_and_cache_index(
    document_ids: list[str],
    corpus: list[dict[str, Any]],
) -> BM25Okapi | None:
    bm25 = build_index(corpus)

    if bm25 is None:
        return None

    key = build_index_key(document_ids, corpus)

    try:
        cached_data = pickle.dumps(
            {
                "bm25": bm25,
                "corpus": corpus,
            }
        )
        _redis.setex(key, 3600, cached_data)
    except redis.RedisError:
        logger.warning(
            "Redis unavailable; continuing without BM25 cache",
            exc_info=True,
        )

    return bm25


def search(
    document_ids: list[str],
    corpus: list[dict[str, Any]],
    query: str,
    top_k: int = 10,
) -> list[tuple[dict[str, Any], float]]:
    if not query.strip() or not corpus or top_k <= 0:
        return []

    key = build_index_key(document_ids, corpus)

    bm25 = None
    indexed_corpus = corpus

    try:
        cached = _redis.get(key)

        if cached:
            data = pickle.loads(cached)
            bm25 = data.get("bm25")
            indexed_corpus = data.get("corpus", corpus)

    except (
        redis.RedisError,
        pickle.PickleError,
        EOFError,
        AttributeError,
        ValueError,
    ):
        logger.warning(
            "Unable to read BM25 cache; rebuilding index",
            exc_info=True,
        )

    if bm25 is None:
        bm25 = build_and_cache_index(document_ids, corpus)
        indexed_corpus = corpus

    if bm25 is None:
        return []

    query_tokens = _tokenize(query)

    if not query_tokens:
        return []

    scores = bm25.get_scores(query_tokens)

    ranked = sorted(
        zip(indexed_corpus, scores),
        key=lambda item: float(item[1]),
        reverse=True,
    )

    return [
        (document, float(score))
        for document, score in ranked[:top_k]
    ]