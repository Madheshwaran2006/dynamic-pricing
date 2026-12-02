"""FastAPI entry point for the stateless ML service."""

import logging

from fastapi import FastAPI
from pydantic import BaseModel

from app.schemas import SimulateRequest, SimulateResponse
from app.simulator import simulate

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


@app.post("/simulate", response_model=SimulateResponse)
def simulate_sales(request: SimulateRequest) -> dict:
    """Generate synthetic daily sales for the given products."""
    products = [p.model_dump() for p in request.products]
    sales, truth = simulate(products, request.start_date, request.end_date, request.seed)
    logger.info("Simulated %d rows for %d products", len(sales), len(products))
    return {"sales": sales, "products": truth}
