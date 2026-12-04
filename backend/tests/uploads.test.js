process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';

const jwt = require('jsonwebtoken');
const request = require('supertest');
require('../src/db/seed');
const app = require('../src/app');

const auth = { Authorization: `Bearer ${jwt.sign({ id: 1, role: 'admin' }, 'test-secret')}` };
const get = (url) => request(app).get(`/api/sales${url}`).set(auth);
const upload = (name, lines) =>
  request(app)
    .post('/api/sales/upload')
    .set(auth)
    .field('replace', '1')
    .attach('file', Buffer.from(['date,sku,units_sold,unit_price', ...lines].join('\n')), name);

test('each upload is kept even after a later file replaces its rows', async () => {
  await upload('october.csv', ['2026-10-01,ELE-001,5,1999', '2026-10-02,NOPE,1,1']);
  await upload('correction.csv', ['2026-10-01,ELE-001,8,1999']);

  const history = (await get('/uploads')).body.data;
  expect(history.map((u) => u.filename)).toEqual(['correction.csv', 'october.csv']);
  expect(history[1]).toMatchObject({
    units: 5,
    imported: 1,
    failed: 1,
    uploaded_by: 'admin@pricing.local',
  });

  const old = (await get(`/uploads/${history[1].id}`)).body.data;
  expect(old.rows[0].units_sold).toBe(5);
  expect(old.products[0]).toMatchObject({ sku: 'ELE-001', units: 5 });
  expect((await get('/months')).body.data).toEqual([{ month: '2026-10', units: 8 }]);
  expect((await get('/uploads/999')).status).toBe(404);
});
