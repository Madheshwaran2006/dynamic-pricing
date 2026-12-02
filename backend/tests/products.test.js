process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';

const jwt = require('jsonwebtoken');
const request = require('supertest');
require('../src/db/seed');
const app = require('../src/app');
const db = require('../src/db');
const stockStatus = require('../src/services/stockStatus');

const as = (role) => ({ Authorization: `Bearer ${jwt.sign({ id: 1, role }, 'test-secret')}` });
const api = (method, url, role = 'admin') => request(app)[method](`/api${url}`).set(as(role));
const sample = {
  sku: 'TST-001',
  name: 'Test Item',
  category: 'Grocery',
  cost_price: 50,
  current_price: 99,
  stock_qty: 5,
};

test('list is paginated', async () => {
  const res = await api('get', '/products?limit=5&page=2');
  expect(res.body.data).toHaveLength(5);
  expect(res.body.meta.total).toBe(12);
});

test('create, update, stock and delete', async () => {
  const created = await api('post', '/products').send(sample);
  expect(created.status).toBe(201);
  const { id } = created.body.data;
  expect(created.body.data.stock_status).toBe('Low');

  const updated = await api('put', `/products/${id}`).send({ current_price: 109 });
  expect(updated.body.data.current_price).toBe(109);
  expect(updated.body.data.stock_qty).toBe(5);
  const history = db.prepare('SELECT * FROM price_history WHERE product_id = ?').all(id);
  expect(history).toMatchObject([{ old_price: 99, new_price: 109, source: 'manual' }]);

  const stocked = await api('patch', `/products/${id}/stock`).send({ stock_qty: 0 });
  expect(stocked.body.data.stock_status).toBe('Out of stock');

  expect((await api('delete', `/products/${id}`)).status).toBe(204);
  expect((await api('get', `/products/${id}`)).status).toBe(404);
});

test('rejects bad input and duplicate SKU', async () => {
  const bad = await api('post', '/products').send({ ...sample, cost_price: -1 });
  expect(bad.status).toBe(400);
  expect(bad.body.error.details.cost_price).toBeDefined();
  const dup = await api('post', '/products').send({ ...sample, sku: 'ELE-001' });
  expect(dup.status).toBe(409);
});

test('non-admins can read but not write', async () => {
  expect((await api('get', '/products', 'analyst')).status).toBe(200);
  expect((await api('post', '/products', 'analyst').send(sample)).status).toBe(403);
  expect((await api('delete', '/products/1', 'manager')).status).toBe(403);
});

test('inventory status uses 28-day sales, then product_metrics', async () => {
  const insert = db.prepare(
    'INSERT INTO sales (product_id, date, units_sold, unit_price) VALUES (1, ?, ?, 1999)',
  );
  insert.run('2026-11-01', 1000); // outside the 28-day window
  insert.run('2026-11-30', 140); // 5 per day, 40 in stock
  const first = async () => (await api('get', '/inventory/status')).body.data.items[0];
  expect(await first()).toMatchObject({ days_of_stock: 8, stock_status: 'Low' });

  db.prepare('INSERT INTO product_metrics (product_id, avg_daily_demand) VALUES (1, 0.5)').run();
  expect(await first()).toMatchObject({ days_of_stock: 80, stock_status: 'Overstock' });
});

test('status thresholds', () => {
  expect(stockStatus(14, 1, 20, true).stock_status).toBe('Healthy');
  expect(stockStatus(60, 1, 20, true).stock_status).toBe('Healthy');
  expect(stockStatus(10, 0, 20, true)).toEqual({ days_of_stock: null, stock_status: 'Overstock' });
  expect(stockStatus(100, null, 20, false).stock_status).toBe('Healthy');
});
