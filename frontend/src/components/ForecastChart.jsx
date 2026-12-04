import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDate } from '../format';

// Actuals solid, p50 dashed, p10 to p90 shaded, optional baseline.
export default function ForecastChart({ history, forecast, showBaseline }) {
  const data = [
    ...history.map((h) => ({ date: h.date, actual: h.units, ma7: h.ma7 })),
    ...forecast.map((f) => ({
      date: f.date,
      p50: f.p50,
      band: [f.p10, f.p90],
      baseline: f.baseline,
    })),
  ];
  return (
    <ResponsiveContainer width="100%" height={320}>
      <ComposedChart data={data}>
        <CartesianGrid stroke="#E1E3E5" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(d) => formatDate(d).slice(0, 6)}
          fontSize={12}
          minTickGap={28}
        />
        <YAxis
          fontSize={12}
          label={{ value: 'Units per day', angle: -90, position: 'insideLeft', fontSize: 12 }}
        />
        <Tooltip
          labelFormatter={formatDate}
          formatter={(v) =>
            Array.isArray(v) ? v.map((n) => n.toFixed(1)).join(' – ') : Number(v).toFixed(1)
          }
        />
        <Legend iconType="circle" />
        <Area
          name="Possible range"
          dataKey="band"
          fill="#0D9488"
          fillOpacity={0.18}
          stroke="none"
          isAnimationActive={false}
        />
        <Line
          name="Sold"
          dataKey="actual"
          stroke="#33418F"
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
        <Line
          name="Weekly average"
          dataKey="ma7"
          stroke="#A5B4FC"
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
        <Line
          name="Expected"
          dataKey="p50"
          stroke="#0D9488"
          strokeWidth={2}
          strokeDasharray="6 4"
          dot={false}
          isAnimationActive={false}
        />
        {showBaseline && (
          <Line
            name="Simple average method"
            dataKey="baseline"
            stroke="#F59E0B"
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
