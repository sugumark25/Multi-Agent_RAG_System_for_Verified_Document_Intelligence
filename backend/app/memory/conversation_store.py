from sqlalchemy import select

from app.models import Chat, Message


def get_history(db, owner_id: str, chat_id: str, limit=12):
    if not chat_id or not owner_id:
        return []
    messages = db.scalars(
        select(Message)
        .join(Chat, Chat.id == Message.chat_id)
        .where(Chat.owner_id == owner_id, Message.chat_id == chat_id)
        .order_by(Message.created_at.desc(), Message.id.desc())
        .limit(limit)
    ).all()
    return [{"role": m.role, "content": m.content} for m in reversed(messages)]
