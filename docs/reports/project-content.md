# TrendStitch: Dynamic Pricing and Demand Forecasting Platform
## Complete project content

# Part A: Project overview

## A1. Abstract
TrendStitch is an internal back-office web application for one retail business. It stores
products and stock, takes in sales history, forecasts demand for the next 30 days, identifies
falling demand, recommends prices within business limits, and produces reports. A local AI
assistant explains the results. Customers do not use it, and it is not connected to an online
shop or billing system. The demo data is simulated.

## A2. Problem statement
A shop collects large amounts of sales data but finds it hard to judge which products are
losing demand, when stock will run out, and what price to charge. Seasonal changes and customer
price sensitivity make manual decisions slow and unreliable.

## A3. Requirements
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

Also covered: seasonal changes (festival and month features) and customer purchasing patterns
(price elasticity).

## A4. Technology
| Layer | Tools |
|---|---|
| Frontend | React, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide icons |
| Backend | Node.js, Express, better-sqlite3, zod, JWT, bcrypt, multer, csv-parse, ExcelJS, PDFKit, Swagger |
| ML service | Python 3.11, FastAPI, pandas, NumPy, scikit-learn, LightGBM, joblib |
| AI assistant | Ollama (local), nomic-embed-text embeddings, a tool-calling chat model |
| Database | SQLite |
| Quality | Jest, Supertest, pytest, ESLint, Prettier, ruff, GitHub Actions |

## A5. System architecture
```mermaid
flowchart LR
  U["Admin, Manager, Analyst"] --> F["React app :5173"]
  F -->|REST with JWT| B["Express API :5000"]
  B --> DB[("SQLite database")]
  B -->|JSON| M["FastAPI ML service :8000"]
  M --> MF[("Model files and AI index")]
  M --> O["Ollama :11434"]
  M -->|read-only tools| B
```
Only the backend reads and writes the main database. Backend layers: routes, controllers,
services, repositories.

## A6. Database tables
| Table | Holds |
|---|---|
| users | Accounts, hashed passwords, roles |
| products, inventory | Product details, prices, stock, reorder level |
| sales | One record per product per day |
| sales_uploads, sales_upload_rows | A copy of every uploaded file |
| forecasts | 30-day forecast with low and high values |
| product_metrics | Trend, elasticity, days of stock |
| model_runs, model_info | Accuracy of each training run |
| price_recommendations, price_history | Suggested prices, decisions, changes |

## A7. Roles and security
| Role | Can do |
|---|---|
| Admin | Everything |
| Manager | Run forecast and pricing, approve or reject prices |
| Analyst | View data and download reports |

Passwords are hashed with bcrypt, access uses JWT, inputs are validated with zod, and login
attempts are rate limited.

## A8. Workflow
```mermaid
flowchart LR
  A["Add products"] --> B["Upload sales"] --> C["Update forecast"] --> D["Run pricing"] --> E["Manager approves"] --> F["Download reports"]
```

# Part B: Member modules

| Member | Module | Branch |
|---|---|---|
| Madhesh (Team Lead, ML Core) | Setup, integration, demand forecast, pricing engine | feature/demand-forecast, feature/pricing-engine |
| Yogeshwara Perumal | Product and Inventory (Req 1, 4) | feature/inventory |
| Dinesh | Sales Data and Simulator (Req 2) | feature/sales-data |
| Yogesh | Dashboard and Reports (Req 8, 10) | feature/dashboard-reports |
| Dheenadhayalan | AI Pricing Assistant | feature/ai-assistant |

## B1. Madhesh: architecture, demand forecast and pricing engine
**Requirements:** 3, 5, 6, 7, 9, plus project setup and integration.

**Work:** project structure, login and roles, database design, forecasting, declining-demand
detection, price elasticity, pricing engine, approve and reject, price history.

**Pages:** Login, Demand & Forecast, Pricing.

**Main files:** `ml-service/app/features.py`, `models/baseline.py`, `models/lgbm_model.py`,
`forecast.py`, `evaluate.py`, `analysis.py`, `pricing.py`; `backend/src/services/analysisService.js`,
`pricingService.js`.

**APIs:** `/api/auth/*`, `/api/analysis/*`, `/api/pricing/*`; ML `/forecast/*`, `/analyze`, `/price`.

### Forecast architecture
```mermaid
flowchart TD
  S["Sales history, at least 90 days"] --> F["15 features"]
  F --> L["LightGBM p10, p50, p90"]
  F --> B["Baseline: same-weekday average"]
  L --> E["Evaluate and choose per product"]
  B --> E
  E --> R["Retrain on all data"]
  R --> P["30-day forecast, one day at a time"]
```

