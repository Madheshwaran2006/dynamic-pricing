const router = require('express').Router();
const { z } = require('zod');
const service = require('../services/dashboardService');
const validate = require('../middleware/validate');

const query = validate(
  z.object({
    days: z.coerce.number().int().min(1).max(730).default(30),
    category: z.string().trim().max(100).optional(),
  }),
  'query',
);
const send = (fn) => (req, res) => res.json({ data: fn(req.valid.query) });

router.get('/summary', query, send(service.summary));
router.get('/top-products', query, send(service.topProducts));
router.get('/category', query, send(service.category));
router.get('/demand-trend', query, send(service.demandTrend));

module.exports = router;
