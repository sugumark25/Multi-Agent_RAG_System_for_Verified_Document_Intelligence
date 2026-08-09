from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.database.session import get_db
from app.models import User, Task
from app.schemas.schemas import TaskCreate, TaskOut
from app.api.auth import get_current_user, require_admin
from app.services.email_service import send_task_assignment_email

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


@router.post("", response_model=TaskOut)
def create_task(
    payload: TaskCreate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    # Validate assignee exists
    assignee = db.query(User).filter(User.id == payload.assigned_to_id).first()
    if not assignee:
        raise HTTPException(status_code=404, detail="Assigned user not found")

    new_task = Task(
        title=payload.title,
        description=payload.description,
        assigned_to_id=payload.assigned_to_id,
        assigned_by_id=admin.id,
        status="pending",
        due_date=payload.due_date,
        priority=payload.priority or "medium",
        email_status="pending",
    )
    db.add(new_task)

    # Send email notification to assignee in the same transaction
    try:
        success = send_task_assignment_email(
            user_email=assignee.email,
            task_title=new_task.title,
            task_desc=new_task.description,
            assigner_name=admin.full_name or admin.email
        )
        new_task.email_status = "sent" if success else "failed"
    except Exception:
        new_task.email_status = "failed"

    db.commit()
    db.refresh(new_task)

    # Populate names for response schema
    task_out = TaskOut.model_validate(new_task)
    task_out.assigned_to_name = assignee.full_name or assignee.email
    task_out.assigned_by_name = admin.full_name or admin.email
    return task_out


@router.get("", response_model=List[TaskOut])
def get_tasks(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if user.role == "admin":
        # Admins can see all tasks
        tasks = db.query(Task).all()
    else:
        # Regular users can only see tasks assigned to them
        tasks = db.query(Task).filter(Task.assigned_to_id == user.id).all()

    results = []
    for t in tasks:
        assignee = db.query(User).filter(User.id == t.assigned_to_id).first()
        assigner = db.query(User).filter(User.id == t.assigned_by_id).first()
        
        task_out = TaskOut.model_validate(t)
        task_out.assigned_to_name = assignee.full_name or assignee.email if assignee else "Unknown"
        task_out.assigned_by_name = assigner.full_name or assigner.email if assigner else "Unknown"
        results.append(task_out)

    return results


@router.patch("/{task_id}", response_model=TaskOut)
def update_task_status(
    task_id: str,
    status: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    # Only assignee or admin can update
    if task.assigned_to_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to update this task")

    if status not in ["pending", "in_progress", "completed"]:
        raise HTTPException(status_code=400, detail="Invalid task status")

    task.status = status
    db.commit()
    db.refresh(task)

    assignee = db.query(User).filter(User.id == task.assigned_to_id).first()
    assigner = db.query(User).filter(User.id == task.assigned_by_id).first()

    task_out = TaskOut.model_validate(task)
    task_out.assigned_to_name = assignee.full_name or assignee.email if assignee else "Unknown"
    task_out.assigned_by_name = assigner.full_name or assigner.email if assigner else "Unknown"
    return task_out


@router.delete("/{task_id}")
def delete_task(
    task_id: str,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    db.delete(task)
    db.commit()
    return {"message": "Task deleted successfully"}
