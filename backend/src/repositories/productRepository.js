const db = require('../db');

// One row per product with stock, stored metrics and 28-day sales. The window ends on the
// newest sales date in the database, so older simulated or uploaded data still counts.
const SELECT = `
  SELECT p.id, p.sku, p.name, p.category, p.brand, p.cost_price, p.base_price, p.current_price,
         p.min_margin_pct, p.created_at,
         COALESCE(i.stock_qty, 0) AS stock_qty,
         COALESCE(i.reorder_level, 20) AS reorder_level,
         m.avg_daily_demand AS metric_daily_demand,
         (SELECT SUM(s.units_sold) FROM sales s
           WHERE s.product_id = p.id
             AND s.date > date((SELECT MAX(date) FROM sales), '-28 days')) AS units_28d,
         EXISTS (SELECT 1 FROM sales s WHERE s.product_id = p.id) AS has_sales
    FROM products p
    LEFT JOIN inventory i ON i.product_id = p.id
    LEFT JOIN product_metrics m ON m.product_id = p.id`;

const WHERE = `
  WHERE (@category IS NULL OR p.category = @category)
    AND (@search IS NULL OR p.name LIKE @search OR p.sku LIKE @search)`;

const filters = ({ category, search }) => ({
  category: category || null,
  search: search ? `%${search}%` : null,
});

const list = ({ page, limit, ...query }) =>
  db
    .prepare(`${SELECT} ${WHERE} ORDER BY p.id LIMIT @limit OFFSET @offset`)
    .all({ ...filters(query), limit, offset: (page - 1) * limit });

const count = (query) =>
  db.prepare(`SELECT COUNT(*) AS n FROM products p ${WHERE}`).get(filters(query)).n;

const listAll = () => db.prepare(`${SELECT} ORDER BY p.id`).all();
const findById = (id) => db.prepare(`${SELECT} WHERE p.id = ?`).get(id);
const findIdBySku = (sku) => db.prepare('SELECT id FROM products WHERE sku = ?').get(sku)?.id;

const create = db.transaction((product) => {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO products
         (sku, name, category, brand, cost_price, base_price, current_price, min_margin_pct)
       VALUES
         (@sku, @name, @category, @brand, @cost_price, @current_price, @current_price,
          @min_margin_pct)`,
    )
    .run(product);
  db.prepare('INSERT INTO inventory (product_id, stock_qty, reorder_level) VALUES (?, ?, ?)').run(
    lastInsertRowid,
    product.stock_qty,
    product.reorder_level,
  );
  return Number(lastInsertRowid);
});

const setStock = (id, { stock_qty, reorder_level }) =>
  db
    .prepare(
      `INSERT INTO inventory (product_id, stock_qty, reorder_level)
       VALUES (@id, @stock_qty, COALESCE(@reorder_level, 20))
       ON CONFLICT(product_id) DO UPDATE SET
         stock_qty = @stock_qty,
         reorder_level = COALESCE(@reorder_level, reorder_level),
         updated_at = CURRENT_TIMESTAMP`,
    )
    .run({ id, stock_qty, reorder_level: reorder_level ?? null });

const update = db.transaction((id, next, previousPrice) => {
  db.prepare(
    `UPDATE products SET sku = @sku, name = @name, category = @category, brand = @brand,
       cost_price = @cost_price, current_price = @current_price,
       min_margin_pct = @min_margin_pct
     WHERE id = @id`,
  ).run({ ...next, id });
  setStock(id, next);
  if (next.current_price !== previousPrice) {
    db.prepare(
      `INSERT INTO price_history (product_id, old_price, new_price, source)
       VALUES (?, ?, ?, 'manual')`,
    ).run(id, previousPrice, next.current_price);
  }
});

const remove = (id) => db.prepare('DELETE FROM products WHERE id = ?').run(id).changes;

// Forecast demand and any pending price advice for the next-month plan.
const planInputs = () =>
  db
    .prepare(
      `SELECT p.id,
              (SELECT SUM(f.predicted_units) FROM forecasts f WHERE f.product_id = p.id) AS demand,
              (SELECT MIN(f.forecast_date) FROM forecasts f WHERE f.product_id = p.id) AS first_date,
              (SELECT MAX(f.forecast_date) FROM forecasts f WHERE f.product_id = p.id) AS last_date,
              m.trend_label,
              (SELECT r.recommended_price FROM price_recommendations r
                WHERE r.product_id = p.id AND r.status = 'pending'
                ORDER BY r.id DESC LIMIT 1) AS recommended_price
         FROM products p LEFT JOIN product_metrics m ON m.product_id = p.id`,
    )
    .all();

const salesCount = (id) =>
  db.prepare('SELECT COUNT(*) AS n FROM sales WHERE product_id = ?').get(id).n;

module.exports = {
  salesCount,
  planInputs,
  list,
  count,
  listAll,
  findById,
  findIdBySku,
  create,
  update,
  setStock,
  remove,
};
