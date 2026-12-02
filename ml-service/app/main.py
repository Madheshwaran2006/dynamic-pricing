"""FastAPI entry point for the stateless ML service."""

import logging

from fastapi import FastAPI
from pydantic import BaseModel

from app import forecast
from app.ai.routes import router as ai_router
from app.pricing import recommend
from app.routes_forecast import router as forecast_router
from app.schemas import PriceRequest, SimulateRequest, SimulateResponse
from app.simulator import simulate

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)

app = FastAPI(title="Pricing ML Service", version="0.1.0")


app.include_router(forecast_router)
app.include_router(ai_router)


class Health(BaseModel):
    status: str
    model_version: str | None = None
    last_trained_at: str | None = None


@app.get("/health", response_model=Health)
def health() -> Health:
    """Report liveness and the newest trained model."""
    bundle = forecast.load_latest()
    if bundle is None:
        return Health(status="ok")
    info = bundle["evaluation"]
    return Health(
        status="ok", model_version=info["model_version"], last_trained_at=info["trained_at"]
    )


@app.post("/simulate", response_model=SimulateResponse)
def simulate_sales(request: SimulateRequest) -> dict:
    """Generate synthetic daily sales for the given products."""
    products = [p.model_dump() for p in request.products]
    sales, truth = simulate(products, request.start_date, request.end_date, request.seed)
    logger.info("Simulated %d rows for %d products", len(sales), len(products))
    return {"sales": sales, "products": truth}


@app.post("/price")
def price(request: PriceRequest) -> dict:
    """Recommended price per product within the guardrails."""
    return {"results": [recommend(p.model_dump()) for p in request.products]}
