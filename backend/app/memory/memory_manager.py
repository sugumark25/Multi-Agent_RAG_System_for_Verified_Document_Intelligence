import logging
import os

from app.config.config import settings
from app.memory.conversation_store import (
    BaseConversationStore,
    InMemoryConversationStore,
    SQLiteConversationStore,
    RedisConversationStore,
)

logger = logging.getLogger(__name__)

_store_instance: BaseConversationStore | None = None


def get_memory_store() -> BaseConversationStore:
    global _store_instance
    if _store_instance is None:
        mem_type = os.getenv("MEMORY_TYPE", "sqlite").lower()

        if mem_type == "redis":
            try:
                _store_instance = RedisConversationStore(redis_url=settings.redis_url)
                logger.info("Using Redis for Conversation Memory Store")
            except Exception as e:
                logger.warning("Redis memory store init failed, falling back to SQLite: %s", e)
                _store_instance = SQLiteConversationStore()
        elif mem_type == "in-memory":
            _store_instance = InMemoryConversationStore()
            logger.info("Using In-Memory for Conversation Memory Store")
        else:
            _store_instance = SQLiteConversationStore()
            logger.info("Using SQLite for Conversation Memory Store")

    return _store_instance
