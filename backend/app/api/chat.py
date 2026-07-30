import time

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models import Chat, Message, User
from app.schemas.schemas import ChatCreate, ChatOut, QueryRequest, QueryResponse
from app.api.auth import get_current_user
from app.agents.graph import run_pipeline
from app.services.analytics_service import log_event
from app.services.llm_client import LLMQuotaError, LLMAuthError, LLMConnectionError

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("/new", response_model=ChatOut)
def new_chat(payload: ChatCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    chat = Chat(owner_id=user.id, title=payload.title or "New chat")
    db.add(chat)
    db.commit()
    db.refresh(chat)
    return ChatOut.model_validate(chat)


@router.get("", response_model=list[ChatOut])
def list_chats(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    chats = db.query(Chat).filter(Chat.owner_id == user.id).order_by(Chat.created_at.desc()).all()
    return [ChatOut.model_validate(c) for c in chats]


@router.post("/query", response_model=QueryResponse)
def query(payload: QueryRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conv_id = payload.conversation_id or payload.chat_id
    if not conv_id:
        raise HTTPException(status_code=400, detail="conversation_id or chat_id is required")

    chat = db.query(Chat).filter(Chat.id == conv_id, Chat.owner_id == user.id).first()
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    db.add(Message(chat_id=chat.id, role="user", content=payload.question))
    db.commit()

    start = time.time()
    try:
        result = run_pipeline(payload.question, conversation_id=chat.id, document_ids=payload.document_ids)
    except LLMQuotaError as e:
        log_event(db, "query", success=False, meta={"error": "quota"})
        raise HTTPException(status_code=402, detail=str(e))
    except LLMAuthError as e:
        log_event(db, "query", success=False, meta={"error": "auth"})
        raise HTTPException(status_code=401, detail=str(e))
    except LLMConnectionError as e:
        log_event(db, "query", success=False, meta={"error": "connection"})
        raise HTTPException(status_code=503, detail=str(e))

    total_latency = int((time.time() - start) * 1000)

    verification = result.get("verification_result", {})
    message = Message(
        chat_id=chat.id,
        role="assistant",
        content=result.get("final_answer", ""),
        citations=result.get("citations", []),
        confidence=result.get("confidence", 0.0),
        verified_claims=verification.get("verified_claims", 0),
        unsupported_claims=verification.get("unsupported_claims", 0),
        agent_trace=result.get("trace", []),
    )
    db.add(message)
    db.commit()
    db.refresh(message)

    log_event(db, "query", latency_ms=total_latency, success=verification.get("verified", False))
    for step in result.get("trace", []):
        log_event(
            db, event_type="agent_step", agent=step["agent"],
            latency_ms=step["latency_ms"], success=(step["status"] != "fail"),
        )
    if not verification.get("verified", True):
        log_event(db, "verification_fail")

    # Format history output for Pydantic serialization
    raw_history = result.get("history", [])
    history_output = [
        {"role": h["role"], "content": h["content"]}
        for h in raw_history
    ]

    return QueryResponse(
        message_id=message.id,
        answer=message.content,
        rewritten_query=result.get("rewritten_query"),
        citations=message.citations,
        confidence=message.confidence,
        verified_claims=message.verified_claims,
        unsupported_claims=message.unsupported_claims,
        agent_trace=message.agent_trace,
        history=history_output,
    )


@router.get("/{chat_id}/messages")
def get_messages(chat_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    chat = db.query(Chat).filter(Chat.id == chat_id, Chat.owner_id == user.id).first()
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    messages = db.query(Message).filter(Message.chat_id == chat_id).order_by(Message.created_at.asc()).all()
    return [
        {
            "id": m.id, "role": m.role, "content": m.content, "citations": m.citations,
            "confidence": m.confidence, "verified_claims": m.verified_claims,
            "unsupported_claims": m.unsupported_claims, "agent_trace": m.agent_trace,
            "created_at": m.created_at,
        }
        for m in messages
    ]