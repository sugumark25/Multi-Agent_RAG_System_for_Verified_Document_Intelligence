from collections import defaultdict
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models import AnalyticsEvent, Document, Message


def log_event(db: Session, event_type: str, agent: str = None, latency_ms: int = None,
              success: bool = True, meta: dict = None):
    event = AnalyticsEvent(
        event_type=event_type, agent=agent, latency_ms=latency_ms,
        success=success, meta=meta or {},
    )
    db.add(event)
    db.commit()


def get_summary(db: Session) -> dict:
    total_documents = db.query(Document).count()
    total_questions = db.query(Message).filter(Message.role == "assistant").count()

    avg_latency = db.query(func.avg(AnalyticsEvent.latency_ms)).filter(
        AnalyticsEvent.event_type == "query"
    ).scalar() or 0

    avg_confidence = db.query(func.avg(Message.confidence)).filter(
        Message.role == "assistant"
    ).scalar() or 0

    total_msgs = db.query(Message).filter(Message.role == "assistant").count()
    failed_verifications = db.query(AnalyticsEvent).filter(
        AnalyticsEvent.event_type == "verification_fail"
    ).count()
    verification_success_rate = (
        1 - (failed_verifications / total_msgs) if total_msgs else 1.0
    )

    agent_events = db.query(AnalyticsEvent.agent, AnalyticsEvent.success).filter(
        AnalyticsEvent.agent.isnot(None)
    ).all()
    agent_stats = defaultdict(lambda: [0, 0])  # agent -> [success_count, total_count]
    for agent, success in agent_events:
        agent_stats[agent][1] += 1
        if success:
            agent_stats[agent][0] += 1
    agent_success_rates = {
        agent: round(s / t, 3) if t else 0.0 for agent, (s, t) in agent_stats.items()
    }

    recent_events = db.query(Message).filter(Message.role == "assistant").order_by(Message.created_at.desc()).limit(5).all()
    recent_verifications = [
        {
            "id": msg.id,
            "answer": msg.content[:100] + "..." if len(msg.content) > 100 else msg.content,
            "confidence": msg.confidence,
            "verified_claims": msg.verified_claims,
            "unsupported_claims": msg.unsupported_claims,
            "created_at": msg.created_at.isoformat() if msg.created_at else None
        }
        for msg in recent_events
    ]

    return {
        "total_documents": total_documents,
        "total_questions": total_questions,
        "avg_response_time_ms": round(float(avg_latency), 1),
        "avg_confidence": round(float(avg_confidence), 3),
        "verification_success_rate": round(verification_success_rate, 3),
        "agent_success_rates": agent_success_rates,
        "recent_verifications": recent_verifications,
    }