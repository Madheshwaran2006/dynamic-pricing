"""Daily panel and model features.

All lag and rolling features use only days before the row being predicted.
"""

from datetime import date, timedelta

import numpy as np
import pandas as pd

from app.simulator import festival_strength

HISTORY_FEATURES = [
    "lag_7",
    "lag_14",
    "lag_28",
    "rolling_mean_7",
    "rolling_mean_28",
    "rolling_std_7",
]
FEATURES = [
    "product_id",
    "category",
    "day_of_week",
    "month",
    "is_weekend",
    "is_festival",
    "days_to_next_festival",
    *HISTORY_FEATURES,
    "unit_price",
    "price_ratio",
]
CATEGORICAL = ["product_id", "category"]


def build_panel(products: list[dict], sales: list[dict]) -> pd.DataFrame:
    """One row per product per day. A day with no record counts as zero units sold."""
    frame = pd.DataFrame(sales, columns=["product_id", "date", "units_sold", "unit_price"])
    if frame.empty:
        raise ValueError("no sales data")
    frame["date"] = pd.to_datetime(frame["date"])
    frame = frame.groupby(["product_id", "date"], as_index=False).agg(
        units_sold=("units_sold", "sum"), unit_price=("unit_price", "mean")
    )
    end = frame["date"].max()
    categories = {p["id"]: p["category"] for p in products}
    parts = []
    for product_id, group in frame.groupby("product_id"):
        if product_id not in categories:
            continue
        group = group.set_index("date").reindex(pd.date_range(group["date"].min(), end))
        group["units_sold"] = group["units_sold"].fillna(0.0)
        group["unit_price"] = group["unit_price"].ffill()
        group["product_id"] = product_id
        group["category"] = categories[product_id]
        parts.append(group.rename_axis("date").reset_index())
    return pd.concat(parts, ignore_index=True)


def _days_to_next_festival(day: date) -> int:
    for ahead in range(0, 366):
        if festival_strength(day + timedelta(days=ahead)) > 0:
            return ahead
    return 366


def add_features(
    panel: pd.DataFrame, product_ids: list[int], categories: list[str]
) -> pd.DataFrame:
    """Return a copy of the panel (sorted by product and date) with every column in FEATURES."""
    df = panel.sort_values(["product_id", "date"]).reset_index(drop=True)
    units = df.groupby("product_id")["units_sold"]
    for lag in (7, 14, 28):
        df[f"lag_{lag}"] = units.shift(lag)
    previous = units.shift(1).groupby(df["product_id"])
    for window in (7, 28):
        df[f"rolling_mean_{window}"] = previous.transform(
            lambda s, w=window: s.rolling(w, 1).mean()
        )
    df["rolling_std_7"] = previous.transform(lambda s: s.rolling(7, 2).std())
    average_price = df.groupby("product_id")["unit_price"].transform(
        lambda s: s.rolling(28, 1).mean()
    )
    df["price_ratio"] = df["unit_price"] / average_price

    days = {d: d.date() for d in df["date"].unique()}
    festival = {d: festival_strength(day) > 0 for d, day in days.items()}
    ahead = {d: _days_to_next_festival(day) for d, day in days.items()}
    df["day_of_week"] = df["date"].dt.day_of_week
    df["month"] = df["date"].dt.month
    df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)
    df["is_festival"] = df["date"].map(festival).astype(int)
    df["days_to_next_festival"] = df["date"].map(ahead).astype(int)
    df["product_id"] = pd.Categorical(df["product_id"], categories=product_ids)
    df["category"] = pd.Categorical(df["category"], categories=categories)
    df[HISTORY_FEATURES] = df[HISTORY_FEATURES].astype(np.float64)
    return df


def future_rows(panel: pd.DataFrame, prices: dict[int, float], horizon: int) -> pd.DataFrame:
    """Empty rows for the days after the panel, at the given price per product."""
    dates = pd.date_range(panel["date"].max() + pd.Timedelta(days=1), periods=horizon)
    last = panel.sort_values("date").groupby("product_id").tail(1)
    rows = [
        {
            "product_id": row.product_id,
            "category": row.category,
            "date": day,
            "units_sold": np.nan,
            "unit_price": prices.get(row.product_id, row.unit_price),
        }
        for row in last.itertuples()
        for day in dates
    ]
    return pd.DataFrame(rows)
