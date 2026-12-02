from datetime import date, timedelta

import numpy as np
import pandas as pd
import pytest

from app import forecast
from app.analysis import trend
from app.evaluate import wape
from app.features import add_features, build_panel
from app.models import baseline
from app.pricing import estimate_elasticity
from app.simulator import simulate

PRODUCTS = [
    {"id": 1, "category": "Grocery", "base_price": 100.0, "cost_price": 60.0, "current_price": 100},
    {
        "id": 2,
        "category": "Fashion",
        "base_price": 500.0,
        "cost_price": 250.0,
        "current_price": 500,
    },
]
END = date(2026, 6, 30)


def sales(days: int = 365) -> list[dict]:
    return simulate(PRODUCTS, END - timedelta(days=days - 1), END)[0]


def test_lags_use_only_the_past() -> None:
    panel = build_panel(PRODUCTS, sales(60))
    data = add_features(panel, [1, 2], ["Fashion", "Grocery"])
    one = data[data["product_id"] == 1].reset_index(drop=True)
    assert one.loc[30, "lag_7"] == one.loc[23, "units_sold"]
    assert one.loc[30, "rolling_mean_7"] == pytest.approx(one.loc[23:29, "units_sold"].mean())


def test_baseline_is_same_weekday_average() -> None:
    dates = pd.date_range("2026-01-05", periods=28)
    history = pd.DataFrame({"product_id": 1, "date": dates, "units_sold": dates.day_of_week})
    future = pd.DataFrame({"product_id": 1, "date": pd.date_range("2026-02-02", periods=7)})
    assert baseline.forecast(history, future).tolist() == list(range(7))


def test_wape_handles_zero_days() -> None:
    assert wape(np.array([0.0, 10.0]), np.array([1.0, 8.0])) == pytest.approx(30.0)


def test_declining_detected_on_falling_series() -> None:
    index = pd.date_range("2026-01-01", periods=84)
    falling = trend(pd.Series(np.linspace(100, 10, 84), index=index))
    assert (falling["trend_label"], falling["severity"]) == ("Declining", "serious")
    assert trend(pd.Series(50.0, index=index))["trend_label"] == "Stable"
    assert trend(pd.Series(np.linspace(10, 100, 84), index=index))["trend_label"] == "Rising"


@pytest.mark.parametrize("true", [-3.9, -1.5, 0.0, 1.0])
def test_elasticity_stays_in_range_and_is_accurate(true: float) -> None:
    rng = np.random.default_rng(1)
    dates = pd.date_range("2025-01-01", periods=365)
    price = 100 * (1 + rng.uniform(-0.15, 0.15, 365))
    units = rng.poisson(40 * (price / 100) ** true)
    history = pd.DataFrame({"date": dates, "units_sold": units, "unit_price": price})
    estimate = estimate_elasticity(history, "Fashion")["elasticity"]
    assert -3.0 <= estimate <= -0.2
    if true == -1.5:
        assert estimate == pytest.approx(true, abs=0.2)


def test_flat_price_uses_category_default() -> None:
    dates = pd.date_range("2025-01-01", periods=90)
    history = pd.DataFrame({"date": dates, "units_sold": 5, "unit_price": 100.0})
    assert estimate_elasticity(history, "Grocery")["elasticity"] == -0.5


def test_train_then_predict(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(forecast, "ARTIFACTS", tmp_path)
    data = sales()
    result = forecast.train(PRODUCTS, data)
    assert {p["model_used"] for p in result["products"]} <= {"lightgbm", "baseline"}
    assert result["holdout_end"] == END.isoformat()
    output = forecast.predict(PRODUCTS, data, horizon=10)
    assert len(output) == 2
    days = output[0]["days"]
    assert days[0]["date"] == "2026-07-01" and len(days) == 10
    assert all(0 <= d["p10"] <= d["p50"] <= d["p90"] for d in days)


def test_too_little_history_is_rejected() -> None:
    with pytest.raises(ValueError, match="at least"):
        forecast.train(PRODUCTS, sales(40))
