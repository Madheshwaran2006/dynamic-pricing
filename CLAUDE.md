# Dynamic Pricing & Demand Forecasting Platform — Project Spec

Team 12. Admin/back-office web app for an online retailer. It analyzes historical and
simulated sales data, forecasts demand, monitors stock and recommends product prices.
Customers never use this app; it is the retailer's internal pricing tool.

Time budget is ~3 hours. Build ONLY what is in this spec. Prefer simple, working code over
clever code. Every feature must work end to end with real data from the database.

## Mandatory requirements (all must work)
1. Maintain product and inventory details
2. Upload or generate historical sales data
3. Calculate product demand trends
4. Monitor stock availability
5. Implement a demand-based pricing algorithm
6. Generate recommended product prices
7. Compare original and recommended prices
8. Display product demand analytics
9. Identify products with declining demand
10. Generate pricing and sales reports

Problem statement also mentions: seasonal changes (→ festival + month features) and customer
purchasing patterns (→ price elasticity). Both must be implemented.

## Tech stack
- frontend/: React 18 + Vite, react-router-dom, axios, recharts. Port 5173.
- backend/: Node.js + Express, better-sqlite3, multer, csv-parse, exceljs, pdfkit, cors, dotenv. Port 5000.
- ml-service/: Python 3.10+, FastAPI, uvicorn, pandas, numpy, scikit-learn, lightgbm,
  joblib, httpx, pydantic. Port 8000. Runs on CPU (no GPU setup needed).
