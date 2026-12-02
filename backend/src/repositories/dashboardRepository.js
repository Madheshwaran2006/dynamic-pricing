const db = require('../db');

// All windows end on the newest sales date, so older data still shows.
const lastDate = () => db.prepare('SELECT MAX(date) AS d FROM sales').get().d;

const totals = (from, to) =>
  db
    .prepare(
      `SELECT COALESCE(SUM(s.units_sold), 0) AS units,
              COALESCE(SUM(s.units_sold * s.unit_price), 0) AS revenue,
              COALESCE(SUM(s.units_sold * (s.unit_price - p.cost_price)), 0) AS profit
         FROM sales s JOIN products p ON p.id = s.product_id
        WHERE s.date BETWEEN ? AND ?`,
    )
    .get(from, to);

const pendingCount = () =>
  db.prepare("SELECT COUNT(*) AS n FROM price_recommendations WHERE status = 'pending'").get().n;

const productTotals = (from, to) =>
  db
    .prepare(
      `SELECT p.id AS product_id, p.sku, p.name, p.category,
              SUM(s.units_sold) AS units,
              ROUND(SUM(s.units_sold * s.unit_price), 2) AS revenue,
              ROUND(SUM(s.units_sold * (s.unit_price - p.cost_price)), 2) AS profit
         FROM sales s JOIN products p ON p.id = s.product_id
        WHERE s.date BETWEEN ? AND ?
        GROUP BY p.id ORDER BY revenue DESC`,
    )
    .all(from, to);

const categoryMonthly = (from) =>
  db
    .prepare(
      `SELECT substr(s.date, 1, 7) AS month, p.category, SUM(s.units_sold) AS units
         FROM sales s JOIN products p ON p.id = s.product_id
        WHERE s.date >= ? GROUP BY month, p.category ORDER BY month`,
    )
    .all(from);

const FILTER = '(@category IS NULL OR p.category = @category)';

const dailyUnits = (from, category) =>
  db
    .prepare(
      `SELECT s.date, SUM(s.units_sold) AS units, SUM(s.units_sold * s.unit_price) AS revenue
         FROM sales s JOIN products p ON p.id = s.product_id
        WHERE s.date >= @from AND ${FILTER} GROUP BY s.date ORDER BY s.date`,
    )
    .all({ from, category });

const dailyForecast = (category) =>
  db
    .prepare(
      `SELECT f.forecast_date AS date, ROUND(SUM(f.predicted_units), 1) AS units
         FROM forecasts f JOIN products p ON p.id = f.product_id
        WHERE ${FILTER} GROUP BY f.forecast_date ORDER BY f.forecast_date`,
    )
    .all({ category });

const recommendations = (from, to) =>
  db
    .prepare(
      `SELECT date(r.created_at, 'localtime') AS date, p.sku, p.name, r.original_price, r.recommended_price,
              r.change_pct, r.expected_profit_original, r.expected_profit_recommended,
              r.status, r.manager_note
         FROM price_recommendations r JOIN products p ON p.id = r.product_id
        WHERE date(r.created_at, 'localtime') BETWEEN ? AND ? ORDER BY r.id DESC`,
    )
    .all(from, to);

module.exports = {
  lastDate,
  totals,
  pendingCount,
  productTotals,
  categoryMonthly,
  dailyUnits,
  dailyForecast,
  recommendations,
};
