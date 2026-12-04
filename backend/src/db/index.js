const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('../config');

if (config.dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
}

const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

// Columns added after the first release; existing databases get them here.
const added = [
  ['forecasts', 'baseline_units', 'REAL'],
  ['product_metrics', 'severity', 'TEXT'],
  ['product_metrics', 'suggested_action', 'TEXT'],
  ['sales', 'stock_deducted', 'INTEGER NOT NULL DEFAULT 0'],
];
for (const [table, column, type] of added) {
  if (!db.pragma(`table_info(${table})`).some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
}

module.exports = db;
