const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');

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

module.exports = router;
