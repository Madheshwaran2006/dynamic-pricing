const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const repo = require('../repositories/dashboardRepository');
const products = require('./productService');
const ai = require('./aiService');

// [key, heading, type, relative width]. Money is in INR; PDF fonts have no rupee sign.
const REPORTS = {
  sales: {
    title: 'Sales report',
    columns: [
      ['sku', 'SKU', 'text', 1],
      ['name', 'Product', 'text', 2.4],
      ['category', 'Category', 'text', 1.5],
      ['units', 'Units sold', 'int', 1],
      ['revenue', 'Revenue (INR)', 'money', 1.4],
      ['profit', 'Gross profit (INR)', 'money', 1.4],
    ],
    rows: (from, to) => repo.productTotals(from, to),
    totals: ['units', 'revenue', 'profit'],
  },
  pricing: {
    title: 'Pricing report',
    columns: [
      ['date', 'Date', 'text', 1.2],
      ['sku', 'SKU', 'text', 1],
      ['name', 'Product', 'text', 2],
      ['original_price', 'Original (INR)', 'money', 1],
      ['recommended_price', 'Recommended (INR)', 'money', 1.2],
      ['change_pct', 'Change %', 'decimal', 0.8],
      ['expected_profit_original', 'Profit before (INR)', 'money', 1.2],
      ['expected_profit_recommended', 'Profit after (INR)', 'money', 1.2],
      ['status', 'Status', 'text', 1],
      ['manager_note', 'Note', 'text', 1.6],
    ],
    rows: (from, to) => repo.recommendations(from, to),
  },
  inventory: {
    title: 'Inventory report',
    snapshot: true,
    columns: [
      ['sku', 'SKU', 'text', 1],
      ['name', 'Product', 'text', 2.4],
      ['category', 'Category', 'text', 1.5],
      ['stock_qty', 'Stock', 'int', 0.8],
      ['reorder_level', 'Reorder level', 'int', 1],
      ['days_of_stock', 'Days of stock', 'decimal', 1],
      ['stock_status', 'Status', 'text', 1.2],
    ],
    rows: () => products.inventoryStatus().items,
  },
};

function build(type, { from, to }) {
  const report = REPORTS[type];
  const last = repo.lastDate() || new Date().toISOString().slice(0, 10);
  const range = { from: from || '0000-01-01', to: to || '9999-12-31' };
  const rows = report.rows(range.from, range.to);
  const period = report.snapshot
    ? `Current stock (sales data up to ${last})`
    : `Period: ${from || 'start'} to ${to || 'today'}`;
  let total = null;
  if (report.totals && rows.length) {
    total = { name: 'Total' };
    for (const key of report.totals) {
      total[key] = Math.round(rows.reduce((sum, r) => sum + r[key], 0) * 100) / 100;
    }
  }
  return { ...report, rows: total ? [...rows, total] : rows, period };
}

// Quote everything that needs it, and stop spreadsheets treating text as a formula.
function csvCell(value) {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const toCsv = ({ columns, rows }) =>
  [
    columns.map((c) => csvCell(c[1])).join(','),
    ...rows.map((row) => columns.map(([key]) => csvCell(row[key])).join(',')),
  ].join('\r\n');

async function toXlsx({ title, period, columns, rows, summary }) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(title);
  sheet.addRow([title]).font = { bold: true, size: 14 };
  sheet.addRow([period]);
  if (summary) sheet.addRow([`Executive summary: ${summary}`]);
  sheet.addRow([]);
  sheet.addRow(columns.map((c) => c[1])).font = { bold: true };
  rows.forEach((row) => sheet.addRow(columns.map(([key]) => row[key] ?? null)));
  const formats = { int: '#,##0', money: '#,##0.00', decimal: '0.00' };
  columns.forEach(([, , type, width], i) => {
    const column = sheet.getColumn(i + 1);
    column.width = width * 14;
    if (formats[type]) column.numFmt = formats[type];
  });
  return Buffer.from(await book.xlsx.writeBuffer());
}

