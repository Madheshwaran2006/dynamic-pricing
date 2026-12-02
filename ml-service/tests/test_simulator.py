from datetime import date

from app.simulator import festival_factor, simulate

PRODUCTS = [
    {"id": i, "category": c, "base_price": 1000.0, "cost_price": 600.0}
    for i, c in enumerate(["Electronics", "Fashion", "Home & Kitchen", "Grocery"] * 3, start=1)
]
START, END = date(2024, 12, 3), date(2026, 12, 2)


def test_shape_and_values() -> None:
    sales, truth = simulate(PRODUCTS, START, END)
    assert len(sales) == len(PRODUCTS) * 730
    assert len(truth) == len(PRODUCTS)
    assert all(r["units_sold"] >= 0 for r in sales)
    assert all(850 <= r["unit_price"] <= 1150 for r in sales)
    assert all(-2.0 <= t["true_elasticity"] <= -0.3 for t in truth)


def test_seed_is_reproducible() -> None:
    assert simulate(PRODUCTS, START, END, 7) == simulate(PRODUCTS, START, END, 7)
    assert simulate(PRODUCTS, START, END, 7) != simulate(PRODUCTS, START, END, 8)


def test_declining_products_fall_recently() -> None:
    sales, truth = simulate(PRODUCTS, START, END)
    declining = [t["product_id"] for t in truth if t["declining"]]
    assert 2 <= len(declining) <= 3
    for product_id in declining:
        units = [r["units_sold"] for r in sales if r["product_id"] == product_id]
        assert sum(units[-28:]) < 0.9 * sum(units[-56:-28])


def test_festival_factor_range() -> None:
    assert festival_factor(date(2026, 11, 8), "Electronics") == 2.5
    assert festival_factor(date(2026, 6, 15), "Electronics") == 1.0
