"""Demand trends and declining-demand detection (Req 3, 9). Pure functions."""

import numpy as np
import pandas as pd

from app.pricing import estimate_elasticity
from app.simulator import festival_strength

RISING_PCT, DECLINING_PCT, SERIOUS_PCT = 10.0, -10.0, -25.0


def totals(series: pd.Series, rule: str) -> list[dict]:
    grouped = series.resample(rule).sum()
    return [{"date": d.date().isoformat(), "units": float(v)} for d, v in grouped.items()]


def trend(demand: pd.Series) -> dict:
    """Classify a daily demand series (date index).

    growth compares the last 28 days with the 28 before. Declining needs both a fall of
    10% or more and a downward line through the last 8 weekly totals.
    """
    last, previous = demand.iloc[-28:].sum(), demand.iloc[-56:-28].sum()
    if len(demand) < 56 or previous == 0:
        return {"growth_pct": None, "trend_label": "Stable", "severity": None, "action": None}
    growth = float((last - previous) / previous * 100)
    weekly = demand.iloc[-56:].to_numpy().reshape(8, 7).sum(axis=1)
    slope = float(np.polyfit(np.arange(8), weekly, 1)[0])
    label, severity, action = "Stable", None, None
    if growth >= RISING_PCT:
        label = "Rising"
    elif growth <= DECLINING_PCT and slope < 0:
        label = "Declining"
        if growth < SERIOUS_PCT:
            severity = "serious"
            action = "Plan a markdown or bundle offer and pause reordering."
        else:
            severity = "mild"
            action = "Try a small discount or promotion and watch weekly sales."
    return {
        "growth_pct": round(growth, 1),
        "trend_label": label,
        "severity": severity,
        "action": action,
    }


def analyze_product(history: pd.DataFrame, category: str) -> dict:
    """`history` is one product's daily panel, sorted by date."""
    fit = estimate_elasticity(history, category)
    series = history.set_index("date")["units_sold"]
    # Judge the trend at a constant price and without festival spikes, so that a recent
    # price change or last month's Diwali does not look like a change in demand.
    price = history["unit_price"].to_numpy(float)
    festival = np.array([festival_strength(d.date()) for d in history["date"]])
    effect = (price / price.mean()) ** fit["elasticity"] * np.exp(fit["festival_effect"] * festival)
    adjusted = pd.Series(series.to_numpy() / effect, index=series.index)
    raw = trend(series)["growth_pct"]
    return {
        "elasticity": fit["elasticity"],
        "elasticity_source": fit["source"],
        "raw_growth_pct": raw,
        **trend(adjusted),
        "daily": [
            {
                "date": d.date().isoformat(),
                "units": float(u),
                "ma7": round(float(a), 2),
                "ma28": round(float(b), 2),
            }
            for d, u, a, b in zip(
                series.index,
                series,
                series.rolling(7, 1).mean(),
                series.rolling(28, 1).mean(),
                strict=False,
            )
        ],
        "weekly": totals(series, "W"),
        "monthly": totals(series, "MS"),
    }
