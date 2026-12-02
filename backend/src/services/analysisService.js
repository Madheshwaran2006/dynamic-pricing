const repo = require('../repositories/analysisRepository');
const AppError = require('../utils/AppError');
const ml = require('./mlClient');
const stockStatus = require('./stockStatus');

let running = false;

// Train first (the forecast needs the model), then analyse and forecast, then store at once.
async function run() {
  if (running) throw new AppError(409, 'ALREADY_RUNNING', 'An analysis is already running');
  running = true;
  try {
    const products = repo.products();
    const sales = repo.allSales();
    if (!sales.length) throw new AppError(400, 'NO_SALES', 'Upload or generate sales data first');
    const body = { products, sales };
    const evaluation = await ml.post('/forecast/train', body);
    const analysis = await ml.post('/analyze', body);
    const { forecasts } = await ml.post('/forecast/predict', { ...body, horizon: 30 });

    const byId = (rows) => new Map(rows.map((r) => [r.product_id, r]));
    const stock = new Map(products.map((p) => [p.id, p]));
    const predicted = byId(forecasts);
    const scores = byId(evaluation.products);
    const metrics = analysis.products.map((a) => {
      const days = predicted.get(a.product_id)?.days || [];
      const avg = days.length ? days.reduce((sum, d) => sum + d.p50, 0) / days.length : 0;
      const { stock_qty, reorder_level } = stock.get(a.product_id);
      return {
        product_id: a.product_id,
        avg_daily_demand: avg,
        growth_pct: a.growth_pct,
        trend_label: a.trend_label,
        severity: a.severity,
        suggested_action: a.action,
        elasticity: a.elasticity,
        ...stockStatus(stock_qty, avg, reorder_level, true),
        // The column is named "mape" in the spec; it holds WAPE (%) of the model in use.
        forecast_mape: scores.get(a.product_id)?.wape_used ?? null,
      };
    });
    repo.save(metrics, forecasts, evaluation);
    return {
      model_version: evaluation.model_version,
      products: metrics.length,
      declining: metrics.filter((m) => m.trend_label === 'Declining').length,
      overall: evaluation.overall,
    };
  } finally {
    running = false;
  }
}

function movingAverage(rows, window) {
  let sum = 0;
  return rows.map((row, i) => {
    sum += row.units;
    if (i >= window) sum -= rows[i - window].units;
    return Math.round((sum / Math.min(i + 1, window)) * 100) / 100;
  });
}

function trends(productId) {
  const product = repo.product(productId);
  if (!product) throw new AppError(404, 'NOT_FOUND', 'Product not found');
  const rows = repo.history(productId);
  const ma7 = movingAverage(rows, 7);
  const ma28 = movingAverage(rows, 28);
  return {
    product,
    history: rows.map((r, i) => ({ ...r, ma7: ma7[i], ma28: ma28[i] })),
    forecast: repo.forecasts(productId),
    metrics: repo.metrics(productId) || null,
  };
}

function evaluation() {
  const model = repo.latestModel();
  if (!model) return null;
  return {
    model_version: model.model_version,
    trained_at: model.trained_at,
    ...JSON.parse(model.summary),
    products: repo.runs(model.model_version),
    elasticity: repo.elasticity(),
  };
}

module.exports = { run, trends, evaluation, declining: repo.declining };
