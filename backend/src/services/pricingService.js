const repo = require('../repositories/pricingRepository');
const AppError = require('../utils/AppError');
const ml = require('./mlClient');
const ai = require('./aiService');

async function run() {
  const all = repo.inputs();
  const skipped = [];
  const ready = [];
  for (const p of all) {
    const skip = (reason) => skipped.push({ product_id: p.id, name: p.name, reason });
    if (p.elasticity === null || p.demand_30 === null) {
      skip('No forecast yet. Run the analysis on the Demand & Forecast page.');
    } else if (p.price_changed) {
      skip('The price changed after the last forecast. Retrain the model first.');
    } else ready.push(p);
  }
  if (!ready.length && !all.some((p) => p.price_changed)) {
    throw new AppError(400, 'NO_ANALYSIS', 'Run the analysis on Demand & Forecast first');
  }
  const results = ready.length ? (await ml.post('/price', { products: ready })).results : [];
  const names = new Map(ready.map((p) => [p.id, p.name]));
  const changes = results.filter((r) => r.recommended_price !== null);
  results
    .filter((r) => r.recommended_price === null)
    .forEach((r) => skipped.push({ product_id: r.id, name: names.get(r.id), reason: r.reason }));
  repo.replacePending(changes);
  return { created: changes.length, skipped };
}

const list = (query) => {
  const { rows, total } = repo.list(query);
  return { data: rows, meta: { page: query.page, limit: query.limit, total } };
};

function pending(id) {
  const rec = repo.find(id);
  if (!rec) throw new AppError(404, 'NOT_FOUND', 'Recommendation not found');
  if (rec.status !== 'pending') {
    throw new AppError(409, 'ALREADY_DECIDED', `This recommendation was already ${rec.status}`);
  }
  return rec;
}

function approve(id, note) {
  const rec = pending(id);
  // The product may have been edited since the recommendation was made.
  const floor = rec.cost_price * (1 + rec.min_margin_pct / 100);
  if (rec.current_price !== rec.original_price || rec.recommended_price < floor) {
    throw new AppError(
      409,
      'STALE_RECOMMENDATION',
      'The product changed since this was calculated. Run the pricing engine again.',
    );
  }
  repo.approve(rec, note);
  ai.recordDecision(id);
  return repo.find(id);
}

function reject(id, note) {
  pending(id);
  repo.reject(id, note);
  ai.recordDecision(id);
  return repo.find(id);
}

function history(productId, query) {
  const { rows, total } = repo.history(productId, query);
  return { data: rows, meta: { page: query.page, limit: query.limit, total } };
}

module.exports = { run, list, approve, reject, history };
