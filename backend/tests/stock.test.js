process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';

const jwt = require('jsonwebtoken');
const request = require('supertest');
require('../src/db/seed');
const app = require('../src/app');
const db = require('../src/db');

const auth = { Authorization: `Bearer ${jwt.sign({ id: 1, role: 'admin' }, 'test-secret')}` };
const upload = (units, adjust, date = '2026-11-01') => {
  const req = request(app).post('/api/sales/upload').set(auth);
  req.field('replace', '1');
  if (adjust) req.field('adjust_stock', '1');
  const csv = `date,sku,units_sold,unit_price\n${date},ELE-001,${units},1999`;
  return req.attach('file', Buffer.from(csv), 'sales.csv');
};
const stock = () => db.prepare('SELECT stock_qty AS q FROM inventory WHERE product_id = 1').get().q;

test('old history leaves stock alone', async () => {
  await upload(9, false, '2025-01-01');
  expect(stock()).toBe(40);
});

test('stock is reduced once, and corrections adjust only the difference', async () => {
  const first = await upload(10, true);
  expect(first.body.data.stock_changes).toMatchObject([{ before: 40, after: 30, shortfall: 0 }]);
  await upload(10, true);
  expect(stock()).toBe(30);
  await upload(10, false); // re-upload without the box must not forget what was subtracted
  await upload(10, true);
  expect(stock()).toBe(30);
  await upload(12, true);
  expect(stock()).toBe(28);
  await upload(7, true);
  expect(stock()).toBe(33);
});

test('selling more than the recorded stock stops at zero and warns', async () => {
  const res = await upload(50, true, '2026-11-02');
  expect(res.body.data.stock_changes[0]).toMatchObject({ after: 0, shortfall: 17 });
});

test('plan orders forecast demand plus 20% safety stock, minus stock', async () => {
  db.prepare('UPDATE inventory SET stock_qty = 30 WHERE product_id = 1').run();
  db.prepare(
    "INSERT INTO forecasts (product_id, forecast_date, predicted_units) VALUES (1,'2026-12-01',80)",
  ).run();
  const { data } = (await request(app).get('/api/inventory/plan').set(auth)).body;
  expect(data.items[0]).toMatchObject({ sku: 'ELE-001', expected_demand: 80, order_qty: 66 });
  expect(data.items.at(-1).order_qty).toBeNull();
});
