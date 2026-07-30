import json
import time
from abc import ABC, abstractmethod
from datetime import datetime
from typing import Any, Dict, List, Optional

import redis

from app.database.session import SessionLocal
from app.models import ConversationHistory


class BaseConversationStore(ABC):
    @abstractmethod
    def save_message(
        self,
        conversation_id: str,
        user_message: str,
        assistant_message: str,
        rewritten_query: str,
        retrieved_documents: List[Dict[str, Any]],
        confidence: float,
        agent_trace: List[Dict[str, Any]],
    ) -> None:
        pass

    @abstractmethod
    def get_history(self, conversation_id: str) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def clear_history(self, conversation_id: str) -> None:
        pass


class InMemoryConversationStore(BaseConversationStore):
    def __init__(self):
        self._stores: Dict[str, List[Dict[str, Any]]] = {}

    def save_message(
        self,
        conversation_id: str,
        user_message: str,
        assistant_message: str,
        rewritten_query: str,
        retrieved_documents: List[Dict[str, Any]],
        confidence: float,
        agent_trace: List[Dict[str, Any]],
    ) -> None:
        if conversation_id not in self._stores:
            self._stores[conversation_id] = []

        t = time.time()
        # Store individual role turns to keep simple format
        self._stores[conversation_id].append({
            "role": "user",
            "content": user_message,
            "timestamp": t,
            "rewritten_query": rewritten_query,
            "retrieved_documents": retrieved_documents,
            "confidence": confidence,
            "agent_trace": agent_trace
        })
        self._stores[conversation_id].append({
            "role": "assistant",
            "content": assistant_message,
            "timestamp": t,
            "rewritten_query": rewritten_query,
            "retrieved_documents": retrieved_documents,
            "confidence": confidence,
            "agent_trace": agent_trace
        })

    def get_history(self, conversation_id: str) -> List[Dict[str, Any]]:
        return self._stores.get(conversation_id, [])

    def clear_history(self, conversation_id: str) -> None:
        if conversation_id in self._stores:
            del self._stores[conversation_id]


class SQLiteConversationStore(BaseConversationStore):
    def __init__(self, db_path: Optional[str] = None):
        self.db_path = db_path
        if db_path:
            from sqlalchemy import create_engine
            from sqlalchemy.orm import sessionmaker

            connect_args = {}
            if db_path.startswith("sqlite") or "/" in db_path or "\\" in db_path:
                connect_args = {"check_same_thread": False}

            url = db_path
            if not url.startswith("sqlite:///"):
                url = f"sqlite:///{db_path}"

            self.engine = create_engine(url, connect_args=connect_args)
            # Make sure metadata registers and creates tables in the test db file
            from app.models import Base
            Base.metadata.create_all(bind=self.engine)
            self.session_factory = sessionmaker(
                autocommit=False, autoflush=False, bind=self.engine
            )
        else:
            self.session_factory = SessionLocal

    def _get_db(self):
        return self.session_factory()

    def save_message(
        self,
        conversation_id: str,
        user_message: str,
        assistant_message: str,
        rewritten_query: str,
        retrieved_documents: List[Dict[str, Any]],
        confidence: float,
        agent_trace: List[Dict[str, Any]],
    ) -> None:
        db = self._get_db()
        try:
            record = ConversationHistory(
                conversation_id=conversation_id,
                user_message=user_message,
                assistant_message=assistant_message,
                timestamp=datetime.utcnow(),
                rewritten_query=rewritten_query,
                retrieved_documents=retrieved_documents,
                confidence=confidence,
                agent_trace=agent_trace
            )
            db.add(record)
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    def get_history(self, conversation_id: str) -> List[Dict[str, Any]]:
        db = self._get_db()
        try:
            records = db.query(ConversationHistory).filter(
                ConversationHistory.conversation_id == conversation_id
            ).order_by(ConversationHistory.timestamp.asc()).all()

            history = []
            for r in records:
                # Add user message
                history.append({
                    "role": "user",
                    "content": r.user_message,
                    "timestamp": r.timestamp.timestamp(),
                    "rewritten_query": r.rewritten_query,
                    "retrieved_documents": r.retrieved_documents,
                    "confidence": r.confidence,
                    "agent_trace": r.agent_trace
                })
                # Add assistant message
                history.append({
                    "role": "assistant",
                    "content": r.assistant_message,
                    "timestamp": r.timestamp.timestamp(),
                    "rewritten_query": r.rewritten_query,
                    "retrieved_documents": r.retrieved_documents,
                    "confidence": r.confidence,
                    "agent_trace": r.agent_trace
                })
            return history
        finally:
            db.close()

    def clear_history(self, conversation_id: str) -> None:
        db = self._get_db()
        try:
            db.query(ConversationHistory).filter(
                ConversationHistory.conversation_id == conversation_id
            ).delete()
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()


class RedisConversationStore(BaseConversationStore):
    def __init__(self, redis_url: str = "redis://localhost:6379/0"):
        self.client = redis.Redis.from_url(redis_url, decode_responses=True)

    def save_message(
        self,
        conversation_id: str,
        user_message: str,
        assistant_message: str,
        rewritten_query: str,
        retrieved_documents: List[Dict[str, Any]],
        confidence: float,
        agent_trace: List[Dict[str, Any]],
    ) -> None:
        t = time.time()
        user_msg = {
            "role": "user",
            "content": user_message,
            "timestamp": t,
            "rewritten_query": rewritten_query,
            "retrieved_documents": retrieved_documents,
            "confidence": confidence,
            "agent_trace": agent_trace
        }
        assistant_msg = {
            "role": "assistant",
            "content": assistant_message,
            "timestamp": t,
            "rewritten_query": rewritten_query,
            "retrieved_documents": retrieved_documents,
            "confidence": confidence,
            "agent_trace": agent_trace
        }
        key = f"conv_history:{conversation_id}"
        self.client.rpush(key, json.dumps(user_msg), json.dumps(assistant_msg))

    def get_history(self, conversation_id: str) -> List[Dict[str, Any]]:
        key = f"conv_history:{conversation_id}"
        items = self.client.lrange(key, 0, -1)
        history = []
        for item in items:
            try:
                history.append(json.loads(item))
            except Exception:
                pass
        return history

    def clear_history(self, conversation_id: str) -> None:
        key = f"conv_history:{conversation_id}"
        self.client.delete(key)
