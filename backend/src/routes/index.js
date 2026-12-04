const router = require('express').Router();
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.get('/health', (req, res) => res.json({ data: { status: 'ok' } }));
router.use('/auth', require('./auth'));

// Everything mounted below this line needs a valid token.
router.use(requireAuth);
router.use('/products', require('./products'));
router.use('/sales', require('./sales'));
router.use('/analysis', require('./analysis'));
router.use('/pricing', require('./pricing'));
router.use('/dashboard', require('./dashboard'));
router.use('/reports', require('./reports'));
router.use('/ai', require('./ai'));
router.get('/inventory/status', require('../controllers/productController').inventoryStatus);
router.get(
  '/inventory/plan',
  validate(z.object({ safety_pct: z.coerce.number().int().min(0).max(200).default(20) }), 'query'),
  require('../controllers/productController').nextMonthPlan,
);

module.exports = router;
