process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';

const jwt = require('jsonwebtoken');
const request = require('supertest');
require('../src/db/seed');
const app = require('../src/app');
const db = require('../src/db');

const as = (role) => ({ Authorization: `Bearer ${jwt.sign({ id: 1, role }, 'test-secret')}` });
const upload = (text, name = 'sales.csv', role = 'admin') =>
  request(app)
    .post('/api/sales/upload')
    .set(as(role))
    .field('replace', '1')
    .attach('file', Buffer.from(text), name);
const header = 'date,sku,units_sold,unit_price';

afterEach(() => jest.restoreAllMocks());

test('imports valid rows and reports each bad one', async () => {
  const res = await upload(
    [
      header,
      '2026-01-01,ELE-001,5,1999',
      '2026-02-30,ELE-001,5,1999',
      '2026-01-02,NOPE,5,1999',
      '2026-01-03,ELE-001,-1,0',
      '2026-01-01,ELE-001,9,1999',
    ].join('\n'),
  );
  expect(res.body.data).toMatchObject({ total_rows: 5, imported: 1, failed: 4, replaced: 0 });
  expect(res.body.data.errors.map((e) => e.row)).toEqual([3, 4, 5, 6]);
});

test('re-uploading a day replaces it', async () => {
  const res = await upload(`${header}\n2026-01-01,ELE-001,8,1899`);
  expect(res.body.data.replaced).toBe(1);
  const list = await request(app).get('/api/sales?product_id=1').set(as('analyst'));
  expect(list.body.meta.total).toBe(1);
  expect(list.body.data[0].units_sold).toBe(8);
});

test('rejects wrong columns, wrong type, large files and non-admins', async () => {
  expect((await upload('a,b\n1,2')).body.error.message).toMatch(/Missing column/);
  expect((await upload(header, 'sales.txt')).status).toBe(400);
  expect((await upload('x'.repeat(5 * 1024 * 1024 + 1))).status).toBe(413);
  expect((await upload(header, 'sales.csv', 'analyst')).status).toBe(403);
});

test('generate replaces sales and stores true elasticity', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      sales: [{ product_id: 1, date: '2026-03-01', units_sold: 3, unit_price: 1999 }],
      products: [{ product_id: 1, true_elasticity: -1.8, declining: false }],
    }),
  });
  const res = await request(app).post('/api/sales/generate').set(as('admin')).send({});
  expect(res.body.data.rows).toBe(1);
  expect(db.prepare('SELECT true_elasticity AS e FROM products WHERE id = 1').get().e).toBe(-1.8);
});

test('generate reports an offline ML service', async () => {
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));
  const res = await request(app).post('/api/sales/generate').set(as('admin')).send({});
  expect(res.status).toBe(503);
  expect(res.body.error.code).toBe('ML_UNAVAILABLE');
});
