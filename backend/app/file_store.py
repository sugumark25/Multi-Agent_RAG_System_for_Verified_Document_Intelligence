import csv
import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
UPLOAD_DIR = BASE_DIR / "uploads"

DATA_DIR.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

USERS_FILE = DATA_DIR / "users.csv"
DOCUMENTS_FILE = DATA_DIR / "documents.csv"
CHATS_FILE = DATA_DIR / "chats.csv"
CHAT_HISTORY_FILE = DATA_DIR / "chat_history.csv"
ANALYTICS_FILE = DATA_DIR / "analytics.csv"
CHUNKS_FILE = DATA_DIR / "chunks.csv"

USER_FIELDS = ["id", "full_name", "email", "password_hash", "role", "created_at"]
DOCUMENT_FIELDS = [
    "id",
    "filename",
    "filepath",
    "uploaded_by",
    "uploaded_by_id",
    "created_at",
    "status",
    "num_chunks",
    "num_pages",
]
CHAT_FIELDS = ["id", "owner_id", "owner_email", "title", "created_at"]
CHAT_HISTORY_FIELDS = [
    "id",
    "chat_id",
    "owner_id",
    "owner_email",
    "role",
    "content",
    "citations",
    "confidence",
    "verified_claims",
    "unsupported_claims",
    "agent_trace",
    "created_at",
]
ANALYTICS_FIELDS = [
    "id",
    "event_type",
    "agent",
    "latency_ms",
    "success",
    "meta",
    "created_at",
]
CHUNK_FIELDS = ["id", "document_id", "filename", "page", "chunk_index", "text"]


def _ensure_csv(path: Path, fieldnames: list[str]) -> None:
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=fieldnames)
            writer.writeheader()


def _read_csv(path: Path, fieldnames: list[str]) -> list[dict[str, str]]:
    _ensure_csv(path, fieldnames)
    with path.open("r", newline="", encoding="utf-8") as handle:
        return [row for row in csv.DictReader(handle)]


def _normalize_document_row(doc: dict[str, Any]) -> dict[str, Any]:
    if not doc.get("created_at"):
        if doc.get("uploaded_time"):
            doc["created_at"] = doc["uploaded_time"]
        else:
            doc["created_at"] = _now_iso()
    return doc


def _write_csv(path: Path, rows: list[dict[str, Any]], fieldnames: list[str]) -> None:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        for row in rows:
            writer.writerow({k: row.get(k, "") for k in fieldnames})


