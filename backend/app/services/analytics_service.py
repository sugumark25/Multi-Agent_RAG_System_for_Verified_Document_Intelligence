from sqlalchemy import Integer, func, select

from app.models import AnalyticsEvent, Chat, Document, Message


def get_summary(db, owner_id: str | None, *, include_content=False):
    docs = select(func.count(Document.id))
    messages = select(Message).join(Chat, Chat.id == Message.chat_id).where(Message.role == "assistant")
    events = select(AnalyticsEvent)
    if owner_id is not None:
        docs = docs.where(Document.owner_id == owner_id)
        messages = messages.where(Chat.owner_id == owner_id)
        events = events.where(AnalyticsEvent.owner_id == owner_id)
    m = messages.subquery()
    e = events.subquery()
    total, avg = db.execute(select(func.count(m.c.id), func.avg(m.c.confidence))).one()
    latency = db.scalar(select(func.avg(e.c.latency_ms)).where(e.c.event_type == "query"))
    attempted = db.scalar(
        select(func.count(m.c.id)).where(m.c.verification_status.in_(["verified", "unverified"]))
    )
    verified = db.scalar(select(func.count(m.c.id)).where(m.c.verification_status == "verified"))
    grouped = db.execute(
        select(e.c.agent, func.count(e.c.id), func.sum(e.c.success.cast(Integer)))
        .where(e.c.agent.is_not(None))
        .group_by(e.c.agent)
    ).all()
    result = {
        "total_documents": db.scalar(docs),
        "total_questions": total,
        "avg_response_time_ms": round(float(latency or 0), 1),
        "avg_confidence": round(float(avg or 0), 3),
        "verification_success_rate": round(verified / attempted, 3) if attempted else 0.0,
        "agent_success_rates": {a: round((ok or 0) / count, 3) for a, count, ok in grouped},
        "recent_verifications": [],
    }
    if include_content and owner_id:
        recent = db.scalars(
            messages.where(Message.verification_status.in_(["verified", "unverified"]))
            .order_by(Message.created_at.desc())
            .limit(5)
        ).all()
        result["recent_verifications"] = [
            {
                "id": r.id,
                "answer": r.content[:100],
                "confidence": r.confidence,
                "verification_status": r.verification_status,
                "verified_claims": r.verified_claims,
                "unsupported_claims": r.unsupported_claims,
                "created_at": r.created_at.isoformat(),
            }
            for r in recent
        ]
    return result
