const db = require('../db');

const WHERE = `
  WHERE (@product_id IS NULL OR s.product_id = @product_id)
    AND (@from IS NULL OR s.date >= @from)
    AND (@to IS NULL OR s.date <= @to)`;
const filters = ({ product_id, from, to }) => ({
  product_id: product_id ?? null,
  from: from ?? null,
  to: to ?? null,
});

const list = ({ page, limit, ...query }) =>
  db
    .prepare(
      `SELECT s.id, s.product_id, p.sku, p.name, s.date, s.units_sold, s.unit_price
         FROM sales s JOIN products p ON p.id = s.product_id ${WHERE}
        ORDER BY s.date DESC, s.product_id LIMIT @limit OFFSET @offset`,
    )
    .all({ ...filters(query), limit, offset: (page - 1) * limit });

const totals = (query) =>
  db
    .prepare(
      `SELECT COUNT(*) AS rows, COALESCE(SUM(s.units_sold), 0) AS units,
              MIN(s.date) AS first_date, MAX(s.date) AS last_date,
              COALESCE(SUM(s.units_sold * s.unit_price), 0) AS revenue
         FROM sales s ${WHERE}`,
    )
    .get(filters(query));

const daily = (query) =>
  db
    .prepare(
      `SELECT s.date, SUM(s.units_sold) AS units FROM sales s ${WHERE}
        GROUP BY s.date ORDER BY s.date`,
    )
    .all(filters(query));

const products = () =>
  db.prepare('SELECT id, sku, category, base_price, cost_price FROM products ORDER BY id').all();

// Stored analysis results no longer match once the sales change.
const clearDerived = (productId) => {
  db.prepare('DELETE FROM forecasts WHERE product_id = ?').run(productId);
  db.prepare('DELETE FROM product_metrics WHERE product_id = ?').run(productId);
};

const insertSql = `INSERT INTO sales (product_id, date, units_sold, unit_price)
                   VALUES (@product_id, @date, @units_sold, @unit_price)`;

const replaceAll = db.transaction((rows, truth) => {
  const insert = db.prepare(insertSql);
  const setTruth = db.prepare('UPDATE products SET true_elasticity = ? WHERE id = ?');
  for (const { product_id, true_elasticity } of truth) {
    db.prepare('DELETE FROM sales WHERE product_id = ?').run(product_id);
    clearDerived(product_id);
    setTruth.run(true_elasticity, product_id);
  }
  for (const row of rows) insert.run(row);
});

// One row per product per day: an uploaded row replaces what was stored for that day.
const upsert = db.transaction((rows) => {
  const remove = db.prepare('DELETE FROM sales WHERE product_id = ? AND date = ?');
  const insert = db.prepare(insertSql);
  let replaced = 0;
  for (const row of rows) {
    if (remove.run(row.product_id, row.date).changes) replaced += 1;
    insert.run(row);
  }
  new Set(rows.map((r) => r.product_id)).forEach(clearDerived);
  return replaced;
});

module.exports = { list, totals, daily, products, replaceAll, upsert };
