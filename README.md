# Dynamic Pricing & Demand Forecasting Platform

Team 12. Internal back-office app for an online retailer: sales analysis, demand forecasting,
stock monitoring and price recommendations. Full spec in [CLAUDE.md](CLAUDE.md).

**Status:** scaffold only. Login, database schema, seed data and empty pages are in place.

## Setup

Needs Node 20+ and Python 3.10+.

```bash
# ml-service (port 8000)
cd ml-service
python -m venv .venv
.venv\Scripts\activate        # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# backend (port 5000)
cd backend
cp .env.example .env          # then set JWT_SECRET
npm install
npm run seed
npm run dev

# frontend (port 5173)
cd frontend
npm install
npm run dev
```

Demo login (local seed only): `admin@pricing.local` / `Admin@123`

API docs: http://localhost:5000/api/docs · ML docs: http://localhost:8000/docs

## Conventions

- Backend layers: routes → controllers → services → repositories (SQL only in repositories).
- Success `{ data, meta? }`, error `{ error: { code, message, details? } }`.
- Validate input with `validate(zodSchema, source)`; parsed values are in `req.valid`.
- Mount new routers in `backend/src/routes/index.js` below `requireAuth`; use `requireRole` to restrict writes.
- Frontend: reuse `src/components`, `src/format.js` and `src/api/client.js`.

## Team

| Member | Module | Branch |
|---|---|---|
| Madhesh (Team Lead, ML Core) | Setup, demand forecast, pricing engine, integration | feature/demand-forecast, feature/pricing-engine |
| Yogeshwara Perumal | Product & Inventory (Req 1, 4) | feature/inventory |
| Dinesh | Sales Data & Simulator (Req 2) | feature/sales-data |
| Yogesh | Dashboard & Reports (Req 8, 10) | feature/dashboard-reports |
| Dheenadhayalan | AI Pricing Assistant (Ollama + RAG) | feature/ai-assistant |

## Features / Architecture / API summary / Screenshots

To be completed as modules are merged.
