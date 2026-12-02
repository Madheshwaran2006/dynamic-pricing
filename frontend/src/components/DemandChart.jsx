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

export default function DemandChart({ data, height = 300 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data}>
        <defs>
          <linearGradient id="forecastFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0D9488" stopOpacity={0.25} />
            <stop offset="100%" stopColor="#0D9488" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#E1E3E5" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(d) => formatDate(d).slice(0, 6)}
          fontSize={12}
          minTickGap={24}
        />
        <YAxis
          fontSize={12}
          label={{ value: 'Units', angle: -90, position: 'insideLeft', fontSize: 12 }}
        />
        <Tooltip labelFormatter={formatDate} />
        <Legend iconType="circle" />
        <Area
          isAnimationActive={false}
          dataKey="forecast"
          fill="url(#forecastFill)"
          stroke="none"
          legendType="none"
          tooltipType="none"
        />
        <Line
          isAnimationActive={false}
          name="Historical"
          dataKey="actual"
          stroke="#4F46E5"
          strokeWidth={2}
          dot={false}
        />
        <Line
          isAnimationActive={false}
          name="Forecast"
          dataKey="forecast"
          stroke="#0D9488"
          strokeWidth={2}
          strokeDasharray="6 4"
          dot={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
