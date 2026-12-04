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
// With adjustStock, only units not already subtracted for that day come out of stock, so
// uploading the same file twice never subtracts twice.
const upsert = db.transaction((rows, adjustStock) => {
  const stored = db.prepare(
    `SELECT COUNT(*) AS n, COALESCE(SUM(stock_deducted), 0) AS deducted
       FROM sales WHERE product_id = ? AND date = ?`,
  );
  const remove = db.prepare('DELETE FROM sales WHERE product_id = ? AND date = ?');
  const insert = db.prepare(
    `INSERT INTO sales (product_id, date, units_sold, unit_price, stock_deducted)
     VALUES (@product_id, @date, @units_sold, @unit_price, @stock_deducted)`,
  );
  const toSubtract = new Map();
  let replaced = 0;
  for (const row of rows) {
    const before = stored.get(row.product_id, row.date);
    if (before.n) replaced += 1;
    remove.run(row.product_id, row.date);
    insert.run({ ...row, stock_deducted: adjustStock ? row.units_sold : before.deducted });
    if (adjustStock) {
      const change = row.units_sold - before.deducted;
      toSubtract.set(row.product_id, (toSubtract.get(row.product_id) || 0) + change);
    }
  }

  const stock = db.prepare(
    `SELECT p.sku, p.name, COALESCE(i.stock_qty, 0) AS qty
       FROM products p LEFT JOIN inventory i ON i.product_id = p.id WHERE p.id = ?`,
  );
  const setStock = db.prepare(
    'UPDATE inventory SET stock_qty = ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ?',
  );
  const stockChanges = [];
  for (const [productId, units] of toSubtract) {
    if (!units) continue;
    const { sku, name, qty } = stock.get(productId);
    const after = Math.max(0, qty - units);
    setStock.run(after, productId);
    stockChanges.push({
      sku,
      name,
      before: qty,
      units,
      after,
      shortfall: Math.max(0, units - qty),
    });
  }
  new Set(rows.map((r) => r.product_id)).forEach(clearDerived);
  return { replaced, stockChanges };
});

const months = () =>
  db
    .prepare(
      'SELECT substr(date, 1, 7) AS month, SUM(units_sold) AS units FROM sales GROUP BY 1 ORDER BY 1 DESC',
    )
    .all();

// How many of these rows would overwrite a stored day, and how many with different figures.
const overlap = (rows) => {
  const stored = db.prepare(
    `SELECT SUM(units_sold) AS units, MAX(unit_price) AS price
       FROM sales WHERE product_id = ? AND date = ?`,
  );
  let existing = 0;
  let changed = 0;
  for (const row of rows) {
    const before = stored.get(row.product_id, row.date);
    if (before.units === null) continue;
    existing += 1;
    if (before.units !== row.units_sold || before.price !== row.unit_price) changed += 1;
  }
  return { existing, changed };
};

module.exports = {
  overlap,
  months,
  list,
  totals,
  daily,
  products,
  replaceAll,
  upsert,
};
