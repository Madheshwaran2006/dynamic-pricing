CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','manager','analyst')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  brand TEXT,
  cost_price REAL NOT NULL,
  base_price REAL NOT NULL,
  current_price REAL NOT NULL,
  min_margin_pct REAL NOT NULL DEFAULT 15,
  true_elasticity REAL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory (
  product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  stock_qty INTEGER NOT NULL DEFAULT 0,
  reorder_level INTEGER NOT NULL DEFAULT 20,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  units_sold INTEGER NOT NULL,
  unit_price REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sales_product_date ON sales(product_id, date);

CREATE TABLE IF NOT EXISTS forecasts (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  forecast_date TEXT NOT NULL,
  predicted_units REAL NOT NULL,
  lower REAL,
  upper REAL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_metrics (
  product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  avg_daily_demand REAL,
  growth_pct REAL,
  trend_label TEXT,
  elasticity REAL,
  days_of_stock REAL,
  stock_status TEXT,
  forecast_mape REAL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS model_runs (
  id INTEGER PRIMARY KEY,
  model_version TEXT NOT NULL,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  wape_model REAL,
  wape_baseline REAL,
  mae REAL,
  rmse REAL,
  coverage REAL,
  model_used TEXT,
  trained_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS price_recommendations (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  original_price REAL NOT NULL,
  recommended_price REAL NOT NULL,
  change_pct REAL NOT NULL,
  expected_units_original REAL,
  expected_units_recommended REAL,
  expected_profit_original REAL,
  expected_profit_recommended REAL,
  elasticity REAL,
  reason TEXT,
  manager_note TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS price_history (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  old_price REAL NOT NULL,
  new_price REAL NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('manual','recommendation')),
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- One row per training run: overall metrics and feature importance as JSON.
CREATE TABLE IF NOT EXISTS model_info (
  model_version TEXT PRIMARY KEY,
  summary TEXT NOT NULL,
  trained_at TEXT NOT NULL
);

-- A copy of every uploaded file. Kept apart from "sales", where later uploads replace rows.
CREATE TABLE IF NOT EXISTS sales_uploads (
  id INTEGER PRIMARY KEY,
  filename TEXT NOT NULL,
  uploaded_by TEXT,
  total_rows INTEGER NOT NULL,
  imported INTEGER NOT NULL,
  replaced INTEGER NOT NULL,
  failed INTEGER NOT NULL,
  adjusted_stock INTEGER NOT NULL,
  stock_changes TEXT NOT NULL,
  errors TEXT NOT NULL,
  uploaded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sales_upload_rows (
  id INTEGER PRIMARY KEY,
  upload_id INTEGER NOT NULL REFERENCES sales_uploads(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  date TEXT NOT NULL,
  units_sold INTEGER NOT NULL,
  unit_price REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_upload_rows ON sales_upload_rows(upload_id, date);
