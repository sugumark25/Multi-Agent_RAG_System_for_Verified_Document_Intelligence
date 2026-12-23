from pathlib import Path

from app.config.config import get_settings


def resolve_storage(key: str) -> Path:
    root = get_settings().upload_dir.resolve()
    path = (root / key).resolve()
    if root not in path.parents:
        raise ValueError("Invalid file path")
    return path


def save_upload_file(key: str, data: bytes) -> Path:
    path = resolve_storage(key)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as file:
        file.write(data)
    return path


def delete_upload_file(key: str):
    resolve_storage(key).unlink(missing_ok=True)
