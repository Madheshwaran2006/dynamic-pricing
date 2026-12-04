const service = require('../services/productService');

// Services are synchronous, so Express passes thrown errors to the error handler.
const list = (req, res) => res.json(service.list(req.valid.query));
const get = (req, res) => res.json({ data: service.get(req.valid.params.id) });
const create = (req, res) => res.status(201).json({ data: service.create(req.valid.body) });
const update = (req, res) =>
  res.json({ data: service.update(req.valid.params.id, req.valid.body) });
const updateStock = (req, res) =>
  res.json({ data: service.updateStock(req.valid.params.id, req.valid.body) });
const remove = (req, res) => {
  service.remove(req.valid.params.id, req.query.delete_sales === '1');
  res.status(204).end();
};
const inventoryStatus = (req, res) => res.json({ data: service.inventoryStatus() });

const nextMonthPlan = (req, res) => res.json({ data: service.nextMonthPlan(req.valid.query) });

module.exports = {
  nextMonthPlan,
  list,
  get,
  create,
  update,
  updateStock,
  remove,
  inventoryStatus,
};
