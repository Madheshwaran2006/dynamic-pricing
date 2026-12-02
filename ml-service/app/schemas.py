"""Request and response models."""

from datetime import date, timedelta

from pydantic import BaseModel, Field, model_validator


class SimProduct(BaseModel):
    id: int
    category: str
    base_price: float = Field(gt=0)
    cost_price: float = Field(gt=0)


class SimulateRequest(BaseModel):
    products: list[SimProduct] = Field(min_length=1, max_length=500)
    start_date: date | None = None
    end_date: date | None = None
    seed: int = Field(default=42, ge=0)

    @model_validator(mode="after")
    def fill_dates(self) -> "SimulateRequest":
        """Default to the two years ending yesterday."""
        self.end_date = self.end_date or date.today() - timedelta(days=1)
        self.start_date = self.start_date or self.end_date - timedelta(days=729)
        if self.start_date > self.end_date:
            raise ValueError("start_date must not be after end_date")
        if (self.end_date - self.start_date).days >= 1830:
            raise ValueError("date range is limited to 5 years")
        return self


class SalesRow(BaseModel):
    product_id: int
    date: str
    units_sold: int
    unit_price: float


class ProductTruth(BaseModel):
    product_id: int
    true_elasticity: float
    declining: bool


class SimulateResponse(BaseModel):
    sales: list[SalesRow]
    products: list[ProductTruth]


class ProductRef(BaseModel):
    id: int
    category: str
    current_price: float = Field(gt=0)


class HistoryRow(BaseModel):
    product_id: int
    date: date
    units_sold: float = Field(ge=0)
    unit_price: float = Field(gt=0)


class HistoryRequest(BaseModel):
    products: list[ProductRef] = Field(min_length=1, max_length=500)
    sales: list[HistoryRow] = Field(min_length=1, max_length=1_000_000)


class PredictRequest(HistoryRequest):
    horizon: int = Field(default=30, ge=1, le=90)


class PriceItem(BaseModel):
    id: int
    cost_price: float = Field(gt=0)
    current_price: float = Field(gt=0)
    min_margin_pct: float = Field(ge=0)
    stock_qty: int = Field(ge=0)
    demand_30: float = Field(ge=0)
    elasticity: float = Field(ge=-3.0, le=-0.2)
    growth_pct: float | None = None
    trend_label: str | None = None


class PriceRequest(BaseModel):
    products: list[PriceItem] = Field(min_length=1, max_length=500)
