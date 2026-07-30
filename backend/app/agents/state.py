from typing import TypedDict, List, Dict, Any, Optional


class AgentTraceStep(TypedDict):
    agent: str
    status: str  # running | pass | fail | skipped
    latency_ms: int
    detail: Optional[str]


class GraphState(TypedDict, total=False):
    question: str
    conversation_id: Optional[str]
    rewritten_query: Optional[str]
    history: List[Dict[str, Any]]
    document_ids: Optional[List[str]]
    retrieved_chunks: List[Dict[str, Any]]
    draft_answer: str
    verification_result: Dict[str, Any]  # {"verified": bool, "verified_claims": int, "unsupported_claims": int, "issues": [...]}
    correction_attempts: int
    final_answer: str
    citations: List[Dict[str, Any]]
    confidence: float
    trace: List[AgentTraceStep]