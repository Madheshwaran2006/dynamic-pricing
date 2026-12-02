const service = require('../services/aiService');
const asyncHandler = require('../utils/asyncHandler');

const send = (fn) => asyncHandler(async (req, res) => res.json({ data: await fn(req) }));

module.exports = {
  status: send(() => service.status()),
  chat: send((req) => service.chat(req.valid.body, req.headers.authorization)),
  explain: send((req) => service.explain(req.valid.params.id)),
  reindex: send(() => service.reindex()),
};