def _append_csv(path: Path, row: dict[str, Any], fieldnames: list[str]) -> None:
    _ensure_csv(path, fieldnames)
    with path.open("a", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writerow({k: row.get(k, "") for k in fieldnames})


def ensure_storage() -> None:
    _ensure_csv(USERS_FILE, USER_FIELDS)
    _ensure_csv(DOCUMENTS_FILE, DOCUMENT_FIELDS)
    _ensure_csv(CHATS_FILE, CHAT_FIELDS)
    _ensure_csv(CHAT_HISTORY_FILE, CHAT_HISTORY_FIELDS)
    _ensure_csv(ANALYTICS_FILE, ANALYTICS_FIELDS)
    _ensure_csv(CHUNKS_FILE, CHUNK_FIELDS)


def _now_iso() -> str:
    return datetime.utcnow().isoformat()


def _parse_int(value: str | int | None, default: int = 0) -> int:
    try:
        return int(value or 0)
    except (ValueError, TypeError):
        return default


def _parse_float(value: str | float | None, default: float = 0.0) -> float:
    try:
        return float(value or 0.0)
    except (ValueError, TypeError):
        return default


def _parse_bool(value: str | bool | None, default: bool = True) -> bool:
    if isinstance(value, bool):
        return value
    if value is None:
        return default
    return str(value).lower() in {"1", "true", "yes", "y"}


def _json_dumps(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False) if value is not None else ""


def _json_loads(value: str) -> Any:
    if not value:
        return []
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return []


def get_all_users() -> list[dict[str, Any]]:
    return _read_csv(USERS_FILE, USER_FIELDS)


def get_user_by_email(email: str) -> dict[str, Any] | None:
    for user in get_all_users():
        if user.get("email") == email:
            return user
    return None


def get_user_by_id(user_id: str) -> dict[str, Any] | None:
    for user in get_all_users():
        if user.get("id") == user_id:
            return user
    return None


def create_user(email: str, password_hash: str, full_name: str | None = None, role: str = "user") -> dict[str, Any]:
    user = {
        "id": str(uuid.uuid4()),
        "full_name": full_name or "",
        "email": email,
        "password_hash": password_hash,
        "role": role,
        "created_at": _now_iso(),
    }
    _append_csv(USERS_FILE, user, USER_FIELDS)
    return user


def get_all_documents() -> list[dict[str, Any]]:
    return [_normalize_document_row(row) for row in _read_csv(DOCUMENTS_FILE, DOCUMENT_FIELDS)]


def get_documents_by_owner(owner_id: str) -> list[dict[str, Any]]:
    return [doc for doc in get_all_documents() if doc.get("uploaded_by_id") == owner_id]


def get_document(document_id: str) -> dict[str, Any] | None:
    for doc in get_all_documents():
        if doc.get("id") == document_id:
            return doc
    return None


def create_document(
    filename: str,
    filepath: str,
    uploaded_by: str,
    uploaded_by_id: str,
    status: str = "processing",
    num_chunks: int = 0,
    num_pages: int = 0,
) -> dict[str, Any]:
    document = {
        "id": str(uuid.uuid4()),
        "filename": filename,
        "filepath": filepath,
        "uploaded_by": uploaded_by,
        "uploaded_by_id": uploaded_by_id,
        "created_at": _now_iso(),
        "status": status,
        "num_chunks": str(num_chunks),
        "num_pages": str(num_pages),
    }
    _append_csv(DOCUMENTS_FILE, document, DOCUMENT_FIELDS)
    return document


def update_document(document_id: str, updates: dict[str, Any]) -> dict[str, Any] | None:
    documents = get_all_documents()
    updated = None
    for row in documents:
        if row.get("id") == document_id:
            for key, value in updates.items():
                if key in DOCUMENT_FIELDS:
                    row[key] = str(value)
            updated = row
            break
    if updated is None:
        return None
    _write_csv(DOCUMENTS_FILE, documents, DOCUMENT_FIELDS)
    return updated


def get_all_chats() -> list[dict[str, Any]]:
    return _read_csv(CHATS_FILE, CHAT_FIELDS)


def get_chats_by_owner(owner_id: str) -> list[dict[str, Any]]:
    return sorted(
        [chat for chat in get_all_chats() if chat.get("owner_id") == owner_id],
        key=lambda item: item.get("created_at", ""),
        reverse=True,
    )


def get_chat(chat_id: str, owner_id: str) -> dict[str, Any] | None:
    for chat in get_all_chats():
        if chat.get("id") == chat_id and chat.get("owner_id") == owner_id:
            return chat
    return None


def create_chat(owner_id: str, owner_email: str, title: str) -> dict[str, Any]:
    chat = {
        "id": str(uuid.uuid4()),
        "owner_id": owner_id,
        "owner_email": owner_email,
        "title": title or "New chat",
        "created_at": _now_iso(),
    }
    _append_csv(CHATS_FILE, chat, CHAT_FIELDS)
    return chat


def append_message(
    chat_id: str,
    owner_id: str,
    owner_email: str,
    role: str,
    content: str,
    citations: list[dict[str, Any]] | None = None,
    confidence: float | None = None,
    verified_claims: int = 0,
    unsupported_claims: int = 0,
    agent_trace: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    message = {
        "id": str(uuid.uuid4()),
        "chat_id": chat_id,
        "owner_id": owner_id,
        "owner_email": owner_email,
        "role": role,
        "content": content,
        "citations": _json_dumps(citations or []),
        "confidence": str(confidence or ""),
        "verified_claims": str(verified_claims),
        "unsupported_claims": str(unsupported_claims),
        "agent_trace": _json_dumps(agent_trace or []),
        "created_at": _now_iso(),
    }
    _append_csv(CHAT_HISTORY_FILE, message, CHAT_HISTORY_FIELDS)
    return message


def get_messages(chat_id: str) -> list[dict[str, Any]]:
    messages = [
        msg for msg in _read_csv(CHAT_HISTORY_FILE, CHAT_HISTORY_FIELDS) if msg.get("chat_id") == chat_id
    ]
    return sorted(messages, key=lambda item: item.get("created_at", ""))


def get_all_events() -> list[dict[str, Any]]:
    return _read_csv(ANALYTICS_FILE, ANALYTICS_FIELDS)


def append_event(
    event_type: str,
    agent: str | None = None,
    latency_ms: int | None = None,
    success: bool = True,
    meta: dict[str, Any] | None = None,
) -> dict[str, Any]:
    event = {
        "id": str(uuid.uuid4()),
        "event_type": event_type,
        "agent": agent or "",
        "latency_ms": str(latency_ms or ""),
        "success": str(success),
        "meta": _json_dumps(meta or {}),
        "created_at": _now_iso(),
    }
    _append_csv(ANALYTICS_FILE, event, ANALYTICS_FIELDS)
    return event


def get_all_chunks() -> list[dict[str, Any]]:
    return _read_csv(CHUNKS_FILE, CHUNK_FIELDS)


def append_chunks(chunks: list[Any], document_id: str, filename: str) -> int:
    rows = []
    for chunk in chunks:
        rows.append(
            {
                "id": str(uuid.uuid4()),
                "document_id": document_id,
                "filename": filename,
                "page": str(chunk.page),
                "chunk_index": str(chunk.chunk_index),
                "text": chunk.text,
            }
        )
    if not rows:
        return 0
    with CHUNKS_FILE.open("a", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=CHUNK_FIELDS)
        writer.writerows(rows)
    return len(rows)


def get_chunks_for_document_ids(document_ids: list[str]) -> list[dict[str, Any]]:
    if not document_ids:
        return get_all_chunks()
    return [
        chunk
        for chunk in get_all_chunks()
        if chunk.get("document_id") in document_ids
    ]


def get_all_document_ids() -> list[str]:
    return [doc.get("id") for doc in get_all_documents() if doc.get("id")]
