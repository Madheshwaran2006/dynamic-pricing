"""One global LightGBM model per quantile, trained on all products together."""

import lightgbm as lgb
import numpy as np
import pandas as pd

from app.features import CATEGORICAL, FEATURES, add_features

QUANTILES = {"p10": 0.1, "p50": 0.5, "p90": 0.9}
PARAMS = {
    "objective": "quantile",
    "n_estimators": 300,
    "learning_rate": 0.03,
    "num_leaves": 31,
    "min_child_samples": 30,
    "subsample": 0.9,
    "subsample_freq": 1,
    "colsample_bytree": 0.9,
    "random_state": 42,
    "deterministic": True,
    "force_row_wise": True,
    "verbose": -1,
}


def train(panel: pd.DataFrame, product_ids: list[int], categories: list[str]) -> dict:
    data = add_features(panel, product_ids, categories)
    models = {}
    for name, alpha in QUANTILES.items():
        model = lgb.LGBMRegressor(alpha=alpha, **PARAMS)
        model.fit(data[FEATURES], data["units_sold"], categorical_feature=CATEGORICAL)
        models[name] = model
    return {"models": models, "product_ids": product_ids, "categories": categories}


def predict(bundle: dict, history: pd.DataFrame, future: pd.DataFrame) -> pd.DataFrame:
    """Recursive forecast: each day's p50 becomes history for the following days."""
    working = pd.concat([history, future.assign(units_sold=np.nan)], ignore_index=True)
    # Only the last weeks are needed to compute lags and rolling windows.
    working = working[working["date"] > history["date"].max() - pd.Timedelta(days=60)]
    results = []
    for day in sorted(future["date"].unique()):
        data = add_features(
            working[working["date"] <= day], bundle["product_ids"], bundle["categories"]
        )
        today = data[data["date"] == day]
        raw = np.column_stack(
            [bundle["models"][name].predict(today[FEATURES]) for name in QUANTILES]
        )
        values = np.sort(np.clip(raw, 0, None), axis=1)  # keep p10 <= p50 <= p90
        frame = pd.DataFrame(values, columns=list(QUANTILES))
        frame["product_id"] = today["product_id"].astype(int).to_numpy()
        frame["date"] = day
        results.append(frame)
        medians = dict(zip(frame["product_id"], frame["p50"], strict=False))
        mask = working["date"] == day
        working.loc[mask, "units_sold"] = working.loc[mask, "product_id"].map(medians)
    return pd.concat(results, ignore_index=True)


def feature_importance(bundle: dict) -> list[dict]:
    """Share of total gain in the p50 model, largest first."""
    booster = bundle["models"]["p50"].booster_
    gain = booster.feature_importance(importance_type="gain")
    total = gain.sum() or 1.0
    pairs = sorted(zip(booster.feature_name(), gain / total, strict=False), key=lambda p: -p[1])
    return [{"feature": name, "importance": round(float(v) * 100, 2)} for name, v in pairs]
