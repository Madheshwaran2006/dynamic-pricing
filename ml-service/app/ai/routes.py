"""AI endpoints. Every one fails with 503 when Ollama is unavailable."""

from collections.abc import Callable
from typing import Literal

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from app.ai import assistant, ollama, rag

router = APIRouter(prefix="/ai")


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    history: list[Message] = []


class Document(BaseModel):
    source: str
    text: str


class Documents(BaseModel):
    documents: list[Document] = []


class SummaryRequest(BaseModel):
    report_type: str
    period: str
    facts: dict


def _guard(action: Callable[[], dict]) -> dict:
    try:
        return action()
    except ollama.AIOffline as error:
        raise HTTPException(status_code=503, detail="AI assistant offline") from error


@router.get("/status")
def status() -> dict:
    return ollama.status()


@router.post("/chat")
def chat(request: ChatRequest, authorization: str = Header()) -> dict:
    token = authorization.removeprefix("Bearer ").strip()
    history = [m.model_dump() for m in request.history]
    return _guard(lambda: assistant.chat(request.question, history, token))


@router.post("/explain/{recommendation_id}")
def explain(recommendation_id: int, recommendation: dict) -> dict:
    return _guard(lambda: assistant.explain(recommendation))


@router.post("/report-summary")
def report_summary(request: SummaryRequest) -> dict:
    return _guard(
        lambda: assistant.report_summary(request.report_type, request.period, request.facts)
    )


@router.post("/reindex")
def reindex(request: Documents) -> dict:
    return _guard(lambda: {"chunks": rag.reindex([d.model_dump() for d in request.documents])})


@router.post("/documents")
def add_documents(request: Documents) -> dict:
    return _guard(lambda: {"chunks": rag.add([d.model_dump() for d in request.documents])})
