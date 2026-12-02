const router = require('express').Router();
const { z } = require('zod');
const controller = require('../controllers/productController');
const validate = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');

const text = z.string().trim().min(1).max(100);
const price = z.number().positive().max(10_000_000);
const quantity = z.number().int().min(0).max(10_000_000);

const fields = {
  sku: text,
  name: text,
  category: text,
  brand: z.string().trim().max(100).nullable(),
  cost_price: price,
  current_price: price,
  min_margin_pct: z.number().min(0).max(500),
  stock_qty: quantity,
  reorder_level: quantity,
};

const createSchema = z.object({
  ...fields,
  brand: fields.brand.default(null),
  min_margin_pct: fields.min_margin_pct.default(15),
  stock_qty: quantity.default(0),
  reorder_level: quantity.default(20),
});
// Built from fields without defaults, so a partial update never resets a value.
const updateSchema = z.object(fields).partial();
const stockSchema = z.object({ stock_qty: quantity, reorder_level: quantity.optional() });
const idSchema = z.object({ id: z.coerce.number().int().positive() });
const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
});

const id = validate(idSchema, 'params');
const admin = requireRole();

router.get('/', validate(listSchema, 'query'), controller.list);
router.post('/', admin, validate(createSchema), controller.create);
router.get('/:id', id, controller.get);
router.put('/:id', admin, id, validate(updateSchema), controller.update);
router.delete('/:id', admin, id, controller.remove);
router.patch('/:id/stock', admin, id, validate(stockSchema), controller.updateStock);

module.exports = router;
