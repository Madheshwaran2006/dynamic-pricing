"""Live data tools. Each calls the backend API with the asking user's token."""

import os

import httpx

from app.pricing import _money

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:5000")


def _tool(name: str, description: str, params: dict | None = None) -> dict:
    props = {k: {"type": "string", "description": v} for k, v in (params or {}).items()}
    return {
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": {"type": "object", "properties": props, "required": list(props)},
        },
    }


TOOLS = [
    _tool(
        "get_product_metrics",
        "Price, stock, demand trend and elasticity of one product",
        {"name": "Product name or SKU"},
    ),
    _tool("get_declining_products", "All products whose demand is declining"),
    _tool("get_low_stock_products", "All products that are low or out of stock"),
    _tool(
        "get_recommendation",
        "Latest price recommendation for one product",
        {"name": "Product name or SKU"},
    ),
    _tool(
        "get_sales_summary",
        "Total units and revenue between two dates",
        {"from": "Start date YYYY-MM-DD", "to": "End date YYYY-MM-DD"},
    ),
]


class Backend:
    def __init__(self, token: str) -> None:
        self.headers = {"Authorization": f"Bearer {token}"}

    def get(self, path: str, **params) -> dict:
        response = httpx.get(
            f"{BACKEND_URL}/api{path}", params=params, headers=self.headers, timeout=30.0
        )
        response.raise_for_status()
        return response.json()

    def find_product(self, name: str) -> dict | None:
        """Match by name or SKU, then by any significant word."""
        products = self.get("/products", limit=100)["data"]
        wanted = name.lower().strip()
        for product in products:
            if wanted and (wanted in product["name"].lower() or wanted == product["sku"].lower()):
                return product
        words = [w.rstrip("s") for w in wanted.split() if len(w) > 3]
        return next((p for p in products if any(w in p["name"].lower() for w in words)), None)

    def get_product_metrics(self, name: str) -> dict:
        product = self.find_product(name)
        if not product:
            return {"error": f"no product matches '{name}'"}
        metrics = self.get(f"/analysis/trends/{product['id']}")["data"]["metrics"] or {}
        return {
            "name": product["name"],
            "sku": product["sku"],
            "current_price": _money(product["current_price"]),
            "stock_units": product["stock_qty"],
            "stock_status": product["stock_status"],
            "days_of_stock": product["days_of_stock"],
            "trend": metrics.get("trend_label"),
            "demand_growth_pct": metrics.get("growth_pct"),
            "elasticity": metrics.get("elasticity"),
        }

    def get_declining_products(self) -> dict:
        rows = self.get("/analysis/declining")["data"]
        return {
            "count": len(rows),
            "products": [
                {
                    "name": r["name"],
                    "demand_growth_pct": r["growth_pct"],
                    "severity": r["severity"],
                    "stock_units": r["stock_qty"],
                    "suggested_action": r["suggested_action"],
                }
                for r in rows
            ],
        }

    def get_low_stock_products(self) -> dict:
        items = self.get("/inventory/status")["data"]["items"]
        low = [i for i in items if i["stock_status"] in ("Low", "Out of stock")]
        return {
            "count": len(low),
            "products": [
                {k: i[k] for k in ("name", "stock_qty", "days_of_stock", "stock_status")}
                for i in low
            ],
        }

    def get_recommendation(self, name: str) -> dict:
        product = self.find_product(name)
        if not product:
            return {"error": f"no product matches '{name}'"}
        rows = self.get("/pricing/recommendations", limit=100)["data"]
        row = next((r for r in rows if r["product_id"] == product["id"]), None)
        if not row:
            return {"name": product["name"], "recommendation": "none at present"}
        keys = (
            "name",
            "status",
            "original_price",
            "recommended_price",
            "change_pct",
            "expected_profit_original",
            "expected_profit_recommended",
            "reason",
        )
        money = {
            "original_price",
            "recommended_price",
            "expected_profit_original",
            "expected_profit_recommended",
        }
        return {k: _money(row[k]) if k in money else row[k] for k in keys}

    def get_sales_summary(self, start: str, end: str) -> dict:
        summary = self.get("/sales", **{"from": start, "to": end, "limit": 1})["meta"]["summary"]
        return {
            "from": start,
            "to": end,
            "units_sold": summary["units"],
            "revenue": _money(summary["revenue"]),
        }

    def run(self, name: str, arguments: dict) -> dict:
        """Execute a tool requested by the model; bad requests become an error result."""
        calls = {
            "get_product_metrics": lambda: self.get_product_metrics(str(arguments["name"])),
            "get_declining_products": self.get_declining_products,
            "get_low_stock_products": self.get_low_stock_products,
            "get_recommendation": lambda: self.get_recommendation(str(arguments["name"])),
            "get_sales_summary": lambda: self.get_sales_summary(
                str(arguments["from"]), str(arguments["to"])
            ),
        }
        if name not in calls:
            return {"error": f"unknown tool {name}"}
        try:
            return calls[name]()
        except (KeyError, httpx.HTTPError) as error:
            return {"error": f"could not run {name}: {error}"}
