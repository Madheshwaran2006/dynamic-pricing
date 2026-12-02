process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');
require('../src/db/seed');
const app = require('../src/app');

const login = (password) =>
  request(app).post('/api/auth/login').send({ email: 'admin@pricing.local', password });

test('seeded admin can log in and read their profile', async () => {
  const res = await login('Admin@123');
  expect(res.status).toBe(200);
  const me = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${res.body.data.token}`);
  expect(me.body.data.role).toBe('admin');
});

test('wrong password is rejected', async () => {
  const res = await login('nope');
  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
});

test('invalid body returns field errors', async () => {
  const res = await request(app).post('/api/auth/login').send({ email: 'x' });
  expect(res.status).toBe(400);
  expect(res.body.error.details.email).toBeDefined();
});

test('protected routes require a token', async () => {
  const res = await request(app).get('/api/products');
  expect(res.status).toBe(401);
});
