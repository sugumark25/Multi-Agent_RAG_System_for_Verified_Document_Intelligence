# Limits local abuse even if Redis is offline; Redis coordinates multiple processes.
import hashlib
import time
from collections import OrderedDict
from threading import Lock

import redis
from fastapi import HTTPException

from app.config.config import get_settings

_cache = OrderedDict()
_lock = Lock()


def limit(key: str, count: int, window: int):
    bucket = int(time.time()) // window
    key = "docchat:limit:" + hashlib.sha256(f"{key}:{bucket}:{window}".encode()).hexdigest()
    s = get_settings()
    if s.redis_url:
        try:
            client = redis.Redis.from_url(s.redis_url, socket_timeout=1, socket_connect_timeout=1)
            with client.pipeline() as pipe:
                pipe.incr(key)
                pipe.expire(key, window * 2)
                hits, _ = pipe.execute()
            if hits > count:
                raise HTTPException(429, "Too many requests. Try again later.")
            return
        except redis.RedisError:
            pass
    with _lock:
        hits = _cache.get(key, 0) + 1
        _cache[key] = hits
        _cache.move_to_end(key)
        while len(_cache) > 10000:
            _cache.popitem(last=False)
    if hits > count:
        raise HTTPException(429, "Too many requests. Try again later.")
