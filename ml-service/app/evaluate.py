"""Time-based evaluation. The series is never shuffled."""

import numpy as np
import pandas as pd

from app.models import baseline, lgbm_model

HOLDOUT_DAYS = 30


def wape(actual: np.ndarray, predicted: np.ndarray) -> float:
    total = np.abs(actual).sum()
    return float(np.abs(actual - predicted).sum() / total * 100) if total else 0.0


def backtest(panel: pd.DataFrame, product_ids: list, categories: list, cutoff) -> pd.DataFrame:
    """Train up to `cutoff`, forecast the next HOLDOUT_DAYS, return them next to actuals."""
    history = panel[panel["date"] <= cutoff]
    future = panel[
        (panel["date"] > cutoff) & (panel["date"] <= cutoff + pd.Timedelta(days=HOLDOUT_DAYS))
    ]
    future = future[future["product_id"].isin(history["product_id"].unique())]
    bundle = lgbm_model.train(history, product_ids, categories)
    predicted = lgbm_model.predict(bundle, history, future)
    actual = future[["product_id", "date", "units_sold"]].copy()
    actual["baseline"] = baseline.forecast(history, future)
    return actual.merge(predicted, on=["product_id", "date"])


def metrics(rows: pd.DataFrame) -> dict:
    actual = rows["units_sold"].to_numpy(float)
    model, base = wape(actual, rows["p50"].to_numpy()), wape(actual, rows["baseline"].to_numpy())
    error = actual - rows["p50"].to_numpy()
    inside = (actual >= rows["p10"]) & (actual <= rows["p90"])
    return {
        "wape_model": round(model, 2),
        "wape_baseline": round(base, 2),
        "mae": round(float(np.abs(error).mean()), 2),
        "rmse": round(float(np.sqrt((error**2).mean())), 2),
        "coverage": round(float(inside.mean() * 100), 1),
        "improvement_pct": round((base - model) / base * 100, 2) if base else 0.0,
    }


def evaluate(panel: pd.DataFrame, product_ids: list, categories: list) -> dict:
    """Pick the model per product on a validation window, then score the final 30 days.

    Choosing the fallback on the days that are reported would overstate accuracy.
    """
    end = panel["date"].max()
    test_cutoff = end - pd.Timedelta(days=HOLDOUT_DAYS)
    validation = backtest(
        panel[panel["date"] <= test_cutoff],
        product_ids,
        categories,
        test_cutoff - pd.Timedelta(days=HOLDOUT_DAYS),
    )
    test = backtest(panel, product_ids, categories, test_cutoff)

    chosen = {}
    for product_id, rows in validation.groupby("product_id"):
        scores = metrics(rows)
        worse = scores["wape_model"] > scores["wape_baseline"]
        chosen[int(product_id)] = "baseline" if worse else "lightgbm"

    per_product = []
    for product_id, rows in test.groupby("product_id"):
        used = chosen.get(int(product_id), "baseline")
        column = "p50" if used == "lightgbm" else "baseline"
        per_product.append(
            {
                "product_id": int(product_id),
                **metrics(rows),
                "model_used": used,
                "wape_used": round(
                    wape(rows["units_sold"].to_numpy(float), rows[column].to_numpy()), 2
                ),
            }
        )
    used_prediction = np.where(
        test["product_id"].map(chosen).fillna("baseline") == "lightgbm",
        test["p50"],
        test["baseline"],
    )
    overall = metrics(test)
    overall["wape_used"] = round(wape(test["units_sold"].to_numpy(float), used_prediction), 2)
    return {
        "overall": overall,
        "products": per_product,
        "holdout_start": (test_cutoff + pd.Timedelta(days=1)).date().isoformat(),
        "holdout_end": end.date().isoformat(),
    }
