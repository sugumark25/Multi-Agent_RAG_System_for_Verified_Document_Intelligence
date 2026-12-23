import re
from dataclasses import dataclass
from functools import lru_cache

import tiktoken
from pypdf import PdfReader

from app.config.config import get_settings


@dataclass(frozen=True)
class Chunk:
    text: str
    page: int
    chunk_index: int


@lru_cache
def encoder():
    return tiktoken.get_encoding("cl100k_base")


def chunk_text(text: str, max_tokens=300, overlap=50):
    if not 0 <= overlap < max_tokens:
        raise ValueError("Overlap must be smaller than chunk size")
    tokens = encoder().encode(text, disallowed_special=())
    for start in range(0, len(tokens), max_tokens - overlap):
        end = min(start + max_tokens, len(tokens))
        value = encoder().decode(tokens[start:end]).strip()
        if value:
            yield value
        if end == len(tokens):
            break


def chunk_document(path):
    s = get_settings()
    reader = PdfReader(path)
    if reader.is_encrypted:
        raise ValueError("Encrypted PDFs are not supported")
    if len(reader.pages) > s.max_pdf_pages:
        raise ValueError("PDF exceeds page limit")
    chunks = []
    for page_number, page in enumerate(reader.pages, 1):
        content = re.sub(r"\s+", " ", page.extract_text() or "").strip()
        for text in chunk_text(content):
            chunks.append(Chunk(text, page_number, len(chunks)))
            if len(chunks) > s.max_chunks:
                raise ValueError("PDF exceeds chunk limit")
    if not chunks:
        raise ValueError("No extractable text; scanned PDFs require OCR before upload")
    return chunks, len(reader.pages)
