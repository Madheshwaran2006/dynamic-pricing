const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export const formatMoney = (value) => (value == null ? '—' : money.format(value));

export const formatPercent = (value) =>
  value == null ? '—' : `${value > 0 ? '+' : ''}${Number(value).toFixed(1)}%`;

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Takes YYYY-MM-DD and returns "02 Dec 2026". Database timestamps ("YYYY-MM-DD HH:MM:SS")
// are UTC, so they are converted to the local date first.
export function formatDate(value) {
  if (!value) return '—';
  let text = String(value);
  if (/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(text)) {
    text = new Date(`${text.replace(' ', 'T')}Z`).toLocaleDateString('en-CA');
  }
  const [y, m, d] = text.slice(0, 10).split('-');
  return `${d} ${months[Number(m) - 1]} ${y}`;
}