- AI assistant: local Ollama (http://localhost:11434). Chat model from env OLLAMA_CHAT_MODEL
  (e.g. llama3.1:8b or qwen2.5:7b), embeddings from OLLAMA_EMBED_MODEL (nomic-embed-text).
  If Ollama is not running, the app must still work and show "AI assistant offline".
- Database: SQLite file backend/data/pricing.db (schema written so it can move to PostgreSQL).
- Currency: INR (₹). Dates: YYYY-MM-DD.

## Architecture
React  →  Express API (owns the database)  →  FastAPI ML service (stateless)
- Only the backend reads/writes the database.
- The backend sends sales history as JSON to the ML service; the ML service returns results;
  the backend stores them. The ML service never touches the DB.
- The simulator lives in the ML service and returns generated sales rows; the backend inserts them.

## Folder structure
```
dynamic-pricing/
├── frontend/src/{pages,components,api}
├── backend/src/{routes,services,db}   + backend/data/
├── ml-service/app/{main.py,simulator.py,forecast.py,pricing.py,analysis.py}
├── docs/{screenshots,reports}
├── CLAUDE.md
└── README.md
```

## Database schema
- products(id PK, sku UNIQUE, name, category, brand, cost_price, base_price, current_price,
  min_margin_pct DEFAULT 15, created_at)
- inventory(product_id PK/FK, stock_qty, reorder_level DEFAULT 20, updated_at)
- sales(id PK, product_id FK, date, units_sold, unit_price)  — index on (product_id, date)
- forecasts(id PK, product_id FK, forecast_date, predicted_units, lower, upper, created_at)
- product_metrics(product_id PK, avg_daily_demand, growth_pct, trend_label, elasticity,
  days_of_stock, stock_status, forecast_mape, updated_at)
- price_recommendations(id PK, product_id FK, original_price, recommended_price, change_pct,
  expected_units_original, expected_units_recommended, expected_profit_original,
  expected_profit_recommended, elasticity, reason, status ['pending','approved','rejected'], created_at)
- price_history(id PK, product_id FK, old_price, new_price, source ['manual','recommendation'], changed_at)

Seed 12 products in 4 categories (Electronics, Fashion, Home & Kitchen, Grocery) with
realistic Indian prices, e.g. Wireless Earbuds cost 1200 / price 1999, stock 40.

## Algorithms (ml-service)

### Simulator (Req 2) — POST /simulate
Input: products (id, base_price, cost_price, category), start_date, end_date (default: 2 years).
Per product, per day:
  units = Poisson( base_demand × trend × weekday_factor × month_factor × festival_factor
                   × (price / base_price) ^ elasticity_true )
- base_demand by category (Grocery high, Electronics low); trend ±0–30%/year, give 2–3 products
  a clearly declining recent trend so Req 9 has results.
- weekday_factor: Sat/Sun ×1.2. festival_factor: Diwali window, Big Billion Days (early Oct),
  Holi, Christmas/New Year, Independence Day sale → ×1.5–2.5 (electronics/fashion strongest).
- price varies in random weekly steps of ±0–15% around base_price (so elasticity is learnable).
- elasticity_true per category: Grocery −0.5, Home −1.0, Fashion −1.5, Electronics −1.8
  (add small per-product variation). Return it with the data; the backend stores it in
  products.true_elasticity for the validation table.

### Trends & declining demand (Req 3, 9) — POST /analyze
- daily/weekly/monthly totals, 7- and 28-day moving averages.
- growth_pct = last 28 days vs previous 28 days.
- trend_label: Rising (≥ +10%), Stable, Declining (≤ −10%).
- Declining flag also if the slope of a linear fit on the last 8 weekly totals is negative and
  growth_pct < −10%. Severity: mild (−10 to −25%), serious (< −25%). Suggested action text.

### Forecast (Req 3) — CORE ML MODULE (simple but strong)
Files: ml-service/app/features.py, ml-service/app/models/{baseline.py, lgbm_model.py},
ml-service/app/forecast.py, ml-service/app/evaluate.py.

Models:
1. Baseline — seasonal naive: average of the same weekday over the last 4 weeks.
2. LightGBM — ONE global model trained on ALL products together (products with short
   history learn from similar products).
   Features: product_id (categorical), category (categorical), day_of_week, month,
   is_weekend, is_festival, days_to_next_festival, lag_7, lag_14, lag_28, rolling_mean_7,
   rolling_mean_28, rolling_std_7, unit_price, price_ratio (price / 28-day avg price).
   Three quantile models (alpha 0.1, 0.5, 0.9) → p10 / p50 / p90 range.
   Recursive 30-day forecast (each predicted day feeds the next day's lags).
   Save the trained model with joblib to ml-service/artifacts/model_<timestamp>.joblib.

Evaluation (the proof the ML works):
- Time-based holdout: train on everything except the last 30 days, predict those 30 days.
  NEVER shuffle time-series data.
- Metrics for LightGBM AND baseline: WAPE (primary; sum|err| / sum actual, safe with
  zero-sales days), MAE, RMSE, p10–p90 coverage %.
- Report "improvement over baseline %". If LightGBM is worse than baseline for a product,
  use the baseline for that product (automatic fallback).
- Feature importance (LightGBM gain) → top features, shown in the UI and report.
- Store results in model_runs (model_version, product_id, wape_model, wape_baseline,
  mae, rmse, coverage, model_used, trained_at).
- Then retrain on all data and forecast the next 30 days.

### Elasticity validation (strong proof point)
- The simulator stores the TRUE elasticity it used per product. After estimation, report
  estimated vs true elasticity per product (e.g. true −1.5, estimated −1.43). This proves
  the model recovers real customer price sensitivity. Show this table on the Forecast page.

Endpoints: POST /forecast/train, POST /forecast/predict, GET /forecast/evaluation,
GET /health (model version, last trained time).

UI (Demand & Forecast page): metric cards (WAPE, improvement over baseline, coverage),
forecast chart (actuals solid, p50 dashed, p10–p90 shaded band, baseline line toggle),
feature-importance bar chart, elasticity true-vs-estimated table, "Retrain model" button.

## AI Pricing Assistant (Ollama + RAG) — ml-service/app/ai/
Golden rule: ML produces ALL numbers. The LLM only explains, summarizes and answers
questions using numbers fetched from the system. It never invents prices or forecasts.

1. Knowledge base for RAG (docs/knowledge/*.md, create these):
   pricing_policy.md (guardrails, margin rules, discount rules, approval rules),
   festival_calendar.md (Indian sale events and expected effects by category),
   category_playbook.md (how each category behaves, typical elasticity),
   plus every approved/rejected recommendation with its reason and manager note
   (added automatically as documents).
2. Indexing: split docs into ~500-character chunks, embed with Ollama
   /api/embed (OLLAMA_EMBED_MODEL), store vectors in a SQLite table ai_chunks
   (id, source, text, embedding BLOB). POST /ai/reindex rebuilds it.
3. Retrieval: embed the question, cosine similarity with numpy, top 4 chunks.
4. Live data tools (function calling via Ollama "tools"): get_product_metrics(name),
   get_declining_products(), get_low_stock_products(), get_recommendation(name),
   get_sales_summary(from, to). Each calls the backend API.
5. Answer: system prompt + retrieved chunks + tool results → chat model. The answer must
   cite sources like [pricing_policy.md] and quote numbers exactly as returned by tools.

Features using it:
- POST /ai/chat — "Ask AI" chat panel (e.g. "Why is earbuds price going up?",
  "Which products are losing demand and what does our policy say to do?").
- POST /ai/explain/:recommendationId — 3–4 sentence explanation on the Pricing page,
  grounded in the numbers + pricing policy.
- POST /ai/report-summary — executive summary paragraph at the top of each report.
- If Ollama is unreachable: return a clear "AI offline" message; all other features work.

### Elasticity (customer purchasing patterns)
- Regress log(units+1) on log(price) + day_of_week + month dummies (LinearRegression).
- Coefficient on log(price) = elasticity. Clamp to [−3.0, −0.2]. If price barely varied,
  use the category default.

### Pricing engine (Req 5, 6) — POST /price
For each product:
1. demand_30 = sum of 30-day forecast; avg_daily = demand_30 / 30.
2. days_of_stock = stock / avg_daily. Status: Out of stock (0), Low (< 14), Healthy, Overstock (> 60).
3. Candidates: current_price × (0.85 … 1.15 step 0.01).
4. expected_units(p) = demand_30 × (p / current_price) ^ elasticity;
   sellable = min(expected_units, stock) unless overstock.
5. Objective: profit = (p − cost) × sellable. If Overstock, objective = revenue and prefer
   prices ≤ current (clear stock). If Low stock + rising demand, sellable is stock-capped, so
   higher prices win naturally.
6. Guardrails: p ≥ cost × (1 + min_margin_pct/100); |change| ≤ 15%; round to a price ending
   in 9 (e.g. 2149).
7. Return recommended price, change %, expected units/profit at original vs recommended,
   elasticity, and a plain-English reason built from the drivers, e.g.
   "Demand up 22% and only 10 days of stock left; buyers are moderately price-sensitive
   (elasticity −1.4). A 7.5% increase raises expected profit by ₹3,500."

## Backend API (Express, prefix /api)
- Products (Req 1): GET/POST /products, GET/PUT/DELETE /products/:id, PATCH /products/:id/stock
- Inventory (Req 4): GET /inventory/status
- Sales (Req 2): POST /sales/upload (CSV: date,sku,units_sold,unit_price — validate and return
  an error report), POST /sales/generate, GET /sales?product_id&from&to, GET /sales/template
- Analysis (Req 3, 9): POST /analysis/run (calls /analyze + /forecast for all products and
  stores product_metrics + forecasts), GET /analysis/trends/:productId, GET /analysis/declining
- Pricing (Req 5–7): POST /pricing/run, GET /pricing/recommendations,
  POST /pricing/recommendations/:id/approve (updates current_price + price_history),
  POST /pricing/recommendations/:id/reject, GET /pricing/history/:productId
- Dashboard (Req 8): GET /dashboard/summary, /dashboard/top-products, /dashboard/category,
  /dashboard/demand-trend
- Reports (Req 10): GET /reports/{sales|pricing|inventory}?from&to&format=csv|xlsx|pdf
- Errors: JSON { error: message } with proper status codes.

## Frontend pages (sidebar layout, clean light theme)
1. Dashboard (Req 8, 9): KPI cards (revenue, units, avg margin, pending recommendations,
   low-stock count), demand trend line chart, category bar chart, top 10 products,
   declining-demand panel, low-stock panel.
2. Products & Inventory (Req 1, 4): table with add/edit/delete modal, stock edit, stock
   status badges, days of stock left.
3. Sales Data (Req 2): CSV upload with validation results, download template,
   "Generate simulated data" button, sales table with filters.
4. Demand & Forecast (Req 3, 9): product selector; history + 30-day forecast chart with band;
   growth %, trend label, MAPE; declining-demand list with suggested actions.
5. Pricing (Req 5, 6, 7): "Run pricing engine" button; table original vs recommended price,
   change %, expected profit both ways, reason; approve/reject; grouped bar chart comparing
   prices; price history per product.
6. Reports (Req 10): report type, date range, format → download.

## Git workflow (5 members, 5 modules)
- Branches: main ← develop ← feature branches, merged with pull requests.
Team and module ownership:
- Madhesh (Team Lead, ML Core): architecture, repo setup, integration, and the core ML
  modules → feature/demand-forecast (Req 3, 9: LightGBM forecast, evaluation, declining
  detection) and feature/pricing-engine (Req 5, 6, 7: elasticity, pricing optimization,
  recommendations, comparison)
- Yogeshwara Perumal → feature/inventory: Product & Inventory Management (Req 1, 4)
- Dinesh → feature/sales-data: Sales Data Upload & Simulator (Req 2)
- Yogesh → feature/dashboard-reports: Analytics Dashboard & Reports (Req 8, 10)
- Dheenadhayalan → feature/ai-assistant: AI Pricing Assistant (Ollama + RAG)
Use these names in README (Team section) and in the member reports.
- Commit messages: feat(module): ..., fix(module): ...
- Do not commit node_modules, .venv, *.db or .env.

## Professional standards (apply to ALL code)

### UI/UX
- Tailwind CSS + lucide-react icons. One consistent design system: neutral background, white
  cards with soft borders, one primary color (indigo), semantic colors for status
  (green healthy / amber low / red out-of-stock or declining / blue overstock).
- Reusable components: Card, KpiCard, Badge, DataTable (sort, search, pagination), Modal,
  ConfirmDialog, Toast, EmptyState, LoadingSkeleton, PageHeader.
- Every page handles loading, empty and error states. No raw JSON, no alert() popups.
- Format money as ₹1,999 (en-IN), percentages with sign (+7.5%), dates as 02 Dec 2026.
- Charts: titled, labeled axes, tooltips, legends; forecast shown as a dashed line with band.
- Responsive down to laptop width; collapsible sidebar; top bar with app name and user menu.

### Authentication
- JWT login (bcrypt-hashed passwords). Seed one admin: admin@pricing.local / Admin@123.
- Roles: admin (everything), manager (approve/reject prices), analyst (read-only + reports).
- Protected routes on both backend (middleware) and frontend (route guard).

### Backend structure
- Layers: routes → controllers → services → repositories (SQL only in repositories).
- Validate every request body/query with zod; return 400 with field errors.
- Central error-handling middleware; consistent response shape:
  success { data, meta? }  error { error: { code, message, details? } }.
- helmet, cors (allow frontend origin), morgan logging, express-rate-limit on auth,
  upload limit 5 MB, CSV only.
- Config from .env (provide .env.example). Bulk inserts in a single transaction.
- Pagination on list endpoints (page, limit). Swagger docs at /api/docs (swagger-ui-express).

### ML service structure
- Pydantic request/response models, type hints everywhere, module-level logging.
- Pure functions for simulator, forecasting, elasticity and pricing so they are unit-testable.
- Fixed random seed option for reproducible simulations. Auto docs at /docs.

### Testing
- ml-service: pytest — guardrails never violated, rounding ends in 9, elasticity in range,
  simulator output shape, declining detection on a synthetic falling series.
- backend: jest + supertest — products CRUD, CSV validation errors, approve updates price
  and history, auth required on protected routes.

### DevOps and repo hygiene
- docker-compose.yml running frontend, backend and ml-service (each with a Dockerfile).
- GitHub Actions CI: install, lint and test backend + ml-service, build frontend on every PR.
- ESLint + Prettier (JS), ruff (Python).
- .github/pull_request_template.md, CONTRIBUTING.md (branch and commit rules), LICENSE (MIT).
- README: overview, features mapped to requirements, architecture diagram (mermaid),
  tech stack, setup (local + Docker), API summary, screenshots, team and module ownership.

## Run commands (put in README)
- ml-service: pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000
- backend:    npm install && npm run seed && npm run dev
- frontend:   npm install && npm run dev
