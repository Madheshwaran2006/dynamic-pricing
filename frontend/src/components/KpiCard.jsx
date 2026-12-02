import { Line, LineChart, ResponsiveContainer } from 'recharts';
import Badge from './Badge';
import Card from './Card';

export default function KpiCard({ label, value, pill, tone, icon: Icon, spark }) {
  return (
    <Card>
      <div className="flex items-center justify-between text-sm text-slate-500">
        {label}
        {Icon && <Icon size={16} className="text-slate-400" />}
      </div>
      <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
      <div className="mt-2 flex h-8 items-center justify-between gap-3">
        {pill && <Badge tone={tone}>{pill}</Badge>}
        {spark && (
          <div className="h-8 w-24" aria-hidden="true">
            <ResponsiveContainer>
              <LineChart data={spark.map((v, i) => ({ i, v }))}>
                <Line dataKey="v" stroke="#33418F" strokeWidth={1.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  );
}
