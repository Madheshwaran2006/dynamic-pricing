const router = require('express').Router();
const { z } = require('zod');
const controller = require('../controllers/pricingController');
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

router.post('/run', manager, controller.run);
router.get('/recommendations', listQuery, controller.list);
router.post('/recommendations/:id/approve', manager, idParam, noteBody, controller.approve);
router.post('/recommendations/:id/reject', manager, idParam, noteBody, controller.reject);
router.get(
  '/history/:productId',
  validate(z.object({ productId: id }), 'params'),
  validate(
    z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(100),
    }),
    'query',
  ),
  controller.history,
);

module.exports = router;
