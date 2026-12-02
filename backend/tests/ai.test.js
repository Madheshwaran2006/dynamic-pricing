process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';

const jwt = require('jsonwebtoken');
const request = require('supertest');
require('../src/db/seed');
const app = require('../src/app');

const auth = { Authorization: `Bearer ${jwt.sign({ id: 1, role: 'analyst' }, 'test-secret')}` };

beforeAll(() => jest.spyOn(global, 'fetch').mockRejectedValue(new Error('ECONNREFUSED')));

test('an offline assistant is reported clearly', async () => {
  const status = await request(app).get('/api/ai/status').set(auth);
  expect(status.body.data.online).toBe(false);
  const chat = await request(app).post('/api/ai/chat').set(auth).send({ question: 'hi' });
  expect(chat.status).toBe(503);
  expect(chat.body.error).toEqual({ code: 'AI_OFFLINE', message: 'AI assistant offline' });
});

test('reports still download when the assistant is offline', async () => {
  const res = await request(app).get('/api/reports/inventory?format=pdf&summary=1').set(auth);
  expect(res.status).toBe(200);
});

test('only admins can reindex', async () => {
  expect((await request(app).post('/api/ai/reindex').set(auth)).status).toBe(403);
});
