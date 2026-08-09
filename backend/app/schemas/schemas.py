from datetime import datetime
from typing import Optional, List, Any, Dict

from pydantic import BaseModel, EmailStr


class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    email: str
    full_name: Optional[str]
    role: str
    is_verified: bool

    class Config:
        from_attributes = True


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class DocumentOut(BaseModel):
    id: str
    filename: str
    status: str
    verification_status: str
    num_chunks: int
    num_pages: int
    created_at: datetime

    class Config:
        from_attributes = True


class ChatCreate(BaseModel):
    title: Optional[str] = "New chat"


class ChatOut(BaseModel):
    id: str
    title: str
    created_at: datetime

    class Config:
        from_attributes = True


class QueryRequest(BaseModel):
    chat_id: Optional[str] = None
    conversation_id: Optional[str] = None
    question: str
    document_ids: Optional[List[str]] = None  # scope retrieval, optional


class Citation(BaseModel):
    document_id: str
    filename: str
    page: Optional[int] = None
    chunk_text: str
    score: float
    verification_status: Optional[str] = "unverified"


class AgentStep(BaseModel):
    agent: str
    status: str  # running | pass | fail | skipped
    latency_ms: int
    detail: Optional[str] = None


class QueryResponse(BaseModel):
    message_id: str
    answer: str
    rewritten_query: Optional[str] = None
    citations: List[Citation]
    confidence: float
    verified_claims: int
    unsupported_claims: int
    agent_trace: List[AgentStep]
    history: Optional[List[Dict[str, Any]]] = None


class AnalyticsSummary(BaseModel):
    total_documents: int
    total_questions: int
    avg_response_time_ms: float
    avg_confidence: float
    verification_success_rate: float
    agent_success_rates: Dict[str, float]
    recent_verifications: Optional[List[Dict[str, Any]]] = None


class TaskCreate(BaseModel):
    title: str
    description: Optional[str] = None
    assigned_to_id: str
    due_date: Optional[datetime] = None
    priority: Optional[str] = "medium"  # low, medium, high


class TaskOut(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    assigned_to_id: str
    assigned_to_name: Optional[str] = None
    assigned_by_id: str
    assigned_by_name: Optional[str] = None
    status: str
    created_at: datetime
    due_date: Optional[datetime] = None
    priority: str
    email_status: str

    class Config:
        from_attributes = True