"""Price elasticity (customer purchasing patterns). The pricing engine is added later."""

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
