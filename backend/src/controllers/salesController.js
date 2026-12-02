const service = require('../services/salesService');
const AppError = require('../utils/AppError');

async function generate(req, res, next) {
  try {
    res.status(201).json({ data: await service.generate(req.valid.body) });
  } catch (err) {
    next(err);
  }
}

function upload(req, res) {
  if (!req.file) throw new AppError(400, 'NO_FILE', 'Attach a CSV file in the "file" field');
  res.json({ data: service.importCsv(req.file.buffer) });
}

const list = (req, res) => res.json(service.list(req.valid.query));
const daily = (req, res) => res.json({ data: service.daily(req.valid.query) });
const template = (req, res) =>
  res
    .attachment('sales_template.csv')
    .type('text/csv')
    .send(`${service.COLUMNS.join(',')}\n`);

module.exports = { generate, upload, list, daily, template };
