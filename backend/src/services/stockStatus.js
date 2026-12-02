// Thresholds from CLAUDE.md: Out of stock (0), Low (< 14 days), Overstock (> 60 days).
function stockStatus(stockQty, avgDaily, reorderLevel, hasDemandData) {
  const days = avgDaily > 0 ? stockQty / avgDaily : null;
  let status = 'Healthy';
  if (stockQty === 0) status = 'Out of stock';
  else if (!hasDemandData) {
    // No sales history at all: the reorder level is the only signal.
    if (stockQty <= reorderLevel) status = 'Low';
  } else if (days === null || days > 60) status = 'Overstock';
  else if (days < 14) status = 'Low';
  return { days_of_stock: days === null ? null : Math.round(days * 10) / 10, stock_status: status };
}

module.exports = stockStatus;
