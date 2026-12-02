const service = require('../services/reportService');
const asyncHandler = require('../utils/asyncHandler');

module.exports = {
  summary: asyncHandler(async (req, res) =>
    res.json({ data: await service.summarise(req.valid.params.type, req.valid.query) }),
  ),
  download: asyncHandler(async (req, res) => {
    const file = await service.generate(req.valid.params.type, req.valid.query);
    res.attachment(file.filename).type(file.contentType).send(file.body);
  }),
};
