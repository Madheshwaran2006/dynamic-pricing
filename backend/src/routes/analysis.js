const router = require('express').Router();
const { z } = require('zod');
const controller = require('../controllers/analysisController');
const validate = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');

const idSchema = z.object({ productId: z.coerce.number().int().positive() });

router.post('/run', requireRole('manager'), controller.run);
router.get('/trends/:productId', validate(idSchema, 'params'), controller.trends);
router.get('/declining', controller.declining);
router.get('/evaluation', controller.evaluation);

module.exports = router;
