"""Synthetic daily sales (Req 2). Pure functions, reproducible for a given seed.

units = Poisson(base_demand * trend * weekday * month * festival * (price / base) ** elasticity)
"""

from datetime import date, timedelta

import numpy as np

BASE_DEMAND = {"Grocery": 30.0, "Fashion": 10.0, "Home & Kitchen": 6.0, "Electronics": 5.0}
ELASTICITY = {"Grocery": -0.5, "Home & Kitchen": -1.0, "Fashion": -1.5, "Electronics": -1.8}
FESTIVAL_PEAK = {"Electronics": 2.5, "Fashion": 2.2, "Home & Kitchen": 1.8, "Grocery": 1.5}
DEFAULT_BASE_DEMAND, DEFAULT_ELASTICITY, DEFAULT_PEAK = 8.0, -1.2, 1.6

MONTH_FACTORS = {  # January .. December
    "Electronics": [1.0, 0.95, 0.95, 0.95, 0.95, 0.95, 1.0, 1.05, 1.0, 1.1, 1.1, 1.05],
    "Fashion": [1.0, 0.95, 1.0, 1.05, 1.0, 0.9, 0.9, 0.95, 1.0, 1.1, 1.15, 1.1],
    "Home & Kitchen": [1.0, 1.0, 1.0, 0.95, 0.95, 0.95, 0.95, 1.0, 1.05, 1.1, 1.1, 1.0],
    "Grocery": [1.0, 1.0, 1.0, 1.0, 0.98, 0.98, 1.0, 1.02, 1.02, 1.05, 1.05, 1.03],
}

DIWALI = ["2023-11-12", "2024-10-31", "2025-10-20", "2026-11-08", "2027-10-29", "2028-10-17"]
HOLI = ["2023-03-08", "2024-03-25", "2025-03-14", "2026-03-04", "2027-03-22", "2028-03-11"]

RECENT_DECLINE_DAYS = 90
RECENT_DECLINE_FLOOR = 0.4


def festival_strength(day: date) -> float:
    """0 on ordinary days, up to 1 during the strongest sale events."""
    strength = 0.0
    for dates, before, after, value in ((DIWALI, 10, 1, 1.0), (HOLI, 4, 0, 0.4)):
        for text in dates:
            if -before <= (day - date.fromisoformat(text)).days <= after:
                strength = max(strength, value)
    if day.month == 10 and 3 <= day.day <= 10:  # Big Billion Days
        strength = max(strength, 0.9)
    if (day.month == 12 and day.day >= 22) or (day.month == 1 and day.day <= 2):
        strength = max(strength, 0.6)
    if day.month == 8 and 10 <= day.day <= 16:  # Independence Day sale
        strength = max(strength, 0.5)
    return strength


def festival_factor(day: date, category: str) -> float:
    """Multiplier between 1.0 and the category peak (1.5 to 2.5)."""
    return 1.0 + (FESTIVAL_PEAK.get(category, DEFAULT_PEAK) - 1.0) * festival_strength(day)


def simulate(
    products: list[dict], start: date, end: date, seed: int = 42
) -> tuple[list[dict], list[dict]]:
    """Return (sales rows, per-product truth) for every product and day in [start, end]."""
    days = [start + timedelta(days=i) for i in range((end - start).days + 1)]
    picker = np.random.default_rng(seed)
    count = min(len(products), max(1, min(3, round(len(products) / 4))))
    declining = set(picker.choice([p["id"] for p in products], size=count, replace=False).tolist())

    rows: list[dict] = []
    truth: list[dict] = []
    for product in products:
        rng = np.random.default_rng([seed, product["id"]])
        category, base_price = product["category"], product["base_price"]
        base_demand = BASE_DEMAND.get(category, DEFAULT_BASE_DEMAND) * rng.uniform(0.8, 1.2)
        elasticity = round(
            float(ELASTICITY.get(category, DEFAULT_ELASTICITY) + rng.uniform(-0.15, 0.15)), 2
        )
        is_declining = product["id"] in declining
        yearly = float(rng.uniform(-0.3, 0.0 if is_declining else 0.3))
        months = MONTH_FACTORS.get(category, [1.0] * 12)

        price = base_price
        for index, day in enumerate(days):
            if index % 7 == 0:
                price = max(1.0, float(round(base_price * (1 + rng.uniform(-0.15, 0.15)))))
            trend = max(0.1, 1 + yearly * index / 365)
            if is_declining:
                into = index - (len(days) - RECENT_DECLINE_DAYS)
                if into > 0:
                    trend *= 1 - (1 - RECENT_DECLINE_FLOOR) * into / RECENT_DECLINE_DAYS
            expected = (
                base_demand
                * trend
                * (1.2 if day.weekday() >= 5 else 1.0)
                * months[day.month - 1]
                * festival_factor(day, category)
                * (price / base_price) ** elasticity
            )
            rows.append(
                {
                    "product_id": product["id"],
                    "date": day.isoformat(),
                    "units_sold": int(rng.poisson(expected)),
                    "unit_price": price,
                }
            )
        truth.append(
            {"product_id": product["id"], "true_elasticity": elasticity, "declining": is_declining}
        )
    return rows, truth
