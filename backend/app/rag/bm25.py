import hashlib
import json
import re
from functools import lru_cache

import redis
from rank_bm25 import BM25Okapi

from app.config.config import get_settings


def tokenize(text):
    return re.findall(r"\w+", text.casefold())


@lru_cache(maxsize=8)
def _index(texts: tuple[str, ...]):
    return BM25Okapi([tokenize(t) for t in texts])


def search(corpus: list[dict], query: str, top_k=20):
    rows = [c for c in corpus if tokenize(c["text"])]
    tokens = tokenize(query)
    if not rows or not tokens:
        return []
    scores = _index(tuple(c["text"] for c in rows)).get_scores(tokens)
    ranked = sorted(zip(rows, scores), key=lambda item: float(item[1]), reverse=True)
    # BM25 implementations may return zero or negative IDF for small collections.
    return [(row, float(score)) for row, score in ranked if set(tokens).intersection(tokenize(row["text"]))][
        :top_k
    ]


def cached_corpus(owner_id, document_ids, loader):
    # Ready documents are immutable; deleting/re-uploading produces a new document ID.
    s = get_settings()
    key = (
        "docchat:corpus:"
        + hashlib.sha256(
            json.dumps([owner_id, sorted(document_ids)], separators=(",", ":")).encode()
        ).hexdigest()
    )
    client = None
    if s.redis_url:
        try:
            client = redis.Redis.from_url(s.redis_url, socket_timeout=1, socket_connect_timeout=1)
            cached = client.get(key)
            if cached:
                rows = json.loads(cached)
                if isinstance(rows, list) and all(
                    r.get("owner_id") == owner_id and r.get("document_id") in document_ids for r in rows
                ):
                    return rows
        except (redis.RedisError, ValueError, TypeError, AttributeError):
            pass
    rows = loader()
    if client:
        try:
            raw = json.dumps(rows)
            if len(raw) < 10_000_000:
                client.setex(key, 300, raw)
        except redis.RedisError:
            pass
    return rows
