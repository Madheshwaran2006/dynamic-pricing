const router = require('express').Router();
const { z } = require('zod');
const service = require('../services/pricingService');
const validate = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');

const id = z.coerce.number().int().positive();
const idParam = validate(z.object({ id }), 'params');
const noteBody = validate(z.object({ note: z.string().trim().max(500).optional() }));
const listQuery = validate(
  z.object({
    status: z.enum(['pending', 'approved', 'rejected']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(100),
  }),
  'query',
);
const manager = requireRole('manager');

router.post('/run', manager, async (req, res, next) => {
  try {
    res.json({ data: await service.run() });
  } catch (err) {
    next(err);
  }
});
router.get('/recommendations', listQuery, (req, res) => res.json(service.list(req.valid.query)));
for (const action of ['approve', 'reject']) {
  router.post(`/recommendations/:id/${action}`, manager, idParam, noteBody, (req, res) =>
    res.json({ data: service[action](req.valid.params.id, req.valid.body.note || null) }),
  );
}
router.get('/history/:productId', validate(z.object({ productId: id }), 'params'), (req, res) =>
  res.json({ data: service.history(req.valid.params.productId) }),
);

module.exports = router;
