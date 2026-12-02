const db = require('../db');

const products = () =>
  db
    .prepare(
      `SELECT p.id, p.category, p.current_price, COALESCE(i.stock_qty, 0) AS stock_qty,
              COALESCE(i.reorder_level, 20) AS reorder_level
         FROM products p LEFT JOIN inventory i ON i.product_id = p.id`,
    )
    .all();

const allSales = () =>
  db.prepare('SELECT product_id, date, units_sold, unit_price FROM sales').all();

const save = db.transaction((metrics, forecasts, evaluation) => {
  db.prepare('DELETE FROM forecasts').run();
  db.prepare('DELETE FROM product_metrics').run();
  const forecast = db.prepare(
    `INSERT INTO forecasts (product_id, forecast_date, predicted_units, lower, upper,
                            baseline_units)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const { product_id, days } of forecasts) {
    for (const d of days) forecast.run(product_id, d.date, d.p50, d.p10, d.p90, d.baseline);
  }
  const metric = db.prepare(
    `INSERT INTO product_metrics (product_id, avg_daily_demand, growth_pct, trend_label,
       severity, suggested_action, elasticity, days_of_stock, stock_status, forecast_mape)
     VALUES (@product_id, @avg_daily_demand, @growth_pct, @trend_label, @severity,
       @suggested_action, @elasticity, @days_of_stock, @stock_status, @forecast_mape)`,
  );
  metrics.forEach((row) => metric.run(row));

  const { model_version, trained_at } = evaluation;
  const run = db.prepare(
    `INSERT INTO model_runs (model_version, product_id, wape_model, wape_baseline, mae, rmse,
                             coverage, model_used, trained_at)
     VALUES (@model_version, @product_id, @wape_model, @wape_baseline, @mae, @rmse,
             @coverage, @model_used, @trained_at)`,
  );
  evaluation.products.forEach((p) => run.run({ ...p, model_version, trained_at }));
  const { overall, feature_importance, holdout_start, holdout_end } = evaluation;
  db.prepare('INSERT INTO model_info (model_version, summary, trained_at) VALUES (?, ?, ?)').run(
    model_version,
    JSON.stringify({ overall, feature_importance, holdout_start, holdout_end }),
    trained_at,
  );
});

const latestModel = () =>
  db.prepare('SELECT * FROM model_info ORDER BY trained_at DESC, model_version DESC').get();

const runs = (version) =>
  db
    .prepare(
      `SELECT r.*, p.sku, p.name FROM model_runs r JOIN products p ON p.id = r.product_id
        WHERE r.model_version = ? ORDER BY p.id`,
    )
    .all(version);

const elasticity = () =>
  db
    .prepare(
      `SELECT p.id AS product_id, p.sku, p.name, p.true_elasticity, m.elasticity
         FROM products p JOIN product_metrics m ON m.product_id = p.id ORDER BY p.id`,
    )
    .all();

const metrics = (productId) =>
  db.prepare('SELECT * FROM product_metrics WHERE product_id = ?').get(productId);

const product = (id) => db.prepare('SELECT id, sku, name FROM products WHERE id = ?').get(id);

const history = (productId) =>
  db
    .prepare(
      `SELECT date, SUM(units_sold) AS units FROM sales WHERE product_id = ?
        GROUP BY date ORDER BY date`,
    )
    .all(productId);

const forecasts = (productId) =>
  db
    .prepare(
      `SELECT forecast_date AS date, predicted_units AS p50, lower AS p10, upper AS p90,
              baseline_units AS baseline
         FROM forecasts WHERE product_id = ? ORDER BY forecast_date`,
    )
    .all(productId);

const declining = () =>
  db
    .prepare(
      `SELECT p.id AS product_id, p.sku, p.name, p.category, m.growth_pct, m.severity,
              m.suggested_action, COALESCE(i.stock_qty, 0) AS stock_qty
         FROM product_metrics m
         JOIN products p ON p.id = m.product_id
         LEFT JOIN inventory i ON i.product_id = p.id
        WHERE m.trend_label = 'Declining' ORDER BY m.growth_pct`,
    )
    .all();

module.exports = {
  products,
  allSales,
  save,
  latestModel,
  runs,
  elasticity,
  metrics,
  product,
  history,
  forecasts,
  declining,
};