**Features (15):** product_id, category, day_of_week, month, is_weekend, is_festival,
days_to_next_festival, lag_7, lag_14, lag_28, rolling_mean_7, rolling_mean_28, rolling_std_7,
unit_price, price_ratio. **Target:** units sold per day.

**LightGBM:** gradient-boosted decision trees; one global model for all products; three quantile
models (0.1, 0.5, 0.9); 300 trees, learning rate 0.03, 31 leaves, minimum 30 samples per leaf,
90% row and feature sampling, seed 42.

**Baseline:** average of the same weekday over the last 4 weeks.

**Testing:** time-based, never shuffled. Days 60 to 31 before the end choose the model for each
product; the last 30 days are the final test; then the model is retrained on everything.

**Elasticity:** Poisson regression of units on price with weekday, month and festival controls,
limited to -3.0 to -0.2. A category default is used when price hardly changed.

**Declining demand:** price and festival effects are removed, then the last 28 days are compared
with the previous 28. Rising: +10% or more. Declining: -10% or lower with a falling 8-week
trend. Serious if the fall is above 25%, otherwise mild.

### Pricing architecture
```mermaid
flowchart TD
  I["Forecast, elasticity, cost, price, stock"] --> C["Prices within 15%, ending in 9"]
  C --> G["Remove prices below cost plus margin"]
  G --> O{"Overstock or declining?"}
  O -- Yes --> D["Only current or lower prices"]
  O -- No --> A["All allowed prices"]
  D --> X["Pick best: profit, or sales value if overstocked"]
  A --> X
  X --> Y{"Better than current?"}
  Y -- Yes --> R["Recommend with reason"]
  Y -- No --> N["No change"]
  R --> M["Manager approves or rejects"]
```
- Expected demand = forecast × (new price ÷ current price) ^ elasticity
- Units sold = smaller of demand and stock (except when overstocked)
- Profit = (price − cost) × units sold
- No recommendation when out of stock, no demand, or no price meets the limits
- A price below the minimum margin is lifted even if demand is declining

### Evaluation metrics
| Metric | Formula | Meaning |
|---|---|---|
| WAPE | sum of absolute errors ÷ sum of actual units | Main measure; works with zero-sales days |
| MAE | average absolute error | Typical miss in units |
| RMSE | square root of average squared error | Penalises large misses |
| Coverage | share of actuals between p10 and p90 | Target 80% |
| Improvement | (baseline WAPE − LightGBM WAPE) ÷ baseline WAPE | Gain over the simple method |

| Result (simulated data) | 12 products, 2 years | 3 menswear products, about 6 months |
|---|---|---|
| LightGBM WAPE | 23.7% | 38.7% |
| Baseline WAPE | 33.8% | 48.8% |
| Improvement | 29.9% | 20.6% |
| WAPE after per-product fallback | 22.7% | 45.2% |
| MAE / RMSE (units) | 3.97 / 5.33 | not recorded |
| Coverage | 62.2% | 56.7% |

On the 12-product data, estimated elasticity differed from the true simulated value by about
0.14 on average. On the menswear data the fallback made accuracy worse (45.2% against 38.7%),
so the validation choice did not carry over to the test period.

## B2. Yogeshwara Perumal: product and inventory
**Requirements:** 1 and 4.

**Work:** add, edit, delete and search products; stock and reorder level; stock status; days of
stock left; next month plan; protection against deleting products with sales.

**Page:** Products & Inventory.

**Main files:** `backend/src/routes/products.js`, `services/productService.js`,
`services/stockStatus.js`, `repositories/productRepository.js`;
`frontend/src/pages/Products.jsx`, `components/NextMonthPlan.jsx`.

**APIs:** `/api/products` (list, add, view, update, delete), `/api/products/:id/stock`,
`/api/inventory/status`, `/api/inventory/plan`.

**Tables:** products, inventory, price_history.

```mermaid
flowchart TD
  U["Products page"] --> A["Product API"]
  A --> V["Validate and check role"]
  V --> S["Product service"]
  S --> D[("products, inventory")]
  S --> T["Days of stock = stock ÷ daily demand"]
  T --> K["Out of stock, Low, Healthy, Overstock"]
  S --> P["Next month plan"]
  P --> Q["Order = forecast + 20% − stock"]
```
**Rules:** Out of stock = 0; Low = under 14 days; Overstock = over 60 days; otherwise Healthy.
Without sales data, Low means stock at or below the reorder level.

## B3. Dinesh: sales data and simulator
**Requirement:** 2.

**Work:** CSV upload with row-by-row validation, template, sample-data generator, filters by
product, date and month, stock reduction on upload, overwrite warning, upload history.

