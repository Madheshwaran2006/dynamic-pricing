# Dynamic Pricing & Demand Forecasting Platform

**Team 12.** An internal back-office tool for an online retailer. It analyses sales history,
forecasts demand, watches stock and recommends product prices that a manager approves.

> The demo data is **simulated**. Real sales can be loaded by CSV upload.

## Requirements to features

| # | Requirement | Where it is |
|---|---|---|
| 1 | Maintain product and inventory details | Products & Inventory page, `/api/products` |
| 2 | Upload or generate historical sales data | Sales Data page, `/api/sales` |
| 3 | Calculate product demand trends | Demand & Forecast page, `/api/analysis` |
| 4 | Monitor stock availability | Stock badges, low-stock panel, `/api/inventory/status` |
| 5 | Demand-based pricing algorithm | `ml-service/app/pricing.py` |
| 6 | Recommended product prices | Pricing page, `/api/pricing/run` |
| 7 | Compare original and recommended prices | Pricing table, grouped bar chart, price history |
| 8 | Product demand analytics | Dashboard, `/api/dashboard` |
| 9 | Identify declining demand | Dashboard and Forecast panels |
| 10 | Pricing and sales reports | Reports page, CSV / Excel / PDF |
| + | Seasonal changes | Festival and month features, festival calendar |
| + | Customer purchasing patterns | Price elasticity per product |
| + | AI assistant | Ask AI panel, Explain button, report summaries |

## Architecture

```mermaid
flowchart LR
  UI["React app :5173"] -->|REST + JWT| API["Express API :5000"]
  API --> DB[("SQLite pricing.db")]
  API -->|JSON| ML["FastAPI ML service :8000"]
  ML --> MODEL[("Model files and ai.db")]
  ML -->|local| OLLAMA["Ollama :11434"]
  ML -->|read-only tools, user's token| API
```

Only the backend reads and writes the main database. The ML service receives data as JSON
and returns results.

**Stack:** React 18, Vite, Tailwind, Recharts · Node.js, Express, better-sqlite3, zod ·
Python, FastAPI, pandas, scikit-learn, LightGBM · Ollama.

## How the numbers are produced

- **Simulator:** Poisson daily demand with trend, weekday, month, festival and price effects.
- **Forecast:** one global LightGBM quantile model (p10, p50, p90), tested on the last 30 days
  against a seasonal-naive baseline. A product uses the baseline if the model did worse on an
  earlier validation window.
- **Elasticity:** Poisson regression of units on price, with season and festival controls.
- **Declining demand:** last 28 days against the previous 28, with price and festival effects
  removed, plus a falling 8-week trend.
- **Pricing:** best price within 15% of today's, ending in 9 and never below the margin floor.
  Declining products are never raised.
- **AI:** the model only explains. Figures it writes that are not in the data are flagged.

### Known limits

- Forecasts for sharply declining products are poor (error above 100% in the demo data).
- The p10–p90 range is too narrow: about 62% coverage against a target of 80%.
- One of the three simulated declining products is not detected.
- The AI can word a correct figure wrongly. Check its text before relying on it.

## Setup

Needs Node 22+, Python 3.11+ and, for the assistant, [Ollama](https://ollama.com).
Commands are for Windows PowerShell, run from the repository root, one terminal per service.

```powershell
# 1. ML service (port 8000)
cd ml-service
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn app.main:app --port 8000

# 2. Backend (port 5000)
cd backend
Copy-Item .env.example .env     # then set JWT_SECRET to a long random string
npm install
npm run seed
npm run dev

# 3. Frontend (port 5173)
cd frontend
npm install
npm run dev
```

On macOS or Linux use `cp` and `.venv/bin/python`.

**Assistant (optional):**

```powershell
ollama pull nomic-embed-text
ollama pull qwen2.5:7b
$env:OLLAMA_CHAT_MODEL = "qwen2.5:7b"   # set before starting the ML service
```

The chat model must support tool calling. Without the variable the ML service uses
`baytout3/qwen3.5-uncensored:4b`. Without Ollama everything else still works.

### First run

1. Open http://localhost:5173 and sign in.
2. Sales Data → Synthetic Sales Generator → Generate.
3. Demand & Forecast → Retrain model.
4. Pricing → Run pricing engine, then approve or reject.

### Demo accounts (local seed only)

| Role | Email | Password | Can |
|---|---|---|---|
| admin | admin@pricing.local | Admin@123 | everything |
| manager | manager@pricing.local | Manager@123 | run analysis and pricing, approve or reject |
| analyst | analyst@pricing.local | Analyst@123 | read and download reports |

Never use these passwords outside a local demo.

## Docker

```bash
cp .env.docker.example .env     # set JWT_SECRET
docker compose up --build
docker compose exec backend node src/db/seed.js
```

Ollama runs on the host. The Docker setup has **not been tested** yet.

## Tests and linting

```powershell
cd backend;    npm test; npm run lint
cd ml-service; .venv\Scripts\python -m pytest; .venv\Scripts\python -m ruff check .
cd frontend;   npm run lint; npm run build
```

## API summary

All routes are under `/api` and need a token except `/health` and `/auth/login`.
Interactive docs: http://localhost:5000/api/docs · ML docs: http://localhost:8000/docs

| Area | Routes |
|---|---|
| Auth | `POST /auth/login`, `GET /auth/me` |
| Products | `GET POST /products`, `GET PUT DELETE /products/:id`, `PATCH /products/:id/stock`, `GET /inventory/status` |
| Sales | `GET /sales`, `GET /sales/daily`, `GET /sales/template`, `POST /sales/upload`, `POST /sales/generate` |
| Analysis | `POST /analysis/run`, `GET /analysis/trends/:productId`, `GET /analysis/declining`, `GET /analysis/evaluation` |
| Pricing | `POST /pricing/run`, `GET /pricing/recommendations`, `POST /pricing/recommendations/:id/approve`, `.../reject`, `GET /pricing/history/:productId` |
| Dashboard | `GET /dashboard/summary`, `/top-products`, `/category`, `/demand-trend` |
| Reports | `GET /reports/{sales,pricing,inventory}?from&to&format=csv\|xlsx\|pdf`, `GET /reports/:type/summary` |
| AI | `GET /ai/status`, `POST /ai/chat`, `POST /ai/explain/:id`, `POST /ai/reindex` |

Success: `{ data, meta? }`. Error: `{ error: { code, message, details? } }`.

## Screenshots

![Dashboard](docs/screenshots/dashboard.png)
![Demand and forecast](docs/screenshots/forecast.png)
![Pricing](docs/screenshots/pricing.png)

## Team and module ownership

| Member | Module | Branch |
|---|---|---|
| Madhesh (Team Lead, ML Core) | Architecture, setup, integration, demand forecast, pricing engine | feature/demand-forecast, feature/pricing-engine |
| Yogeshwara Perumal | Product & Inventory Management (Req 1, 4) | feature/inventory |
| Dinesh | Sales Data Upload & Simulator (Req 2) | feature/sales-data |
| Yogesh | Analytics Dashboard & Reports (Req 8, 10) | feature/dashboard-reports |
| Dheenadhayalan | AI Pricing Assistant (Ollama + RAG) | feature/ai-assistant |

## License

[MIT](LICENSE)
