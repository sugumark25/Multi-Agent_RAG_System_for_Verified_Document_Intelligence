"""PDF/text chunking with page tracking for citation support."""
from dataclasses import dataclass
from typing import List

import tiktoken
from pypdf import PdfReader

encoder = tiktoken.get_encoding("cl100k_base")


@dataclass
class Chunk:
    text: str
    page: int
    chunk_index: int


def extract_pages(file_path: str) -> List[str]:
    """Returns list of page texts (1-indexed pages)."""
    reader = PdfReader(file_path)
    return [page.extract_text() or "" for page in reader.pages]


def chunk_text(text: str, max_tokens: int = 300, overlap_tokens: int = 50) -> List[str]:
    """Token-aware sliding-window chunking."""
    tokens = encoder.encode(text)
    if not tokens:
        return []
    chunks = []
    start = 0
    while start < len(tokens):
        end = min(start + max_tokens, len(tokens))
        chunks.append(encoder.decode(tokens[start:end]))
        if end == len(tokens):
            break
        start = end - overlap_tokens
    return chunks


def chunk_document(file_path: str, max_tokens: int = 300, overlap_tokens: int = 50) -> List[Chunk]:
    pages = extract_pages(file_path)
    all_chunks: List[Chunk] = []
    idx = 0
    for page_num, page_text in enumerate(pages, start=1):
        for c in chunk_text(page_text, max_tokens, overlap_tokens):
            if c.strip():
                all_chunks.append(Chunk(text=c, page=page_num, chunk_index=idx))
                idx += 1
    return all_chunks