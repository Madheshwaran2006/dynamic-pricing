import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export const CATEGORY_COLORS = ['#33418F', '#0D9488', '#F59E0B', '#64748B', '#DB2777', '#0284C7'];

// rows: [{ month: 'YYYY-MM', <category>: units }]
export default function CategoryBars({ rows }) {
  const categories = [
    ...new Set(rows.flatMap((r) => Object.keys(r).filter((k) => k !== 'month'))),
  ].sort();
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={rows}>
        <CartesianGrid stroke="#E1E3E5" vertical={false} />
        <XAxis dataKey="month" fontSize={12} />
        <YAxis fontSize={12} />
        <Tooltip />
        <Legend />
        {categories.map((c, i) => (
          <Bar
            key={c}
            dataKey={c}
            fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]}
            radius={[3, 3, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
