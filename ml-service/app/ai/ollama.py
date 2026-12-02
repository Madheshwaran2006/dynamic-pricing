"""Minimal client for a local Ollama server."""

import os

import httpx

URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
CHAT_MODEL = os.getenv("OLLAMA_CHAT_MODEL", "baytout3/qwen3.5-uncensored:4b")
EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")
TIMEOUT = httpx.Timeout(300.0, connect=3.0)


class AIOffline(RuntimeError):
    """Ollama is not running or a model is missing."""


def _post(path: str, body: dict) -> dict:
    try:
        response = httpx.post(f"{URL}{path}", json=body, timeout=TIMEOUT)
        response.raise_for_status()
    except httpx.HTTPError as error:
        raise AIOffline(str(error)) from error
    return response.json()


def status() -> dict:
    """Whether the server answers and both models are installed."""
    try:
        response = httpx.get(f"{URL}/api/tags", timeout=3.0)
        response.raise_for_status()
        names = {m["name"] for m in response.json()["models"]}
    except httpx.HTTPError:
        return {"online": False, "reason": "Ollama is not running"}
    missing = [
        m for m in (CHAT_MODEL, EMBED_MODEL) if m not in names and f"{m}:latest" not in names
    ]
    if missing:
        return {"online": False, "reason": f"Missing model(s): {', '.join(missing)}"}
    return {"online": True, "reason": None, "chat_model": CHAT_MODEL}


def embed(texts: list[str]) -> list[list[float]]:
    return _post("/api/embed", {"model": EMBED_MODEL, "input": texts})["embeddings"]


def chat(messages: list[dict], tools: list[dict] | None = None) -> dict:
    body = {
        "model": CHAT_MODEL,
        "messages": messages,
        "stream": False,
        "think": False,
        "options": {"temperature": 0.1, "num_ctx": 8192, "num_predict": 450},
    }
    if tools:
        body["tools"] = tools
    return _post("/api/chat", body)["message"]
