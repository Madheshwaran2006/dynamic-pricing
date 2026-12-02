const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const repo = require('../repositories/dashboardRepository');
const products = require('./productService');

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

async function toXlsx({ title, period, columns, rows }) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(title);
  sheet.addRow([title]).font = { bold: true, size: 14 };
  sheet.addRow([period]);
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

function toPdf({ title, period, columns, rows }) {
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
      if (!bold) line(columns.map((c) => c[1]), true);
      doc.font('Helvetica').fontSize(8);
    }
    const y = doc.y;
    let x = 36;
    cells.forEach((text, i) => {
      const align = columns[i][2] === 'text' ? 'left' : 'right';
      doc.text(text, x, y, { width: sizes[i], align });
      x += columns[i][3] * unit;
    });
    doc.moveTo(36, y + height - 3).lineTo(36 + width, y + height - 3).strokeColor('#E1E3E5').stroke();
    doc.y = y + height;
  };

  doc.font('Helvetica-Bold').fontSize(16).text(title);
  doc.font('Helvetica').fontSize(9).text(period).moveDown();
  line(columns.map((c) => c[1]), true);
  if (!rows.length) doc.moveDown().text('No records for this period.', 36);
  rows.forEach((row) => line(columns.map(([key, , type]) => show(row[key], type)), false));
  doc.end();
  return done;
}

const TYPES = {
  csv: 'text/csv; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

async function generate(type, { format, ...range }) {
  const report = build(type, range);
  const render = { csv: toCsv, xlsx: toXlsx, pdf: toPdf }[format];
  const content = await render(report);
  return {
    // The byte order mark makes Excel read the CSV as UTF-8.
    body: format === 'csv' ? `﻿${content}` : content,
    contentType: TYPES[format],
    filename: `${type}_report.${format}`,
  };
}

module.exports = { generate, TYPES: Object.keys(REPORTS) };
