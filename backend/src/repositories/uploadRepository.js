const db = require('../db');

const create = (upload, rows) => {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO sales_uploads (filename, uploaded_by, total_rows, imported, replaced, failed,
         adjusted_stock, stock_changes, errors)
       VALUES (@filename, @uploaded_by, @total_rows, @imported, @replaced, @failed,
         @adjusted_stock, @stock_changes, @errors)`,
    )
    .run(upload);
  const insert = db.prepare(
    `INSERT INTO sales_upload_rows (upload_id, sku, name, date, units_sold, unit_price)
     SELECT ?, sku, name, ?, ?, ? FROM products WHERE id = ?`,
  );
  for (const r of rows) {
    insert.run(lastInsertRowid, r.date, r.units_sold, r.unit_price, r.product_id);
  }
  return Number(lastInsertRowid);
};

const SELECT = `
  SELECT u.id, u.filename, u.uploaded_by, u.uploaded_at, u.total_rows, u.imported, u.replaced,
         u.failed, u.adjusted_stock, u.stock_changes, u.errors,
         MIN(r.date) AS first_date, MAX(r.date) AS last_date,
         COALESCE(SUM(r.units_sold), 0) AS units,
         COALESCE(SUM(r.units_sold * r.unit_price), 0) AS revenue
    FROM sales_uploads u LEFT JOIN sales_upload_rows r ON r.upload_id = u.id`;

const list = () => db.prepare(`${SELECT} GROUP BY u.id ORDER BY u.id DESC LIMIT 100`).all();
const find = (id) => db.prepare(`${SELECT} WHERE u.id = ? GROUP BY u.id`).get(id);

const productTotals = (id) =>
  db
    .prepare(
      `SELECT sku, name, SUM(units_sold) AS units, SUM(units_sold * unit_price) AS revenue
         FROM sales_upload_rows WHERE upload_id = ? GROUP BY sku, name ORDER BY units DESC`,
    )
    .all(id);

const rows = (id, { page, limit }) =>
  db
    .prepare(
      `SELECT id, date, sku, name, units_sold, unit_price FROM sales_upload_rows
        WHERE upload_id = ? ORDER BY date, sku LIMIT ? OFFSET ?`,
    )
    .all(id, limit, (page - 1) * limit);

module.exports = { create, list, find, productTotals, rows };
