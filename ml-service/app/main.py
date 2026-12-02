"""FastAPI entry point for the stateless ML service."""

import logging

from fastapi import FastAPI
from pydantic import BaseModel

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)

app = FastAPI(title="Pricing ML Service", version="0.1.0")


class Health(BaseModel):
    status: str
    model_version: str | None = None
    last_trained_at: str | None = None


@app.get("/health", response_model=Health)
def health() -> Health:
    """Report liveness. Model fields stay empty until a model has been trained."""
    return Health(status="ok")
