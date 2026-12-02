const router = require('express').Router();
const { z } = require('zod');
const controller = require('../controllers/reportController');
const { TYPES } = require('../services/reportService');
const validate = require('../middleware/validate');

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const typeParam = validate(z.object({ type: z.enum(TYPES) }), 'params');
const rangeFields = { from: date.optional(), to: date.optional() };

router.get(
  '/:type/summary',
  typeParam,
  validate(z.object(rangeFields), 'query'),
  controller.summary,
);
router.get(
  '/:type',
  typeParam,
  validate(
    z.object({
      ...rangeFields,
      format: z.enum(['csv', 'xlsx', 'pdf']).default('csv'),
      summary: z
        .enum(['0', '1'])
        .default('0')
        .transform((v) => v === '1'),
    }),
    'query',
  ),
  controller.download,
);

module.exports = router;
