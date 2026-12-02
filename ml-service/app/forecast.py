"""Train, persist and forecast."""

import logging
import os
from datetime import datetime
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from app.evaluate import HOLDOUT_DAYS, evaluate
from app.features import build_panel, future_rows
from app.models import baseline, lgbm_model

logger = logging.getLogger(__name__)
ARTIFACTS = Path(os.getenv("ARTIFACTS_DIR") or Path(__file__).resolve().parents[1] / "artifacts")
MIN_DAYS = 3 * HOLDOUT_DAYS


def train(products: list[dict], sales: list[dict]) -> dict:
    """Evaluate on a time-based holdout, retrain on everything and save the bundle."""
    panel = build_panel(products, sales)
    if panel["date"].nunique() < MIN_DAYS:
        raise ValueError(f"need at least {MIN_DAYS} days of sales history")
    product_ids = sorted(int(i) for i in panel["product_id"].unique())
    categories = sorted(panel["category"].unique())
    evaluation = evaluate(panel, product_ids, categories)

    bundle = lgbm_model.train(panel, product_ids, categories)
    now = datetime.now()
    version = now.strftime("%Y%m%d_%H%M%S_%f")
    evaluation.update(
        model_version=version,
        trained_at=now.isoformat(timespec="seconds"),
        feature_importance=lgbm_model.feature_importance(bundle),
    )
    bundle["evaluation"] = evaluation
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, ARTIFACTS / f"model_{version}.joblib")
    logger.info("Saved model %s, WAPE %.2f", version, evaluation["overall"]["wape_model"])
    return evaluation


def load_latest() -> dict | None:
    """Newest saved bundle. Only files written by this service are ever loaded."""
    files = sorted(ARTIFACTS.glob("model_*.joblib"))
    return joblib.load(files[-1]) if files else None


def predict(products: list[dict], sales: list[dict], horizon: int = 30) -> list[dict]:
    bundle = load_latest()
    if bundle is None:
        raise LookupError("no trained model yet")
    panel = build_panel(products, sales)
    prices = {p["id"]: p["current_price"] for p in products}
    future = future_rows(panel, prices, horizon)
    future["baseline"] = baseline.forecast(panel, future)
    quantiles = lgbm_model.predict(bundle, panel, future.drop(columns="baseline"))
    merged = future[["product_id", "date", "baseline"]].merge(quantiles, on=["product_id", "date"])
    chosen = {p["product_id"]: p["model_used"] for p in bundle["evaluation"]["products"]}

    results = []
    for product_id, rows in merged.groupby("product_id"):
        used = chosen.get(int(product_id), "lightgbm")
        point, lower, upper = rows["p50"], rows["p10"], rows["p90"]
        if used == "baseline":  # keep LightGBM's spread around the baseline
            point = rows["baseline"]
            lower = np.clip(point - (rows["p50"] - rows["p10"]), 0, None)
            upper = point + (rows["p90"] - rows["p50"])
        days = pd.DataFrame(
            {
                "date": rows["date"].dt.strftime("%Y-%m-%d"),
                "p10": lower.round(2),
                "p50": point.round(2),
                "p90": upper.round(2),
                "baseline": rows["baseline"].round(2),
            }
        )
        results.append(
            {"product_id": int(product_id), "model_used": used, "days": days.to_dict("records")}
        )
    return results
