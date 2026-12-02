"""Seasonal naive: the average of the same weekday over the last 4 weeks."""

import numpy as np
import pandas as pd


def forecast(history: pd.DataFrame, future: pd.DataFrame) -> pd.Series:
    """Predictions indexed like `future`, using only `history`."""
    recent = history[history["date"] > history["date"].max() - pd.Timedelta(days=28)]
    weekday = recent.groupby(["product_id", recent["date"].dt.day_of_week])["units_sold"].mean()
    keys = zip(future["product_id"], future["date"].dt.day_of_week, strict=False)
    return pd.Series([weekday.get(key, np.nan) for key in keys], index=future.index).fillna(0.0)
