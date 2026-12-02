process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';

const jwt = require('jsonwebtoken');
const request = require('supertest');
require('../src/db/seed');
const app = require('../src/app');
const db = require('../src/db');

const as = (role) => ({ Authorization: `Bearer ${jwt.sign({ id: 1, role }, 'test-secret')}` });
const run = (role = 'manager') => request(app).post('/api/analysis/run').set(as(role));
const get = (url) => request(app).get(`/api/analysis${url}`).set(as('analyst'));

const scores = { wape_model: 20, wape_baseline: 30, mae: 1, rmse: 2, coverage: 70, wape_used: 20 };
const replies = {
  '/forecast/train': {
    model_version: 'v1',
    trained_at: '2026-12-03T10:00:00',
    overall: scores,
    feature_importance: [{ feature: 'lag_7', importance: 100 }],
    holdout_start: '2026-11-03',
    holdout_end: '2026-12-02',
    products: [{ product_id: 1, model_used: 'lightgbm', ...scores }],
  },
  '/analyze': {
    products: [
      {
        product_id: 1,
        growth_pct: -30,
        trend_label: 'Declining',
        severity: 'serious',
        action: 'Mark down',
        elasticity: -1.5,
      },
    ],
  },
  '/forecast/predict': {
    forecasts: [
      { product_id: 1, days: [{ date: '2026-12-03', p10: 1, p50: 2, p90: 4, baseline: 3 }] },
    ],
  },
};

afterEach(() => jest.restoreAllMocks());

test('nothing to analyse without sales, and analysts cannot run it', async () => {
  expect((await run()).body.error.code).toBe('NO_SALES');
  expect((await run('analyst')).status).toBe(403);
  expect((await get('/evaluation')).body.data).toBeNull();
});

test('run stores forecasts, metrics and the model run', async () => {
  db.prepare(
    "INSERT INTO sales (product_id, date, units_sold, unit_price) VALUES (1,'2026-12-02',4,1999)",
  ).run();
  jest.spyOn(global, 'fetch').mockImplementation(async (url) => ({
    ok: true,
    json: async () => replies[new URL(url).pathname],
  }));
  expect((await run()).body.data).toMatchObject({ model_version: 'v1', declining: 1 });

  const trends = (await get('/trends/1')).body.data;
  expect(trends.forecast).toEqual([{ date: '2026-12-03', p50: 2, p10: 1, p90: 4, baseline: 3 }]);
  expect(trends.metrics).toMatchObject({ days_of_stock: 20, stock_status: 'Healthy' });
  expect((await get('/declining')).body.data[0]).toMatchObject({ severity: 'serious' });
  const evaluation = (await get('/evaluation')).body.data;
  expect(evaluation.products[0].model_used).toBe('lightgbm');
  expect(evaluation.elasticity[0].elasticity).toBe(-1.5);
});

test('unknown product is 404', async () => {
  expect((await get('/trends/999')).status).toBe(404);
});