**Page:** Sales Data.

**Main files:** `ml-service/app/simulator.py`; `backend/src/services/salesService.js`,
`repositories/salesRepository.js`, `repositories/uploadRepository.js`;
`frontend/src/pages/Sales.jsx`, `components/SalesTable.jsx`, `components/UploadHistory.jsx`.

**APIs:** `/api/sales`, `/daily`, `/months`, `/template`, `/upload`, `/generate`, `/uploads`,
`/uploads/:id`; ML `/simulate`.

**Tables:** sales, sales_uploads, sales_upload_rows, inventory.

```mermaid
flowchart TD
  F["CSV file: date, sku, units_sold, unit_price"] --> V["Validate each row"]
  V -- invalid --> E["Error report"]
  V -- valid --> O{"Dates already stored?"}
  O -- Yes --> C["Ask to confirm replace"]
  O -- No --> S["Save sales"]
  C --> S
  S --> A{"Subtract box ticked?"}
  A -- Yes --> R["Reduce stock once"]
  A -- No --> H["Save upload history"]
  R --> H
```
**Simulator:** daily units follow a Poisson distribution based on base demand, trend, weekday,
month, festival and price sensitivity, with weekly price changes and a fixed random seed.

**Rules:** CSV only, up to 5 MB; re-uploading never subtracts stock twice; stock never goes
below zero and a warning is shown.

## B4. Yogesh: dashboard and reports
**Requirements:** 8 and 10.

**Work:** key figures, demand and forecast chart, category charts, top 10 products, declining and
low-stock panels, sales, pricing and inventory reports.

**Pages:** Dashboard, Reports.

**Main files:** `backend/src/services/dashboardService.js`, `services/reportService.js`,
`repositories/dashboardRepository.js`; `frontend/src/pages/Dashboard.jsx`, `Reports.jsx`.

**APIs:** `/api/dashboard/summary`, `/top-products`, `/category`, `/demand-trend`,
`/api/reports/:type`, `/api/reports/:type/summary`.

```mermaid
flowchart TD
  D[("sales, forecasts, inventory, recommendations")] --> S["Dashboard service"]
  S --> K["KPI cards and charts"]
  D --> R["Report service"]
  R --> C["CSV"]
  R --> X["Excel"]
  R --> P["PDF"]
  AI["AI summary, optional"] --> X
  AI --> P
```
**Figures:** revenue, units sold, average margin, pending prices, low stock; change against the
previous period for 7, 30 or 90 days. PDF reports write money as INR.

## B5. Dheenadhayalan: AI pricing assistant
**Work:** floating chat assistant, explanation of each recommendation, report summaries, policy
documents, retrieval and live-data tools, offline handling.

**Main files:** `ml-service/app/ai/` (`ollama.py`, `rag.py`, `tools.py`, `assistant.py`,
`routes.py`); `docs/knowledge/`; `backend/src/services/aiService.js`;
`frontend/src/components/AskAi.jsx`, `AiAnswer.jsx`.

**APIs:** `/api/ai/status`, `/chat`, `/explain/:id`, `/reindex`.

```mermaid
flowchart TD
  Q["Question"] --> E["Embed with nomic-embed-text"]
  E --> V[("ai_chunks index")]
  V --> T["Top matching policy text"]
  Q --> L["Local chat model"]
  T --> L
  L <--> TL["Tools: metrics, declining, low stock, recommendation, sales summary"]
  TL <--> B["Backend API with the user's token"]
  L --> N["Check numbers against the data"]
  N --> A["Answer with sources"]
```
**Method:** retrieval-augmented generation. Documents are split into pieces of about 500
characters and compared by cosine similarity; the top 4 are used.

**Rule:** the assistant only explains. It never sets prices or forecasts. Unrecognised numbers
are flagged. If Ollama is off, the app still works and shows "AI assistant offline".

# Part C: Testing, limitations, future work

## C1. Testing
- Backend: 39 automated tests (Jest and Supertest)
- ML service: 26 automated tests (pytest)
- Covered: login and roles, product CRUD, CSV validation, stock reduction, approval and price
  history, price guardrails, declining detection, AI offline behaviour

## C2. Limitations
- All data is simulated; accuracy on a real shop is unknown.
- The forecast range is too narrow.
- Forecasts are poor for sharply falling products.
- The AI can describe a correct figure wrongly.
- Stock updates only on upload or manual edit.
- One shop only; no billing or online-shop connection.
- Docker files have not been tested.

## C3. Future work
Calibrate the forecast range, use real sales data, connect billing software, record stock
purchases, add sizes and colours, support several branches, and host the system with backups.
