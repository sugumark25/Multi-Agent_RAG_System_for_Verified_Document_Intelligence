import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]
UPLOAD_DIR = BASE_DIR.parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def save_upload_file(object_key: str, data: bytes) -> Path:
    upload_path = UPLOAD_DIR / object_key
    upload_path.parent.mkdir(parents=True, exist_ok=True)
    upload_path.write_bytes(data)
    return upload_path


def load_uploaded_file(object_key: str) -> bytes:
    file_path = UPLOAD_DIR / object_key
    if not file_path.exists():
        raise FileNotFoundError(f"Uploaded file not found: {object_key}")
    return file_path.read_bytes()
