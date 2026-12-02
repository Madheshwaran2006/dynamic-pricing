process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';

const jwt = require('jsonwebtoken');
const request = require('supertest');
require('../src/db/seed');
const app = require('../src/app');
const db = require('../src/db');

const as = (role) => ({ Authorization: `Bearer ${jwt.sign({ id: 1, role }, 'test-secret')}` });
const post = (url, role = 'manager', body = {}) =>
  request(app).post(`/api/pricing${url}`).set(as(role)).send(body);
const price = (id) => db.prepare('SELECT current_price AS p FROM products WHERE id = ?').get(id).p;
const result = (id, original, recommended) => ({
  id,
  original_price: original,
  recommended_price: recommended,
  change_pct: 7.5,
  expected_units_original: 10,
  expected_units_recommended: 9,
  expected_profit_original: 100,
  expected_profit_recommended: 120,
  elasticity: -1.4,
  reason: 'test',
});

beforeAll(() => {
  for (const id of [1, 2]) {
    db.prepare(
      `INSERT INTO product_metrics (product_id, elasticity, updated_at)
       VALUES (?, -1.4, '2026-01-01 00:00:00')`,
    ).run(id);
    db.prepare(
      "INSERT INTO forecasts (product_id, forecast_date, predicted_units) VALUES (?, 'd', 30)",
    ).run(id);
  }
  jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => ({
    ok: true,
    json: async () => ({
      results: JSON.parse(options.body).products.map((p) =>
        result(p.id, p.current_price, p.current_price + 150),
      ),
    }),
  }));
});

const pendingFor = async (productId) => {
  const res = await request(app)
    .get('/api/pricing/recommendations?status=pending')
    .set(as('analyst'));
  return res.body.data.find((r) => r.product_id === productId);
};

test('run, approve updates price and history, only once', async () => {
  const run = await post('/run');
  expect(run.body.data.created).toBe(2);
  expect(run.body.data.skipped).toHaveLength(10);
  const rec = await pendingFor(1);

  expect((await post(`/recommendations/${rec.id}/approve`, 'analyst')).status).toBe(403);
  const approved = await post(`/recommendations/${rec.id}/approve`, 'manager', { note: 'ok' });
  expect(approved.body.data).toMatchObject({ status: 'approved', manager_note: 'ok' });
  expect(price(1)).toBe(2149);
  const history = await request(app).get('/api/pricing/history/1').set(as('analyst'));
  expect(history.body.data).toMatchObject([
    { old_price: 1999, new_price: 2149, source: 'recommendation' },
  ]);
  expect((await post(`/recommendations/${rec.id}/approve`)).status).toBe(409);
});

test('reject keeps the price', async () => {
  const rec = await pendingFor(2);
  const res = await post(`/recommendations/${rec.id}/reject`);
  expect(res.body.data.status).toBe('rejected');
  expect(price(2)).toBe(2999);
});

test('a changed price is not repriced from an old forecast', async () => {
  const run = await post('/run');
  expect(run.body.data.skipped.find((s) => s.product_id === 1).reason).toMatch(/Retrain/);
});

test('stale recommendation cannot be approved', async () => {
  const rec = await pendingFor(2);
  db.prepare('UPDATE products SET current_price = 2500 WHERE id = 2').run();
  const res = await post(`/recommendations/${rec.id}/approve`);
  expect(res.body.error.code).toBe('STALE_RECOMMENDATION');
  expect(price(2)).toBe(2500);
});
