const { parse } = require('csv-parse/sync');
const db = require('../db');
const repo = require('../repositories/salesRepository');
const uploads = require('../repositories/uploadRepository');
const AppError = require('../utils/AppError');
const ml = require('./mlClient');

const COLUMNS = ['date', 'sku', 'units_sold', 'unit_price'];
const MAX_ERRORS = 100;

async function generate(options) {
  const products = repo.products();
  if (!products.length) throw new AppError(400, 'NO_PRODUCTS', 'Add products first');
  const result = await ml.post('/simulate', { ...options, products });
  repo.replaceAll(result.sales, result.products);
  return { ...repo.totals({}), products: result.products.length };
}

function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(text);
}

function readCsv(buffer) {
  let records;
  try {
    records = parse(buffer, {
      bom: true,
      trim: true,
      skip_empty_lines: true,
      relax_column_count: true,
    });
  } catch (err) {
    throw new AppError(400, 'INVALID_CSV', `Could not read the CSV: ${err.message}`);
  }
  const header = (records[0] || []).map((h) => h.toLowerCase());
  const missing = COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) {
    throw new AppError(400, 'INVALID_CSV', `Missing column(s): ${missing.join(', ')}`);
  }
  if (records.length < 2) throw new AppError(400, 'INVALID_CSV', 'The file has no data rows');
  return records
    .slice(1)
    .map((cells) => Object.fromEntries(COLUMNS.map((c) => [c, cells[header.indexOf(c)] ?? ''])));
}

function importCsv(
  buffer,
  adjustStock,
  { filename = 'upload.csv', user = null, replace = false } = {},
) {
  const records = readCsv(buffer);
  const ids = new Map(repo.products().map((p) => [p.sku.toLowerCase(), p.id]));
  const today = new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
  const seen = new Set();
  const valid = [];
  const errors = [];
  let failed = 0;

  records.forEach((record, index) => {
    const productId = ids.get(record.sku.toLowerCase());
    const units = Number(record.units_sold);
    const price = Number(record.unit_price);
    const problems = [];
    if (!isRealDate(record.date)) problems.push('date must be a real date as YYYY-MM-DD');
    else if (record.date > today) problems.push('date is in the future');
    if (!productId) problems.push('unknown SKU');
    if (record.units_sold === '' || !Number.isInteger(units) || units < 0) {
      problems.push('units_sold must be a whole number, 0 or more');
    }
    if (!Number.isFinite(price) || price <= 0) problems.push('unit_price must be above 0');
    const key = `${productId}|${record.date}`;
    if (!problems.length && seen.has(key)) problems.push('duplicate SKU and date in this file');

    if (problems.length) {
      failed += 1;
      // Row numbers match a spreadsheet: the header is row 1.
      if (errors.length < MAX_ERRORS) {
        errors.push({ row: index + 2, sku: record.sku, message: problems.join('; ') });
      }
      return;
    }
    seen.add(key);
    valid.push({ product_id: productId, date: record.date, units_sold: units, unit_price: price });
  });

  // Nothing is saved until the user agrees to overwrite days that already have sales.
  const overlap = repo.overlap(valid);
  if (overlap.existing && !replace) {
    throw new AppError(
      409,
      'REPLACE_CONFIRMATION_REQUIRED',
      `${overlap.existing} rows already have sales for that product and date`,
      { ...overlap, total: valid.length },
    );
  }

  // Sales, stock and the history entry are saved together or not at all.
  return db.transaction(() => {
    const saved = valid.length
      ? repo.upsert(valid, adjustStock)
      : { replaced: 0, stockChanges: [] };
    const result = {
      total_rows: records.length,
      imported: valid.length,
      replaced: saved.replaced,
      failed,
      errors,
      stock_changes: saved.stockChanges,
    };
    const upload_id = uploads.create(
      {
        filename,
        uploaded_by: user,
        total_rows: result.total_rows,
        imported: result.imported,
        replaced: result.replaced,
        failed,
        adjusted_stock: adjustStock ? 1 : 0,
        stock_changes: JSON.stringify(result.stock_changes),
        errors: JSON.stringify(errors),
      },
      valid,
    );
    return { ...result, upload_id };
  })();
}

const present = ({ stock_changes, errors, ...upload }) => ({
  ...upload,
  stock_changes: JSON.parse(stock_changes),
  errors: JSON.parse(errors),
});

const uploadHistory = () => uploads.list().map(present);

function uploadDetail(id, query) {
  const upload = uploads.find(id);
  if (!upload) throw new AppError(404, 'NOT_FOUND', 'Upload not found');
  return {
    data: {
      ...present(upload),
      products: uploads.productTotals(id),
      rows: uploads.rows(id, query),
    },
    meta: { page: query.page, limit: query.limit, total: upload.imported },
  };
}

const list = (query) => {
  const summary = repo.totals(query);
  return {
    data: repo.list(query),
    meta: { page: query.page, limit: query.limit, total: summary.rows, summary },
  };
};

module.exports = {
  generate,
  importCsv,
  list,
  daily: repo.daily,
  months: repo.months,
  uploadHistory,
  uploadDetail,
  COLUMNS,
};
