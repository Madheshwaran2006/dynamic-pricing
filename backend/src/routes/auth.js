const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const controller = require('../controllers/authController');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  handler: (req, res) =>
    res
      .status(429)
      .json({ error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } }),
});

router.post('/login', limiter, validate(loginSchema), controller.login);
router.get('/me', requireAuth, controller.me);

module.exports = router;
