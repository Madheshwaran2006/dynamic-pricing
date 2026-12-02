// Static placeholder data for the UI only. Replace with API calls module by module.
export const categories = ['Electronics', 'Fashion', 'Home & Kitchen', 'Grocery'];

export const stockStatus = (stock) =>
  stock === 0 ? 'Out of stock' : stock < 20 ? 'Low stock' : stock > 250 ? 'Overstock' : 'In stock';

const p = (id, sku, name, category, cost, price, stock, trend, growth, recommended, elasticity) => ({
  id, sku, name, category, cost, price, stock, trend, growth, recommended, elasticity,
  min: Math.ceil(cost * 1.15),
  max: Math.round(price * 1.15),
  status: stockStatus(stock),
});

export const products = [
  p(1, 'ELE-001', 'Wireless Earbuds', 'Electronics', 1200, 1999, 40, 'Rising', 22, 2149, -1.4),
  p(2, 'ELE-002', 'Smart Watch', 'Electronics', 1800, 2999, 60, 'Stable', 3, 2999, -1.8),
  p(3, 'ELE-003', 'Power Bank 20000mAh', 'Electronics', 1100, 1799, 12, 'Rising', 18, 1949, -1.7),
  p(4, 'FAS-001', "Men's Cotton T-Shirt", 'Fashion', 250, 599, 150, 'Stable', -4, 579, -1.5),
  p(5, 'FAS-002', "Women's Kurti", 'Fashion', 450, 999, 90, 'Declining', -18, 899, -1.6),
  p(6, 'FAS-003', 'Running Shoes', 'Fashion', 900, 1699, 0, 'Rising', 12, 1699, -1.4),
  p(7, 'HOM-001', 'Non-stick Cookware Set', 'Home & Kitchen', 1400, 2299, 35, 'Declining', -12, 2099, -1.1),
  p(8, 'HOM-002', 'Mixer Grinder 750W', 'Home & Kitchen', 2600, 3999, 25, 'Stable', 6, 4099, -1.0),
  p(9, 'HOM-003', 'Cotton Bedsheet Set', 'Home & Kitchen', 550, 1099, 400, 'Declining', -31, 939, -1.2),
  p(10, 'GRO-001', 'Basmati Rice 5kg', 'Grocery', 450, 599, 220, 'Stable', 2, 619, -0.5),
  p(11, 'GRO-002', 'Sunflower Oil 1L', 'Grocery', 115, 149, 300, 'Declining', -14, 139, -0.6),
  p(12, 'GRO-003', 'Assam Tea 500g', 'Grocery', 210, 289, 18, 'Rising', 15, 309, -0.5),
];

export const kpis = [
  { label: 'Projected Revenue', value: '₹1,24,580', pill: '+12.4%', tone: 'green', spark: [8, 9, 9, 11, 10, 13, 14] },
  { label: 'Avg. Margin Lift', value: '+4.8%', pill: '↗ Improving', tone: 'green', spark: [2, 3, 3, 4, 4, 4, 5] },
  { label: 'Low Stock Alerts', value: '6 SKUs', pill: 'Reorder soon', tone: 'amber' },
  { label: 'Declining Demand', value: '4 SKUs', pill: 'Needs action', tone: 'red' },
];

// History followed by a 30 day forecast, scaled per category.
export const demandSeries = (category = 'All categories', days = 30) => {
  const scale = category === 'All categories' ? 1 : 0.2 + categories.indexOf(category) * 0.12;
  const value = (i) => Math.round((120 + i * 0.4 + 18 * Math.sin(i / 3.5) + 8 * Math.sin(i / 1.3)) * scale);
  const start = Date.UTC(2026, 8, 4);
  return Array.from({ length: days + 30 }, (_, k) => {
    const i = 90 - days + k;
    return {
      date: new Date(start + i * 86400000).toISOString().slice(0, 10),
      actual: i < 90 ? value(i) : null,
      forecast: i >= 89 ? value(i) : null,
    };
  });
};

export const uploadPreview = [
  { id: 1, date: '2026-11-28', sku: 'ELE-001', units: 6, price: 1999, status: 'Valid' },
  { id: 2, date: '2026-11-28', sku: 'FAS-001', units: 14, price: 599, status: 'Valid' },
  { id: 3, date: '2026-11-29', sku: 'GRO-002', units: 31, price: 149, status: 'Valid' },
  { id: 4, date: '2026-11-29', sku: 'XYZ-999', units: 2, price: 100, status: 'Unknown SKU' },
];

export const categoryTrends = [
  { month: 'Sep', Electronics: 420, Fashion: 610, 'Home & Kitchen': 380, Grocery: 900 },
  { month: 'Oct', Electronics: 690, Fashion: 880, 'Home & Kitchen': 510, Grocery: 960 },
  { month: 'Nov', Electronics: 760, Fashion: 790, 'Home & Kitchen': 470, Grocery: 940 },
];

export const modelMetrics = [
  { label: 'WAPE', value: '14.2%', pill: 'Lower is better', tone: 'gray' },
  { label: 'Improvement over baseline', value: '+21.5%', pill: 'LightGBM', tone: 'green' },
  { label: 'p10–p90 coverage', value: '81%', pill: 'Target 80%', tone: 'gray' },
];
