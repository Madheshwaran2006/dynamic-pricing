const tones = {
  green: 'bg-up-bg text-up-fg ring-transparent',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  red: 'bg-down-bg text-down-fg ring-transparent',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  gray: 'bg-slate-100 text-slate-600 ring-slate-200',
};

const statusTones = {
  Healthy: 'green',
  Rising: 'green',
  approved: 'green',
  Low: 'amber',
  pending: 'amber',
  'Out of stock': 'red',
  Declining: 'red',
  'In stock': 'green',
  'Low stock': 'amber',
  rejected: 'red',
  Overstock: 'blue',
};

export default function Badge({ tone, children }) {
  const color = tones[tone || statusTones[children] || 'gray'];
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${color}`}
    >
      {children}
    </span>
  );
}
