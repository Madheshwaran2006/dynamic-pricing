"""Chunking, embedding storage and cosine retrieval.

The vector store is the ML service's own SQLite file; the backend database is never touched.
"""

import os
import sqlite3
from contextlib import closing
from pathlib import Path

import numpy as np

from app.ai import ollama

# parents[2] is the ml-service folder; its parent is the repository.
ROOT = Path(__file__).resolve().parents[2].parent
KNOWLEDGE_DIR = Path(os.getenv("KNOWLEDGE_DIR") or ROOT / "docs" / "knowledge")
DB_PATH = Path(os.getenv("ARTIFACTS_DIR") or ROOT / "ml-service" / "artifacts") / "ai.db"
CHUNK_CHARS = 500


def chunk(text: str, size: int = CHUNK_CHARS) -> list[str]:
    """Group paragraphs and lines into pieces of about `size` characters."""
    chunks, current = [], ""
    for line in (part.strip() for part in text.splitlines()):
        if not line:
            continue
        while len(line) > size:
            cut = line.rfind(" ", 0, size)
            cut = cut if cut > 0 else size
            chunks.append(line[:cut])
            line = line[cut:].strip()
        if current and (len(current) + len(line) + 1 > size or line.startswith("## ")):
            chunks.append(current)
            current = ""
        current = f"{current}\n{line}".strip()
    if current:
        chunks.append(current)
    return chunks


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH)
    db.execute(
        "CREATE TABLE IF NOT EXISTS ai_chunks "
        "(id INTEGER PRIMARY KEY, source TEXT, text TEXT, embedding BLOB)"
    )
    return db


def _embedded(documents: list[dict]) -> list[tuple]:
    rows = [(d["source"], piece) for d in documents for piece in chunk(d["text"])]
    if not rows:
        return []
    vectors = ollama.embed([f"search_document: {text}" for _, text in rows])
    return [
        (source, text, np.asarray(vector, dtype=np.float32).tobytes())
        for (source, text), vector in zip(rows, vectors, strict=False)
    ]


def add(documents: list[dict]) -> int:
    """Add or replace documents by source name."""
    rows = _embedded(documents)
    with closing(_connect()) as db, db:
        db.executemany(
            "DELETE FROM ai_chunks WHERE source = ?", [(d["source"],) for d in documents]
        )
        db.executemany("INSERT INTO ai_chunks (source, text, embedding) VALUES (?, ?, ?)", rows)
    return len(rows)


def reindex(extra: list[dict]) -> int:
    """Rebuild from the knowledge folder plus `extra` documents (past decisions)."""
    files = [
        {"source": f.name, "text": f.read_text(encoding="utf-8")}
        for f in sorted(KNOWLEDGE_DIR.glob("*.md"))
    ]
    rows = _embedded(files + extra)  # embed first so a failure keeps the old index
    with closing(_connect()) as db, db:
        db.execute("DELETE FROM ai_chunks")
        db.executemany("INSERT INTO ai_chunks (source, text, embedding) VALUES (?, ?, ?)", rows)
    return len(rows)


def count() -> int:
    with closing(_connect()) as db:
        return db.execute("SELECT COUNT(*) FROM ai_chunks").fetchone()[0]


def top_matches(query: np.ndarray, matrix: np.ndarray, k: int) -> list[int]:
    """Indexes of the k rows with the highest cosine similarity."""
    norms = np.linalg.norm(matrix, axis=1) * np.linalg.norm(query)
    scores = matrix @ query / np.where(norms == 0, 1, norms)
    return [int(i) for i in np.argsort(-scores)[:k]]


def retrieve(question: str, k: int = 4) -> list[dict]:
    if count() == 0:
        reindex([])
    with closing(_connect()) as db:
        rows = db.execute("SELECT source, text, embedding FROM ai_chunks").fetchall()
    if not rows:
        return []
    query = np.asarray(ollama.embed([f"search_query: {question}"])[0], dtype=np.float32)
    matrix = np.vstack([np.frombuffer(r[2], dtype=np.float32) for r in rows])
    return [{"source": rows[i][0], "text": rows[i][1]} for i in top_matches(query, matrix, k)]
