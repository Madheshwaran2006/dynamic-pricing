import numpy as np

from app.pricing import candidate_prices, end_in_nine, recommend

BASE = {
    "id": 1,
    "cost_price": 1200.0,
    "current_price": 1999.0,
    "min_margin_pct": 15.0,
    "stock_qty": 200,
    "demand_30": 150.0,
    "elasticity": -1.5,
    "growth_pct": 0.0,
}


def test_guardrails_never_violated() -> None:
    rng = np.random.default_rng(0)
    recommended = 0
    for _ in range(3000):
        current = float(rng.integers(20, 20000))
        item = {
            **BASE,
            "current_price": current,
            "cost_price": current * float(rng.uniform(0.3, 1.2)),
            "min_margin_pct": float(rng.uniform(0, 40)),
            "stock_qty": int(rng.integers(0, 500)),
            "demand_30": float(rng.uniform(0, 600)),
            "elasticity": float(rng.uniform(-3, -0.2)),
        }
        price = recommend(item)["recommended_price"]
        if price is None:
            continue
        recommended += 1
        assert price % 10 == 9
        assert price >= item["cost_price"] * (1 + item["min_margin_pct"] / 100) - 1e-9
        assert abs(price - current) <= current * 0.15 + 1e-9
    assert recommended > 1000


def test_rounding_and_candidates() -> None:
    assert end_in_nine(2148.9) == 2149
    assert all(p % 10 == 9 for p in candidate_prices(1999, 1200, 15))
    assert candidate_prices(100, 200, 15) == []


def test_low_stock_raises_price() -> None:
    result = recommend({**BASE, "stock_qty": 20, "growth_pct": 22.0})
    assert result["change_pct"] > 10
    assert result["expected_profit_recommended"] > result["expected_profit_original"]
    assert "demand up 22%" in result["reason"].lower()


def test_overstock_never_raises_price() -> None:
    result = recommend({**BASE, "stock_qty": 5000, "elasticity": -2.0})
    assert result["recommended_price"] < BASE["current_price"]
    assert "clear stock" in result["reason"]


def test_no_recommendation_cases() -> None:
    assert recommend({**BASE, "stock_qty": 0})["recommended_price"] is None
    assert recommend({**BASE, "demand_30": 0.0})["recommended_price"] is None
    assert "Review manually" in recommend({**BASE, "cost_price": 3000.0})["reason"]


def test_declining_product_is_never_raised() -> None:
    low_stock = {**BASE, "stock_qty": 20, "trend_label": "Declining"}
    assert recommend(low_stock)["recommended_price"] is None
    assert "declining" in recommend(low_stock)["reason"]
    cut = recommend({**low_stock, "stock_qty": 500, "elasticity": -3.0})
    assert cut["recommended_price"] < BASE["current_price"]
    # A price below the margin floor must still be lifted to it.
    forced = recommend({**low_stock, "cost_price": 1900.0})
    assert 2185 <= forced["recommended_price"] <= 2199
