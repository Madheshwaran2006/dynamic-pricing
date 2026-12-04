const repo = require('../repositories/productRepository');
const AppError = require('../utils/AppError');
const stockStatus = require('./stockStatus');

function present({ metric_daily_demand, units_28d, has_sales, ...product }) {
  const fromMetrics = metric_daily_demand !== null;
  let avgDaily = null;
  if (fromMetrics) avgDaily = metric_daily_demand;
  else if (has_sales) avgDaily = (units_28d || 0) / 28;
  return {
    ...product,
    avg_daily_demand: avgDaily === null ? null : Math.round(avgDaily * 100) / 100,
    demand_source: fromMetrics ? 'forecast' : has_sales ? 'sales_28d' : 'none',
    ...stockStatus(product.stock_qty, avgDaily, product.reorder_level, avgDaily !== null),
  };
}

function getRow(id) {
  const row = repo.findById(id);
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Product not found');
  return row;
}

function assertSkuFree(sku, ownId) {
  const other = repo.findIdBySku(sku);
  if (other && other !== ownId) {
    throw new AppError(409, 'DUPLICATE_SKU', `SKU ${sku} is already used`);
  }
}

const list = (query) => ({
  data: repo.list(query).map(present),
  meta: { page: query.page, limit: query.limit, total: repo.count(query) },
});

const get = (id) => present(getRow(id));

function create(input) {
  assertSkuFree(input.sku);
  return get(repo.create(input));
}

function update(id, changes) {
  const current = getRow(id);
  const next = { ...current, ...changes };
  assertSkuFree(next.sku, id);
  repo.update(id, next, current.current_price);
  return get(id);
}

function updateStock(id, stock) {
  getRow(id);
  repo.setStock(id, stock);
  return get(id);
}

function remove(id, deleteSales) {
  const sales = repo.salesCount(id);
  if (sales && !deleteSales) {
    throw new AppError(
      409,
      'HAS_SALES',
      `This product has ${sales} sales records, so it was not deleted`,
      { sales },
    );
  }
  if (!repo.remove(id)) throw new AppError(404, 'NOT_FOUND', 'Product not found');
}

function inventoryStatus() {
  const items = repo.listAll().map(present);
  const summary = { 'Out of stock': 0, Low: 0, Healthy: 0, Overstock: 0 };
  items.forEach((item) => {
    summary[item.stock_status] += 1;
  });
  return { items, summary };
}

// Order quantity = next 30 days of forecast demand, plus safety stock, minus current stock.
function nextMonthPlan({ safety_pct: safety }) {
  const inputs = new Map(repo.planInputs().map((row) => [row.id, row]));
  let from = null;
  let to = null;
  const items = repo.listAll().map((product) => {
    const { demand, first_date, last_date, trend_label, recommended_price } = inputs.get(
      product.id,
    );
    if (first_date && (!from || first_date < from)) from = first_date;
    if (last_date && (!to || last_date > to)) to = last_date;
    const expected = demand === null ? null : Math.round(demand);
    return {
      id: product.id,
      sku: product.sku,
      name: product.name,
      stock_qty: product.stock_qty,
      expected_demand: expected,
      order_qty:
        expected === null
          ? null
          : Math.max(0, Math.ceil((expected * (100 + safety)) / 100) - product.stock_qty),
      trend_label,
      current_price: product.current_price,
      recommended_price,
    };
  });
  items.sort((a, b) => (b.order_qty ?? -1) - (a.order_qty ?? -1));
  return { safety_pct: safety, from, to, items };
}

module.exports = {
  nextMonthPlan,
  list,
  get,
  create,
  update,
  updateStock,
  remove,
  inventoryStatus,
};
