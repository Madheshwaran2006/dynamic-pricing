const repo = require('../repositories/dashboardRepository');
const analysis = require('./analysisService');
const products = require('./productService');

const shift = (date, days) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// The last `days` days of data, and the window of the same length before it.
function window(days) {
  const to = repo.lastDate() || new Date().toISOString().slice(0, 10);
  const from = shift(to, 1 - days);
  return { from, to, previousFrom: shift(from, -days), previousTo: shift(from, -1) };
}

const change = (now, before) => (before ? Math.round(((now - before) / before) * 1000) / 10 : null);

function summary({ days }) {
  const w = window(days);
  const now = repo.totals(w.from, w.to);
  const before = repo.totals(w.previousFrom, w.previousTo);
  const margin = (t) => (t.revenue ? Math.round((t.profit / t.revenue) * 1000) / 10 : null);
  const { items } = products.inventoryStatus();
  const low = items.filter((p) => ['Low', 'Out of stock'].includes(p.stock_status));
  return {
    from: w.from,
    to: w.to,
    revenue: Math.round(now.revenue),
    revenue_change_pct: change(now.revenue, before.revenue),
    units: now.units,
    units_change_pct: change(now.units, before.units),
    avg_margin_pct: margin(now),
    pending_recommendations: repo.pendingCount(),
    low_stock_count: low.length,
    low_stock: low
      .sort(
        (a, b) => a.stock_qty / (a.avg_daily_demand || 1) - b.stock_qty / (b.avg_daily_demand || 1),
      )
      .map(({ id, sku, name, stock_qty, stock_status, days_of_stock }) => ({
        id,
        sku,
        name,
        stock_qty,
        stock_status,
        days_of_stock,
      })),
    declining: analysis.declining(),
  };
}

function topProducts({ days }) {
  const w = window(days);
  return repo.productTotals(w.from, w.to).slice(0, 10);
}

function category({ days }) {
  const w = window(days);
  const totals = new Map();
  for (const row of repo.productTotals(w.from, w.to)) {
    const t = totals.get(row.category) || { category: row.category, units: 0, revenue: 0 };
    t.units += row.units;
    t.revenue += row.revenue;
    totals.set(row.category, t);
  }
  // Six calendar months ending with the newest one, as chart rows.
  const start = new Date(`${w.to.slice(0, 7)}-01T00:00:00Z`);
  start.setUTCMonth(start.getUTCMonth() - 5);
  const months = new Map();
  for (const row of repo.categoryMonthly(start.toISOString().slice(0, 10))) {
    const month = months.get(row.month) || { month: row.month };
    month[row.category] = row.units;
    months.set(row.month, month);
  }
  return {
    totals: [...totals.values()].sort((a, b) => b.revenue - a.revenue),
    monthly: [...months.values()],
  };
}

function demandTrend({ days, category: name }) {
  const w = window(days);
  const history = repo.dailyUnits(w.from, name ?? null);
  const forecast = repo.dailyForecast(name ?? null);
  const series = history.map((h) => ({
    date: h.date,
    actual: h.units,
    revenue: Math.round(h.revenue),
    forecast: null,
  }));
  // Join the two lines on the last actual day.
  if (series.length && forecast.length) series.at(-1).forecast = series.at(-1).actual;
  return [...series, ...forecast.map((f) => ({ date: f.date, actual: null, forecast: f.units }))];
}

module.exports = { summary, topProducts, category, demandTrend };
