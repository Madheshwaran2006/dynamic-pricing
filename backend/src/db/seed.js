// Safe to re-run: existing users and products are left untouched.
const bcrypt = require('bcryptjs');
const db = require('./index');

// sku, name, category, brand, cost, price, stock
const products = [
  ['ELE-001', 'Wireless Earbuds', 'Electronics', 'boAt', 1200, 1999, 40],
  ['ELE-002', 'Smart Watch', 'Electronics', 'Noise', 1800, 2999, 60],
  ['ELE-003', 'Power Bank 20000mAh', 'Electronics', 'Mi', 1100, 1799, 12],
  ['FAS-001', "Men's Cotton T-Shirt", 'Fashion', 'Allen Solly', 250, 599, 150],
  ['FAS-002', "Women's Kurti", 'Fashion', 'Biba', 450, 999, 90],
  ['FAS-003', 'Running Shoes', 'Fashion', 'Campus', 900, 1699, 0],
  ['HOM-001', 'Non-stick Cookware Set', 'Home & Kitchen', 'Prestige', 1400, 2299, 35],
  ['HOM-002', 'Mixer Grinder 750W', 'Home & Kitchen', 'Preethi', 2600, 3999, 25],
  ['HOM-003', 'Cotton Bedsheet Set', 'Home & Kitchen', 'Bombay Dyeing', 550, 1099, 400],
  ['GRO-001', 'Basmati Rice 5kg', 'Grocery', 'India Gate', 450, 599, 220],
  ['GRO-002', 'Sunflower Oil 1L', 'Grocery', 'Fortune', 115, 149, 300],
  ['GRO-003', 'Assam Tea 500g', 'Grocery', 'Tata Tea', 210, 289, 18],
];

// Demo accounts for a local install only.
const users = [
  ['admin@pricing.local', 'Admin@123', 'Admin', 'admin'],
  ['manager@pricing.local', 'Manager@123', 'Manager', 'manager'],
  ['analyst@pricing.local', 'Analyst@123', 'Analyst', 'analyst'],
];

const insertUser = db.prepare(
  `INSERT OR IGNORE INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)`,
);
const insertProduct = db.prepare(
  `INSERT OR IGNORE INTO products (sku, name, category, brand, cost_price, base_price, current_price)
   VALUES (?, ?, ?, ?, ?, ?, ?)`,
);
const insertStock = db.prepare('INSERT INTO inventory (product_id, stock_qty) VALUES (?, ?)');

db.transaction(() => {
  for (const [email, password, name, role] of users) {
    insertUser.run(email, bcrypt.hashSync(password, 10), name, role);
  }
  for (const [sku, name, category, brand, cost, price, stock] of products) {
    const result = insertProduct.run(sku, name, category, brand, cost, price, price);
    if (result.changes) insertStock.run(result.lastInsertRowid, stock);
  }
})();

const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
console.log(`Seed complete: ${count('users')} user(s), ${count('products')} products`);
