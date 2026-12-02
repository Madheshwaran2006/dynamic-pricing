const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export const formatMoney = (value) => (value == null ? '—' : money.format(value));

export const formatPercent = (value) =>
  value == null ? '—' : `${value > 0 ? '+' : ''}${Number(value).toFixed(1)}%`;

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Takes YYYY-MM-DD (with or without a time part) and returns "02 Dec 2026".
export function formatDate(value) {
  if (!value) return '—';
  const [y, m, d] = String(value).slice(0, 10).split('-');
  return `${d} ${months[Number(m) - 1]} ${y}`;
}
