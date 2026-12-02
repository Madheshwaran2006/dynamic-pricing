import numpy as np
import pytest
from fastapi import HTTPException

from app.ai import ollama, rag, routes
from app.ai.assistant import unverified_numbers


def test_chunks_are_about_500_characters() -> None:
    text = "# Title\n\n" + "\n".join(f"- rule number {i} " + "word " * 20 for i in range(30))
    chunks = rag.chunk(text)
    assert len(chunks) > 3
    assert all(len(c) <= 500 for c in chunks)


def test_cosine_ranking() -> None:
    matrix = np.array([[0.0, 1.0], [1.0, 0.1], [-1.0, 0.0]])
    assert rag.top_matches(np.array([1.0, 0.0]), matrix, 2) == [1, 0]


def test_invented_numbers_are_reported() -> None:
    evidence = '{"demand_growth_pct": -44.6, "revenue": 1250000}'
    assert unverified_numbers("1. Demand fell 44.6%. Revenue was ₹12,50,000.", evidence) == []
    assert unverified_numbers("Cut the price by 7%.", evidence) == ["7"]


def test_offline_ollama_gives_503(monkeypatch) -> None:
    monkeypatch.setattr(ollama, "URL", "http://127.0.0.1:9")
    assert ollama.status()["online"] is False
    with pytest.raises(HTTPException) as error:
        routes.add_documents(routes.Documents(documents=[routes.Document(source="a", text="b")]))
    assert error.value.status_code == 503
