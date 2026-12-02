import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney } from '../format';
import Card from './Card';

// Same demand formula and guardrails as the pricing engine, for exploring prices.
export default function PriceSimulator({ rec }) {
  const { original_price: base, elasticity, demand_30: demand, cost_price: cost } = rec;
  const [price, setPrice] = useState(rec.recommended_price);
  const high = Math.floor(base * 1.15);
  const low = Math.min(
    high,
    Math.ceil(Math.max(base * 0.85, cost * (1 + rec.min_margin_pct / 100))),
  );
  const units = (p) => demand * (p / base) ** elasticity;
  const curve = Array.from({ length: 21 }, (_, i) => {
    const x = low + ((high - low) * i) / 20;
    return { price: Math.round(x), units: Number(units(x).toFixed(1)) };
  });
  const stats = [
    ['Predicted 30-day demand', Math.round(units(price))],
    ['Profit if all demand is met', formatMoney((price - cost) * units(price))],
  ];

  return (
    <div className="space-y-5">
      <div>
        <p className="font-medium">{rec.name}</p>
        <p className="text-xs text-slate-500">
          {rec.sku} · price when calculated {formatMoney(base)}
        </p>
      </div>
      <label className="block">
        <span className="text-sm text-slate-500">Target price</span>
        <span className="block text-3xl font-semibold">{formatMoney(price)}</span>
        <input
          type="range"
          className="mt-2 w-full"
          min={low}
          max={high}
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
        />
        <span className="flex justify-between text-xs text-slate-500">
          <span>{formatMoney(low)}</span>
          <span>{formatMoney(high)}</span>
        </span>
      </label>
      <div className="grid grid-cols-2 gap-3">
        {stats.map(([label, value]) => (
          <Card key={label}>
            <p className="text-xs text-slate-500">{label}</p>
            <p className="text-xl font-semibold">{value}</p>
          </Card>
        ))}
      </div>
      <p className="text-xs text-slate-500">Stock limits are not applied here.</p>
      <Card title="Demand curve">
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={curve}>
            <CartesianGrid stroke="#E1E3E5" vertical={false} />
            <XAxis dataKey="price" type="number" domain={['dataMin', 'dataMax']} fontSize={12} />
            <YAxis fontSize={12} width={36} />
            <Tooltip labelFormatter={formatMoney} />
            <Line
              name="30-day units"
              dataKey="units"
              stroke="#4F46E5"
              strokeWidth={2}
              dot={false}
            />
            <ReferenceDot x={price} y={units(price)} r={5} fill="#0D9488" />
          </LineChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}
