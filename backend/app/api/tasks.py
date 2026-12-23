from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.auth import get_current_user, require_host
from app.database.session import get_db
from app.models import Task, User
from app.schemas.schemas import TaskCreate, TaskOut, TaskStatus
from app.services import task_service as svc

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


@router.post("", response_model=TaskOut, status_code=201)
def create_task(payload: TaskCreate, host: User = Depends(require_host), db: Session = Depends(get_db)):
    return svc.create_task(db, host, payload)


@router.get("", response_model=list[TaskOut])
def list_tasks(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    clause = Task.assigned_by_id == user.id if user.role == "host" else Task.assigned_to_id == user.id
    tasks = db.scalars(select(Task).where(clause).order_by(Task.created_at.desc()).limit(500)).all()
    return [svc.serialize_task(db, t) for t in tasks]


@router.patch("/{task_id}", response_model=TaskOut)
def update_status(
    task_id: str, payload: TaskStatus, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    task = svc.get_task(db, user, task_id)
    task.status = payload.status
    db.commit()
    return svc.serialize_task(db, task)


@router.delete("/{task_id}")
def delete_task(task_id: str, host: User = Depends(require_host), db: Session = Depends(get_db)):
    db.delete(svc.get_task(db, host, task_id))
    db.commit()
    return {"message": "Task deleted"}


@router.post("/{task_id}/retry-email", response_model=TaskOut)
def retry_email(task_id: str, host: User = Depends(require_host), db: Session = Depends(get_db)):
    from fastapi import HTTPException

    from app.services import email_service
    from app.services.rate_limit import limit

    limit(f"task-email:{host.id}", 10, 300)
    task = svc.get_task(db, host, task_id)
    if task.email_status != "failed":
        raise HTTPException(409, "Only failed notifications can be retried")
    assignee = db.get(User, task.assigned_to_id)
    try:
        email_service.send_task_assignment_email(assignee.email, task.title, task.description)
        task.email_status = "sent"
        db.commit()
    except email_service.EmailDeliveryError:
        raise HTTPException(503, "Notification could not be sent")
    return svc.serialize_task(db, task)
