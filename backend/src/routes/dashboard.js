const router = require('express').Router();
const { z } = require('zod');
const controller = require('../controllers/dashboardController');
const validate = require('../middleware/validate');

const query = validate(
  z.object({
    days: z.coerce.number().int().min(1).max(730).default(30),
    category: z.string().trim().max(100).optional(),
  }),
  'query',
);
router.get('/summary', query, controller.summary);
router.get('/top-products', query, controller.topProducts);
router.get('/category', query, controller.category);
router.get('/demand-trend', query, controller.demandTrend);

module.exports = router;
