const db = require('../db');

// Price changes at or after the last analysis make its forecast out of date.
const inputs = () =>
  db
    .prepare(
      `SELECT p.id, p.name, p.cost_price, p.current_price, p.min_margin_pct,
              COALESCE(i.stock_qty, 0) AS stock_qty, m.elasticity, m.growth_pct,
              m.trend_label,
              (SELECT SUM(f.predicted_units) FROM forecasts f WHERE f.product_id = p.id)
                AS demand_30,
              EXISTS (SELECT 1 FROM price_history h
                       WHERE h.product_id = p.id AND h.changed_at >= m.updated_at)
                AS price_changed
         FROM products p
         LEFT JOIN inventory i ON i.product_id = p.id
         LEFT JOIN product_metrics m ON m.product_id = p.id
        ORDER BY p.id`,
    )
    .all();

const replacePending = db.transaction((rows) => {
  db.prepare("DELETE FROM price_recommendations WHERE status = 'pending'").run();
  const insert = db.prepare(
    `INSERT INTO price_recommendations (product_id, original_price, recommended_price,
       change_pct, expected_units_original, expected_units_recommended,
       expected_profit_original, expected_profit_recommended, elasticity, reason)
     VALUES (@id, @original_price, @recommended_price, @change_pct, @expected_units_original,
       @expected_units_recommended, @expected_profit_original, @expected_profit_recommended,
       @elasticity, @reason)`,
  );
  rows.forEach((row) => insert.run(row));
});

const list = ({ status, page, limit }) => {
  const where = 'WHERE (@status IS NULL OR r.status = @status)';
  const params = { status: status ?? null, limit, offset: (page - 1) * limit };
  const rows = db
    .prepare(
      `SELECT r.*, p.sku, p.name, p.cost_price, p.current_price, p.min_margin_pct,
              m.trend_label, m.stock_status,
              (SELECT SUM(f.predicted_units) FROM forecasts f WHERE f.product_id = p.id)
                AS demand_30
         FROM price_recommendations r
         JOIN products p ON p.id = r.product_id
         LEFT JOIN product_metrics m ON m.product_id = p.id
         ${where} ORDER BY r.id DESC LIMIT @limit OFFSET @offset`,
    )
    .all(params);
  const total = db
    .prepare(`SELECT COUNT(*) AS n FROM price_recommendations r ${where}`)
    .get(params).n;
  return { rows, total };
};

const find = (id) =>
  db
    .prepare(
      `SELECT r.*, p.current_price, p.cost_price, p.min_margin_pct
         FROM price_recommendations r JOIN products p ON p.id = r.product_id WHERE r.id = ?`,
    )
    .get(id);

const approve = db.transaction((rec, note) => {
  db.prepare('UPDATE products SET current_price = ? WHERE id = ?').run(
    rec.recommended_price,
    rec.product_id,
  );
  db.prepare(
    `INSERT INTO price_history (product_id, old_price, new_price, source)
     VALUES (?, ?, ?, 'recommendation')`,
  ).run(rec.product_id, rec.current_price, rec.recommended_price);
  db.prepare(
    "UPDATE price_recommendations SET status = 'approved', manager_note = ? WHERE id = ?",
  ).run(note, rec.id);
});

const reject = (id, note) =>
  db
    .prepare("UPDATE price_recommendations SET status = 'rejected', manager_note = ? WHERE id = ?")
    .run(note, id);

const history = (productId, { page, limit }) => ({
  rows: db
    .prepare('SELECT * FROM price_history WHERE product_id = ? ORDER BY id DESC LIMIT ? OFFSET ?')
    .all(productId, limit, (page - 1) * limit),
  total: db.prepare('SELECT COUNT(*) AS n FROM price_history WHERE product_id = ?').get(productId)
    .n,
});

// Everything the assistant needs to explain one recommendation, already rounded.
const facts = (productId, id) =>
  db
    .prepare(
      `SELECT p.name, p.sku, p.category, r.status, r.original_price, r.recommended_price,
              r.change_pct, ROUND(r.expected_profit_original) AS expected_profit_original,
              ROUND(r.expected_profit_recommended) AS expected_profit_recommended,
              r.elasticity, r.reason, p.cost_price, p.min_margin_pct, m.trend_label,
              m.growth_pct AS demand_growth_pct, m.stock_status,
              ROUND(m.days_of_stock, 1) AS days_of_stock
         FROM price_recommendations r JOIN products p ON p.id = r.product_id
         LEFT JOIN product_metrics m ON m.product_id = p.id
        WHERE r.id = ? AND p.id = ?`,
    )
    .get(id, productId);

const decisions = (id) =>
  db
    .prepare(
      `SELECT r.id, p.name, p.sku, r.status, r.original_price, r.recommended_price, r.reason,
              r.manager_note
         FROM price_recommendations r JOIN products p ON p.id = r.product_id
        WHERE r.status != 'pending' AND (@id IS NULL OR r.id = @id) ORDER BY r.id`,
    )
    .all({ id: id ?? null });

module.exports = {
  inputs,
  replacePending,
  list,
  find,
  approve,
  reject,
  history,
  facts,
  decisions,
};
