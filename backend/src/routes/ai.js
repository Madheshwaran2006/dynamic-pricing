const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const service = require('../services/aiService');
const validate = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');

const chatSchema = z.object({
  question: z.string().trim().min(1).max(1000),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(4000) }))
    .max(20)
    .default([]),
});
const idSchema = z.object({ id: z.coerce.number().int().positive() });
const limiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  handler: (req, res) =>
    res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Please wait a moment' } }),
});

const send = (fn) => async (req, res, next) => {
  try {
    res.json({ data: await fn(req) });
  } catch (err) {
    next(err);
  }
};

router.get('/status', send(() => service.status()));
router.post(
  '/chat',
  limiter,
  validate(chatSchema),
  send((req) => service.chat(req.valid.body, req.headers.authorization)),
);
router.post(
  '/explain/:id',
  limiter,
  validate(idSchema, 'params'),
  send((req) => service.explain(req.valid.params.id)),
);
router.post('/reindex', requireRole(), send(() => service.reindex()));

module.exports = router;
