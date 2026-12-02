import Card from './Card';

export default function KpiCard({ label, value, hint, icon: Icon }) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
        </div>
        {Icon && (
          <span className="rounded-lg bg-primary-50 p-2 text-primary-600">
            <Icon size={20} />
          </span>
        )}
      </div>
    </Card>
  );
}
