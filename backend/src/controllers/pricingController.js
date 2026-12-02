const service = require('../services/pricingService');
const asyncHandler = require('../utils/asyncHandler');

const decide = (action) => (req, res) =>
  res.json({ data: service[action](req.valid.params.id, req.valid.body.note || null) });

module.exports = {
  run: asyncHandler(async (req, res) => res.json({ data: await service.run() })),
  list: (req, res) => res.json(service.list(req.valid.query)),
  approve: decide('approve'),
  reject: decide('reject'),
  history: (req, res) => res.json(service.history(req.valid.params.productId, req.valid.query)),
};
