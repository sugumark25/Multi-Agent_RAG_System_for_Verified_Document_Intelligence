from fastapi import HTTPException
from sqlalchemy import select

from app.models import Task, User
from app.schemas.schemas import TaskOut
from app.services import email_service


def serialize_task(db, task):
    out = TaskOut.model_validate(task)
    assignee = db.get(User, task.assigned_to_id)
    assigner = db.get(User, task.assigned_by_id)
    out.assigned_to_name = assignee.full_name if assignee else None
    out.assigned_by_name = assigner.full_name if assigner else None
    return out


def create_task(db, host, payload):
    if host.role != "host":
        raise HTTPException(403, "Host access required")
    stmt = select(User).where(User.is_verified.is_(True), User.google_sub.is_not(None), User.role == "user")
    if payload.assigned_to_id:
        stmt = stmt.where(User.id == payload.assigned_to_id)
    else:
        stmt = stmt.where(User.email == str(payload.assigned_to_email).lower())
    user = db.scalar(stmt)
    if not user:
        raise HTTPException(404, "Verified assignee not found")
    task = Task(
        title=payload.title,
        description=payload.description,
        priority=payload.priority,
        due_date=payload.due_date,
        assigned_by_id=host.id,
        assigned_to_id=user.id,
    )
    db.add(task)
    db.commit()
    try:
        email_service.send_task_assignment_email(user.email, task.title, task.description)
        task.email_status = "sent"
    except email_service.EmailDeliveryError:
        task.email_status = "failed"
    db.commit()
    return serialize_task(db, task)


def get_task(db, user, task_id):
    stmt = select(Task).where(Task.id == task_id)
    if user.role != "host":
        stmt = stmt.where(Task.assigned_to_id == user.id)
    else:
        stmt = stmt.where(Task.assigned_by_id == user.id)
    task = db.scalar(stmt)
    if not task:
        raise HTTPException(404, "Task not found")
    return task
