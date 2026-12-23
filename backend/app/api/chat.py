from time import perf_counter

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.graph import run_pipeline
from app.api.auth import get_current_user
from app.database.session import get_db
from app.memory.memory_service import load_conversation_history
from app.models import AnalyticsEvent, Chat, Document, Message, User
from app.schemas.schemas import ChatCreate, ChatOut, QueryRequest, QueryResponse
from app.services.rate_limit import limit

router = APIRouter(prefix="/api/chat", tags=["chat"])


def owned_chat(db, chat_id, user_id):
    chat = db.scalar(select(Chat).where(Chat.id == chat_id, Chat.owner_id == user_id))
    if not chat:
        raise HTTPException(404, "Chat not found")
    return chat


@router.post("/new", response_model=ChatOut, status_code=201)
def new_chat(payload: ChatCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    chat = Chat(owner_id=user.id, title=payload.title)
    db.add(chat)
    db.commit()
    return chat


@router.get("", response_model=list[ChatOut])
def list_chats(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(Chat).where(Chat.owner_id == user.id).order_by(Chat.created_at.desc()).limit(200)
    ).all()


def document_scope(db, user_id, ids):
    stmt = select(Document.id).where(
        Document.owner_id == user_id,
        Document.status == "ready",
        Document.verification_status != "integrity_failed",
    )
    if ids is not None:
        if not ids:
            return []
        wanted = set(ids)
        found = db.scalars(stmt.where(Document.id.in_(wanted))).all()
        if set(found) != wanted:
            raise HTTPException(404, "A selected document is unavailable")
        return found
    found = db.scalars(stmt.limit(101)).all()
    if len(found) > 100:
        raise HTTPException(400, "Select up to 100 documents")
    return found


@router.post("/query", response_model=QueryResponse)
def query(payload: QueryRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    limit(f"chat:{user.id}", 30, 60)
    uid = user.id
    mode = payload.mode or ("general" if payload.document_ids == [] else "document")
    ids = [] if mode == "general" else document_scope(db, uid, payload.document_ids)
    chat_id = payload.chat_id or payload.conversation_id
    if chat_id:
        chat = owned_chat(db, chat_id, uid)
    else:
        chat = Chat(owner_id=uid, title=payload.question[:120])
        db.add(chat)
        db.flush()
    cid = chat.id
    history = load_conversation_history(db, uid, cid)
    db.commit()  # release DB transaction before slow AI operations
    start = perf_counter()
    result = run_pipeline(payload.question, owner_id=uid, document_ids=ids, history=history, mode=mode)
    verification = result.get("verification_result", {})
    # Recheck scope after retrieval, e.g. a concurrent deletion invalidates an answer.
    if mode == "document" and ids:
        document_scope(db, uid, ids)
    owned_chat(db, cid, uid)
    message = Message(
        chat_id=cid,
        role="assistant",
        content=result["final_answer"],
        rewritten_query=result.get("rewritten_query"),
        citations=result.get("citations", []),
        confidence=result.get("confidence", 0),
        verification_status=result["verification_status"],
        verified_claims=verification.get("verified_claims", 0),
        unsupported_claims=verification.get("unsupported_claims", 0),
        agent_trace=result.get("trace", []),
    )
    # Flush user separately for deterministic chronological order.
    db.add(Message(chat_id=cid, role="user", content=payload.question))
    db.flush()
    db.add(message)
    db.add(
        AnalyticsEvent(
            owner_id=uid,
            event_type="query",
            latency_ms=round((perf_counter() - start) * 1000),
            success=result["verification_status"] != "failed",
        )
    )
    for item in message.agent_trace:
        db.add(
            AnalyticsEvent(
                owner_id=uid,
                event_type="agent",
                agent=item["agent"],
                latency_ms=item["latency_ms"],
                success=item["status"] != "fail",
            )
        )
    db.commit()
    return QueryResponse(
        chat_id=cid,
        message_id=message.id,
        answer=message.content,
        rewritten_query=message.rewritten_query,
        citations=message.citations,
        confidence=message.confidence,
        verification_status=message.verification_status,
        verified_claims=message.verified_claims,
        unsupported_claims=message.unsupported_claims,
        agent_trace=message.agent_trace,
        history=load_conversation_history(db, uid, cid),
    )


@router.get("/{chat_id}/messages")
def get_messages(chat_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    owned_chat(db, chat_id, user.id)
    rows = db.scalars(
        select(Message).where(Message.chat_id == chat_id).order_by(Message.created_at, Message.id).limit(1000)
    ).all()
    return [
        {
            k: getattr(m, k)
            for k in (
                "id",
                "role",
                "content",
                "created_at",
                "rewritten_query",
                "citations",
                "confidence",
                "verification_status",
                "verified_claims",
                "unsupported_claims",
                "agent_trace",
            )
        }
        for m in rows
    ]


@router.delete("/{chat_id}")
def delete_chat(chat_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.delete(owned_chat(db, chat_id, user.id))
    db.commit()
    return {"message": "Chat deleted"}
