"""Forecast and analysis endpoints."""

from fastapi import APIRouter, HTTPException

from app import forecast
from app.analysis import analyze_product
from app.features import build_panel
from app.schemas import HistoryRequest, PredictRequest

router = APIRouter()


def _data(request: HistoryRequest) -> tuple[list[dict], list[dict]]:
    return [p.model_dump() for p in request.products], [s.model_dump() for s in request.sales]


@router.post("/forecast/train")
def train(request: HistoryRequest) -> dict:
    """Evaluate on a time-based holdout, then retrain on all data and save the model."""
    try:
        return forecast.train(*_data(request))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.post("/forecast/predict")
def predict(request: PredictRequest) -> dict:
    """Next `horizon` days per product, at each product's current price."""
    try:
        return {"forecasts": forecast.predict(*_data(request), request.horizon)}
    except LookupError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/forecast/evaluation")
def evaluation() -> dict:
    bundle = forecast.load_latest()
    if bundle is None:
        raise HTTPException(status_code=404, detail="no trained model yet")
    return bundle["evaluation"]


@router.post("/analyze")
def analyze(request: HistoryRequest) -> dict:
    """Trends, declining detection and elasticity for every product with sales."""
    products, sales = _data(request)
    panel = build_panel(products, sales)
    categories = {p["id"]: p["category"] for p in products}
    return {
        "products": [
            {"product_id": int(i), **analyze_product(history, categories[i])}
            for i, history in panel.groupby("product_id")
        ]
    }