function toPdf({ title, period, columns, rows, summary }) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 });
  const chunks = [];
  const done = new Promise((resolve, reject) => {
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const width = doc.page.width - 72;
  const unit = width / columns.reduce((sum, c) => sum + c[3], 0);
  const show = (value, type) => {
    if (value === null || value === undefined) return '';
    if (type === 'text') return String(value);
    const digits = type === 'int' ? 0 : 2;
    return Number(value).toLocaleString('en-IN', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  };
  const line = (cells, bold) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
    const sizes = columns.map((c) => c[3] * unit - 6);
    const height = Math.max(...cells.map((t, i) => doc.heightOfString(t, { width: sizes[i] }))) + 6;
    if (doc.y + height > doc.page.height - 36) {
      doc.addPage();
      if (!bold)
        line(
          columns.map((c) => c[1]),
          true,
        );
      doc.font('Helvetica').fontSize(8);
    }
    const y = doc.y;
    let x = 36;
    cells.forEach((text, i) => {
      const align = columns[i][2] === 'text' ? 'left' : 'right';
      doc.text(text, x, y, { width: sizes[i], align });
      x += columns[i][3] * unit;
    });
    doc
      .moveTo(36, y + height - 3)
      .lineTo(36 + width, y + height - 3)
      .strokeColor('#E1E3E5')
      .stroke();
    doc.y = y + height;
  };

  doc.font('Helvetica-Bold').fontSize(16).text(title);
  doc.font('Helvetica').fontSize(9).text(period).moveDown();
  if (summary) {
    doc.font('Helvetica-Bold').fontSize(10).text('Executive summary', 36);
    // The built-in PDF fonts cannot draw the rupee sign.
    doc
      .font('Helvetica')
      .fontSize(9)
      .text(summary.replace(/\u20b9\s?/g, 'INR '), { width })
      .moveDown();
  }
  line(
    columns.map((c) => c[1]),
    true,
  );
  if (!rows.length) doc.moveDown().text('No records for this period.', 36);
  rows.forEach((row) =>
    line(
      columns.map(([key, , type]) => show(row[key], type)),
      false,
    ),
  );
  doc.end();
  return done;
}

const TYPES = {
  csv: 'text/csv; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

// Pre-computed, clearly named facts, so the model only has to describe them. Counting and
// ranking are done here because a small model gets them wrong from raw rows.
// Money goes to the model already formatted: small models drop digits when they reformat it.
const inr = (value) => `₹${Math.round(value).toLocaleString('en-IN')}`;

const FACTS = {
  sales: (rows) => {
    const total = rows.find((r) => !r.sku);
    const items = rows.filter((r) => r.sku);
    const pick = ({ name, units, revenue }) => ({ name, units_sold: units, revenue: inr(revenue) });
    return {
      number_of_products_sold: items.length,
      total_units_sold: total?.units ?? 0,
      total_revenue: inr(total?.revenue ?? 0),
      total_gross_profit: inr(total?.profit ?? 0),
      top_3_products_by_revenue: items.slice(0, 3).map(pick),
      lowest_revenue_product: items.length ? pick(items.at(-1)) : null,
    };
  },
  pricing: (rows) => ({
    number_of_recommendations: rows.length,
    number_pending: rows.filter((r) => r.status === 'pending').length,
    number_approved: rows.filter((r) => r.status === 'approved').length,
    number_rejected: rows.filter((r) => r.status === 'rejected').length,
    number_of_price_increases: rows.filter((r) => r.change_pct > 0).length,
    number_of_price_cuts: rows.filter((r) => r.change_pct < 0).length,
    total_expected_profit_gain_if_all_approved: inr(
      rows.reduce((sum, r) => sum + r.expected_profit_recommended - r.expected_profit_original, 0),
    ),
    largest_expected_profit_gains: [...rows]
      .map((r) => ({
        name: r.name,
        status: r.status,
        original_price: inr(r.original_price),
        recommended_price: inr(r.recommended_price),
        gain: r.expected_profit_recommended - r.expected_profit_original,
      }))
      .sort((x, y) => y.gain - x.gain)
      .slice(0, 3)
      .map(({ gain, ...r }) => ({ ...r, expected_profit_gain: inr(gain) })),
  }),
  inventory: (rows) => {
    const named = (status) => rows.filter((r) => r.stock_status === status);
    const detail = (r) => ({
      name: r.name,
      stock_units: r.stock_qty,
      days_of_stock: r.days_of_stock,
    });
    return {
      total_number_of_products: rows.length,
      number_out_of_stock: named('Out of stock').length,
      number_low_stock: named('Low').length,
      number_healthy: named('Healthy').length,
      number_overstock: named('Overstock').length,
      out_of_stock_products: named('Out of stock').map((r) => r.name),
      low_stock_products: named('Low').map(detail),
      overstock_products: named('Overstock').map(detail),
    };
  },
};

async function summarise(type, query) {
  const report = build(type, query);
  const result = await ai.reportSummary(type, report.period, FACTS[type](report.rows));
  return { summary: result.answer, unverified_numbers: result.unverified_numbers };
}

async function generate(type, { format, summary, ...range }) {
  const report = build(type, range);
  if (summary && format !== 'csv') {
    try {
      const written = await summarise(type, range);
      // Never print figures that cannot be traced to the data.
      report.summary = written.unverified_numbers.length
        ? 'The AI summary was left out because it contained figures that do not match the data.'
        : written.summary;
    } catch {
      report.summary = 'AI assistant offline, so no summary was written.';
    }
  }
  const render = { csv: toCsv, xlsx: toXlsx, pdf: toPdf }[format];
  const content = await render(report);
  return {
    // The byte order mark makes Excel read the CSV as UTF-8.
    body: format === 'csv' ? `${String.fromCharCode(0xfeff)}${content}` : content,
    contentType: TYPES[format],
    filename: `${type}_report.${format}`,
  };
}

module.exports = { generate, summarise, TYPES: Object.keys(REPORTS) };
