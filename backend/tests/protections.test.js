process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';

const jwt = require('jsonwebtoken');
const request = require('supertest');
require('../src/db/seed');
const app = require('../src/app');
const db = require('../src/db');

const auth = { Authorization: `Bearer ${jwt.sign({ id: 1, role: 'admin' }, 'test-secret')}` };
const upload = (units, replace) => {
  const req = request(app).post('/api/sales/upload').set(auth).field('adjust_stock', '1');
  if (replace) req.field('replace', '1');
  const csv = `date,sku,units_sold,unit_price\n2026-11-01,ELE-001,${units},1999`;
  return req.attach('file', Buffer.from(csv), 'sales.csv');
};
const state = () => ({
  ...db.prepare('SELECT SUM(units_sold) AS sold FROM sales').get(),
  ...db.prepare('SELECT stock_qty AS stock FROM inventory WHERE product_id = 1').get(),
  ...db.prepare('SELECT COUNT(*) AS uploads FROM sales_uploads').get(),
});

test('overwriting existing days needs confirmation and changes nothing without it', async () => {
  expect((await upload(10)).status).toBe(200);
  const blocked = await upload(4);
  expect(blocked.status).toBe(409);
  expect(blocked.body.error.details).toEqual({ existing: 1, changed: 1, total: 1 });
  expect(state()).toEqual({ sold: 10, stock: 30, uploads: 1 });
  await upload(4, true);
  expect(state()).toEqual({ sold: 4, stock: 36, uploads: 2 });
});

test('a product with sales is only deleted when asked for explicitly', async () => {
  const del = (query = '') => request(app).delete(`/api/products/1${query}`).set(auth);
  const blocked = await del();
  expect(blocked.body.error).toMatchObject({ code: 'HAS_SALES', details: { sales: 1 } });
  expect(state().sold).toBe(4);
  expect((await del('?delete_sales=1')).status).toBe(204);
});
