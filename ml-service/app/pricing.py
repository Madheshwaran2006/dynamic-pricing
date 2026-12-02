"""Price elasticity (customer purchasing patterns) and the pricing engine."""

import numpy as np
import pandas as pd
from sklearn.linear_model import PoissonRegressor

from app.simulator import festival_strength

CATEGORY_DEFAULTS = {"Grocery": -0.5, "Home & Kitchen": -1.0, "Fashion": -1.5, "Electronics": -1.8}
DEFAULT_ELASTICITY = -1.2
BOUNDS = (-3.0, -0.2)
MIN_PRICE_VARIATION = 0.02


def estimate_elasticity(history: pd.DataFrame, category: str) -> dict:
    """Poisson regression of units on log(price) for one product.

    Controls: weekday, calendar month of each year (season and trend) and festival strength.
    A Poisson model suits daily counts, including zero-sales days.
    Returns the clamped elasticity and the festival coefficient.
    """
    default = {
        "elasticity": CATEGORY_DEFAULTS.get(category, DEFAULT_ELASTICITY),
        "festival_effect": 0.0,
        "source": "category_default",
    }
    price = history["unit_price"].to_numpy(float)
    units = history["units_sold"].to_numpy(float)
    if len(history) < 60 or units.sum() == 0 or price.std() / price.mean() < MIN_PRICE_VARIATION:
        return default
    design = pd.get_dummies(
        pd.DataFrame(
            {
                "weekday": history["date"].dt.day_of_week.astype(str),
                "period": history["date"].dt.strftime("%Y-%m"),
            }
        ),
        drop_first=True,
        dtype=float,
    )
    design.insert(0, "log_price", np.log(price) - np.log(price).mean())
    design.insert(1, "festival", [festival_strength(d.date()) for d in history["date"]])
    mean = units.mean()
    model = PoissonRegressor(alpha=0.0, max_iter=1000, tol=1e-8)
    model.fit(design.to_numpy(), units / mean)
    return {
        "elasticity": round(float(np.clip(model.coef_[0], *BOUNDS)), 2),
        "festival_effect": float(max(model.coef_[1], 0.0)),
        "source": "estimated",
    }


# --- Pricing engine (Req 5, 6) -------------------------------------------------------------

MAX_CHANGE = 0.15
LOW_DAYS, OVERSTOCK_DAYS = 14, 60


def end_in_nine(price: float) -> int:
    """Nearest whole price ending in 9."""
    return int(round((price - 9) / 10)) * 10 + 9


def margin_floor(cost: float, min_margin_pct: float) -> float:
    return cost * (1 + min_margin_pct / 100)


def candidate_prices(current: float, cost: float, min_margin_pct: float) -> list[int]:
    """Round first, then apply the guardrails, so rounding can never break them."""
    floor = margin_floor(cost, min_margin_pct)
    rounded = {end_in_nine(current * (1 + step / 100)) for step in range(-15, 16)}
    return sorted(
        p
        for p in rounded
        if p > 0 and p >= floor - 1e-9 and abs(p - current) <= current * MAX_CHANGE + 1e-9
    )


def stock_status(stock: int, avg_daily: float) -> tuple[str, float | None]:
    days = stock / avg_daily if avg_daily > 0 else None
    if stock == 0:
        return "Out of stock", days
    if days is None or days > OVERSTOCK_DAYS:
        return "Overstock", days
    return ("Low" if days < LOW_DAYS else "Healthy"), days


def _sensitivity(elasticity: float) -> str:
    size = abs(elasticity)
    if size < 1:
        return "not very price-sensitive"
    return "moderately price-sensitive" if size < 1.5 else "highly price-sensitive"


def _money(value: float) -> str:
    """Whole rupees with Indian digit grouping."""
    sign, digits = ("-" if value < 0 else ""), str(int(round(abs(value))))
    head, tail = digits[:-3], digits[-3:]
    while head:
        head, tail = head[:-2], f"{head[-2:]},{tail}"
    return f"{sign}₹{tail}"


def _reason(item: dict, status: str, days: float | None, change: float, gain: float) -> str:
    parts = []
    growth = item.get("growth_pct")
    if growth is not None and abs(growth) >= 10:
        parts.append(f"demand {'up' if growth > 0 else 'down'} {abs(growth):.0f}%")
    if status == "Overstock":
        parts.append("stock exceeds 60 days of sales")
    elif days is not None:
        parts.append(f"{days:.0f} day{'' if round(days) == 1 else 's'} of stock left")
    lead = " and ".join(parts) or "Steady demand"
    direction = "increase" if change > 0 else "cut"
    effect = f"{'raises' if gain >= 0 else 'lowers'} expected 30-day profit by {_money(abs(gain))}"
    goal = " to clear stock (revenue is the goal)" if status == "Overstock" else ""
    return (
        f"{lead[0].upper()}{lead[1:]}; buyers are {_sensitivity(item['elasticity'])} "
        f"(elasticity {item['elasticity']:.2f}). A {abs(change):.1f}% {direction}{goal} {effect}."
    )


def recommend(item: dict) -> dict:
    """Best price for one product, or the reason why none is recommended.

    item: id, cost_price, current_price, min_margin_pct, stock_qty, demand_30, elasticity,
    growth_pct, trend_label.
    """
    current, cost, stock = item["current_price"], item["cost_price"], item["stock_qty"]
    demand, elasticity = item["demand_30"], item["elasticity"]
    status, days = stock_status(stock, demand / 30)

    def skip(why: str) -> dict:
        return {"id": item["id"], "recommended_price": None, "stock_status": status, "reason": why}

    if status == "Out of stock":
        return skip("Out of stock. Restock before changing the price.")
    if demand <= 0:
        return skip("No demand is forecast, so price options cannot be compared.")
    candidates = candidate_prices(current, cost, item["min_margin_pct"])
    if not candidates:
        return skip(
            "No price ending in 9 meets both the minimum margin and the 15% change limit. "
            "Review manually."
        )

    def outcome(price: float) -> tuple[float, float, float]:
        units = demand * (price / current) ** elasticity
        sellable = units if status == "Overstock" else min(units, stock)
        return sellable, (price - cost) * sellable, price * sellable

    options = candidates
    if status == "Overstock":
        options = [p for p in candidates if p <= current] or candidates
    declining = item.get("trend_label") == "Declining"
    if declining:
        # Never raise a falling product. Only the margin floor can force a higher price.
        options = [p for p in candidates if p <= current] or candidates[:1]
    index = 2 if status == "Overstock" else 1  # revenue when clearing stock, otherwise profit
    best = max(options, key=lambda p: (round(outcome(p)[index], 2), -abs(p - current)))

    # Keep the current price when it is allowed and no candidate does better.
    current_allowed = current >= margin_floor(cost, item["min_margin_pct"])
    if current_allowed and (best == current or outcome(best)[index] <= outcome(current)[index]):
        if declining:
            return skip(
                "Demand is declining, so the price is not raised, and a cut would not "
                "improve the result. Consider a promotion."
            )
        return skip("The current price is already the best option.")

    units_now, profit_now, _ = outcome(current)
    units_new, profit_new, _ = outcome(best)
    change = (best - current) / current * 100
    return {
        "id": item["id"],
        "stock_status": status,
        "original_price": current,
        "recommended_price": best,
        "change_pct": round(change, 2),
        "expected_units_original": round(units_now, 1),
        "expected_units_recommended": round(units_new, 1),
        "expected_profit_original": round(profit_now, 2),
        "expected_profit_recommended": round(profit_new, 2),
        "elasticity": elasticity,
        "reason": _reason(item, status, days, change, profit_new - profit_now),
    }
