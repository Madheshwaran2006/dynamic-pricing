const service = require('../services/salesService');
const AppError = require('../utils/AppError');
const users = require('../repositories/userRepository');

async function generate(req, res, next) {
  try {
    res.status(201).json({ data: await service.generate(req.valid.body) });
  } catch (err) {
    next(err);
  }
}

function upload(req, res) {
  if (!req.file) throw new AppError(400, 'NO_FILE', 'Attach a CSV file in the "file" field');
  res.json({
    data: service.importCsv(req.file.buffer, req.body.adjust_stock === '1', {
      filename: req.file.originalname.slice(0, 200),
      replace: req.body.replace === '1',
      user: users.findById(req.user.id)?.email ?? null,
    }),
  });
}

const list = (req, res) => res.json(service.list(req.valid.query));
const daily = (req, res) => res.json({ data: service.daily(req.valid.query) });
const template = (req, res) =>
  res
    .attachment('sales_template.csv')
    .type('text/csv')
    .send(`${service.COLUMNS.join(',')}\n`);

const months = (req, res) => res.json({ data: service.months() });
const uploads = (req, res) => res.json({ data: service.uploadHistory() });
const upload_ = (req, res) => res.json(service.uploadDetail(req.valid.params.id, req.valid.query));

module.exports = {
  months,
  uploads,
  uploadDetail: upload_,
  generate,
  upload,
  list,
  daily,
  template,
};
