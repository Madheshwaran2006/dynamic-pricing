process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';

const jwt = require('jsonwebtoken');
const request = require('supertest');
require('../src/db/seed');
const app = require('../src/app');
const db = require('../src/db');

const auth = { Authorization: `Bearer ${jwt.sign({ id: 1, role: 'analyst' }, 'test-secret')}` };
const get = (url) => request(app).get(`/api${url}`).set(auth);
const binary = (res, done) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => done(null, Buffer.concat(chunks)));
};

beforeAll(() => {
  const sale = db.prepare(
    'INSERT INTO sales (product_id, date, units_sold, unit_price) VALUES (1, ?, ?, 2000)',
  );
  sale.run('2026-10-15', 5); // previous 30 days
  sale.run('2026-11-30', 10);
  db.prepare("UPDATE products SET name = '=HYPERLINK(1)' WHERE id = 1").run();
});

test('summary compares with the previous window', async () => {
  const { data } = (await get('/dashboard/summary?days=30')).body;
  expect(data).toMatchObject({
    revenue: 20000,
    revenue_change_pct: 100,
    units: 10,
    avg_margin_pct: 40,
  });
});

test('top products, category and trend', async () => {
  expect((await get('/dashboard/top-products')).body.data[0].revenue).toBe(20000);
  const category = (await get('/dashboard/category')).body.data;
  expect(category.monthly.map((m) => m.month)).toEqual(['2026-10', '2026-11']);
  const trend = (await get('/dashboard/demand-trend?category=Electronics')).body.data;
  expect(trend).toHaveLength(1);
});

test('CSV filters by date, totals and neutralises formulas', async () => {
  const res = await get('/reports/sales?from=2026-11-01&format=csv');
  expect(res.headers['content-disposition']).toContain('sales_report.csv');
  expect(res.text.charCodeAt(0)).toBe(0xfeff);
  expect(res.text.slice(1, 4)).toBe('SKU');
  expect(res.text).toContain("'=HYPERLINK(1)");
  expect(res.text).toContain('Total,,10,20000,8000');
});

test.each(['sales', 'pricing', 'inventory'])('%s report builds PDF and XLSX', async (type) => {
  const pdf = await get(`/reports/${type}?format=pdf`).buffer().parse(binary);
  expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF');
  const xlsx = await get(`/reports/${type}?format=xlsx`).buffer().parse(binary);
  expect(xlsx.body.subarray(0, 2).toString()).toBe('PK');
});

test('rejects unknown report types and formats', async () => {
  expect((await get('/reports/secrets')).status).toBe(400);
  expect((await get('/reports/sales?format=exe')).status).toBe(400);
});
