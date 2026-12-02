const service = require('../services/analysisService');
const asyncHandler = require('../utils/asyncHandler');

module.exports = {
  run: asyncHandler(async (req, res) => res.json({ data: await service.run() })),
  trends: (req, res) => res.json({ data: service.trends(req.valid.params.productId) }),
  declining: (req, res) => res.json({ data: service.declining() }),
  evaluation: (req, res) => res.json({ data: service.evaluation() }),
};
