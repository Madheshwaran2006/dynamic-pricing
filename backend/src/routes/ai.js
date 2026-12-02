const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const controller = require('../controllers/aiController');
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

router.get('/status', controller.status);
router.post('/chat', limiter, validate(chatSchema), controller.chat);
router.post('/explain/:id', limiter, validate(idSchema, 'params'), controller.explain);
router.post('/reindex', requireRole(), controller.reindex);

module.exports = router;
