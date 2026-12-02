const router = require('express').Router();
const { z } = require('zod');
const service = require('../services/reportService');
const validate = require('../middleware/validate');

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

router.get(
  '/:type',
  validate(z.object({ type: z.enum(service.TYPES) }), 'params'),
  validate(
    z.object({
      from: date.optional(),
      to: date.optional(),
      format: z.enum(['csv', 'xlsx', 'pdf']).default('csv'),
    }),
    'query',
  ),
  async (req, res, next) => {
    try {
      const file = await service.generate(req.valid.params.type, req.valid.query);
      res.attachment(file.filename).type(file.contentType).send(file.body);
    } catch (err) {
      next(err);
    }
  },
);

module.exports = router;
