const router = require('express').Router();
const { z } = require('zod');
const service = require('../services/reportService');
const validate = require('../middleware/validate');

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const typeParam = validate(z.object({ type: z.enum(service.TYPES) }), 'params');
const rangeFields = { from: date.optional(), to: date.optional() };

router.get(
  '/:type/summary',
  typeParam,
  validate(z.object(rangeFields), 'query'),
  async (req, res, next) => {
    try {
      res.json({ data: await service.summarise(req.valid.params.type, req.valid.query) });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  '/:type',
  typeParam,
  validate(
    z.object({
      ...rangeFields,
      summary: z.enum(['0', '1']).default('0').transform((v) => v === '1'),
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
