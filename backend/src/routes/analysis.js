const router = require('express').Router();
const { z } = require('zod');
const service = require('../services/analysisService');
const validate = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');

const idSchema = z.object({ productId: z.coerce.number().int().positive() });

router.post('/run', requireRole('manager'), async (req, res, next) => {
  try {
    res.json({ data: await service.run() });
  } catch (err) {
    next(err);
  }
});
router.get('/trends/:productId', validate(idSchema, 'params'), (req, res) =>
  res.json({ data: service.trends(req.valid.params.productId) }),
);
router.get('/declining', (req, res) => res.json({ data: service.declining() }));
router.get('/evaluation', (req, res) => res.json({ data: service.evaluation() }));

module.exports = router;
