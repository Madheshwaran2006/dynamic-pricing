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

// "2026-12" becomes "Dec 2026".
export const formatMonth = (month) =>
  `${months[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

export function monthRange(month) {
  const [year, number] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${lastDay}` };
}

// Database timestamps are UTC; shown in local time.
export const formatDateTime = (value) => {
  const time = new Date(`${value.replace(' ', 'T')}Z`);
  return `${formatDate(value)}, ${time.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
};
