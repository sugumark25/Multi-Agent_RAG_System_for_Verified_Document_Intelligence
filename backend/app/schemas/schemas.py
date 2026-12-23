from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class GoogleLogin(BaseModel):
    model_config = ConfigDict(extra="forbid")
    credential: str = Field(min_length=20, max_length=12000)


class GoogleChallengeOut(BaseModel):
    nonce: str
    expires_in: int


class UserOut(ORMModel):
    id: str
    email: EmailStr
    full_name: str
    role: Literal["user", "host"]
    is_verified: bool


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class DocumentOut(ORMModel):
    id: str
    filename: str
    status: str
    verification_status: str
    num_chunks: int
    num_pages: int
    created_at: datetime


class ChatCreate(BaseModel):
    title: str = Field("New chat", min_length=1, max_length=160)


class ChatOut(ORMModel):
    id: str
    title: str
    created_at: datetime


class QueryRequest(BaseModel):
    chat_id: str | None = None
    conversation_id: str | None = None
    question: str = Field(min_length=1, max_length=8000)
    document_ids: list[str] | None = Field(default=None, max_length=100)
    mode: Literal["document", "general"] | None = None

    @model_validator(mode="after")
    def validate_request(self):
        self.question = self.question.strip()
        if not self.question:
            raise ValueError("Question cannot be blank")
        if self.chat_id and self.conversation_id and self.chat_id != self.conversation_id:
            raise ValueError("Chat ID and conversation ID must match")
        return self


class Citation(BaseModel):
    source: str
    document_id: str
    filename: str
    page: int | None = None
    chunk_text: str
    score: float
    verification_status: str = "unverified"


class AgentStep(BaseModel):
    agent: str
    status: str
    latency_ms: int
    detail: str | None = None


class QueryResponse(BaseModel):
    chat_id: str
    message_id: str
    answer: str
    rewritten_query: str | None = None
    citations: list[Citation]
    confidence: float
    verification_status: str
    verified_claims: int
    unsupported_claims: int
    agent_trace: list[AgentStep]
    history: list[dict] | None = None


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    description: str = Field("", max_length=4000)
    assigned_to_id: str | None = None
    assigned_to_email: EmailStr | None = None
    due_date: datetime | None = None
    priority: Literal["low", "medium", "high"] = "medium"

    @model_validator(mode="after")
    def check_assignee(self):
        if bool(self.assigned_to_id) == bool(self.assigned_to_email):
            raise ValueError("Provide exactly one assignee ID or email")
        return self


class TaskOut(ORMModel):
    id: str
    title: str
    description: str
    assigned_to_id: str
    assigned_by_id: str
    assigned_to_name: str | None = None
    assigned_by_name: str | None = None
    status: str
    priority: str
    due_date: datetime | None = None
    email_status: str
    created_at: datetime


class TaskStatus(BaseModel):
    status: Literal["pending", "in_progress", "completed"]
