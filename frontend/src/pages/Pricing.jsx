import { useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Badge from '../components/Badge';
import Card from '../components/Card';
import DataTable from '../components/DataTable';
import Drawer from '../components/Drawer';
import PageHeader from '../components/PageHeader';
import Segmented from '../components/Segmented';
import Thumb from '../components/Thumb';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { products } from '../data/uiMockData';
import { formatMoney, formatPercent } from '../format';

const trendIcons = { Rising: ArrowUpRight, Stable: ArrowRight, Declining: ArrowDownRight };
// Illustrative only. The real pricing engine lives in the ML service.
const weeklyUnits = (p, price) => Math.round(40 * (price / p.price) ** p.elasticity);
const rows = products.map((p) => ({
  ...p,
  changePct: (p.recommended / p.price - 1) * 100,
  margin: (1 - p.cost / p.recommended) * 100,
}));

function Simulator({ product }) {
  const [price, setPrice] = useState(product.recommended);
  const low = Math.max(product.min, Math.round(product.price * 0.85));
  const high = product.max;
  const curve = Array.from({ length: 21 }, (_, i) => {
    const x = Math.round(low + ((high - low) * i) / 20);
    return { price: x, units: Number((40 * (x / product.price) ** product.elasticity).toFixed(1)) };
  });
  const stats = [
    ['Predicted Weekly Units', weeklyUnits(product, price)],
    ['Projected Weekly Profit', formatMoney((price - product.cost) * weeklyUnits(product, price))],
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Thumb />
        <div>
          <p className="font-medium">{product.name}</p>
          <p className="text-xs text-slate-500">
            {product.sku} · current {formatMoney(product.price)}
          </p>
        </div>
      </div>
      <label className="block">
        <span className="text-sm text-slate-500">Target price</span>
        <span className="block text-3xl font-semibold">{formatMoney(price)}</span>
        <input type="range" className="mt-2 w-full" min={low} max={high} value={price} onChange={(e) => setPrice(Number(e.target.value))} />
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
      <Card title="Demand curve (illustrative)">
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={curve}>
            <CartesianGrid stroke="#E1E3E5" vertical={false} />
            <XAxis dataKey="price" type="number" domain={[low, high]} fontSize={12} />
            <YAxis fontSize={12} width={32} />
            <Tooltip labelFormatter={formatMoney} />
            <Line name="Weekly units" dataKey="units" type="monotone" stroke="#4F46E5" strokeWidth={2} dot={false} />
            <ReferenceDot x={price} y={weeklyUnits(product, price)} r={5} fill="#0D9488" />
          </LineChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}

export default function Pricing() {
  const [mode, setMode] = useState('Hybrid AI');
  const [selected, setSelected] = useState([]);
  const [applied, setApplied] = useState([]);
  const [simulating, setSimulating] = useState(null);
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const { hasRole } = useAuth();
  const canApprove = hasRole('manager');

  const flip = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const columns = [
    {
      key: 'select',
      label: '',
      sortable: false,
      render: (r) => (
        <input type="checkbox" aria-label={`Select ${r.name}`} checked={selected.includes(r.id)} onChange={() => setSelected(flip(selected, r.id))} />
      ),
    },
    {
      key: 'name',
      label: 'Product & Stock',
      render: (r) => (
        <div className="flex items-center gap-3">
          <Thumb />
          <div>
            <p className="font-medium text-slate-900">{r.name}</p>
            <Badge>{r.status}</Badge>
          </div>
        </div>
      ),
    },
    {
      key: 'trend',
      label: 'Demand Trend',
      render: (r) => {
        const Icon = trendIcons[r.trend];
        return (
          <Badge tone={{ Rising: 'green', Declining: 'red' }[r.trend] || 'gray'}>
            <Icon size={14} className="mr-1" />
            {r.trend}
          </Badge>
        );
      },
    },
    {
      key: 'price',
      label: 'Original Price',
      align: 'right',
      render: (r) => <span className={r.changePct ? 'text-slate-400 line-through' : ''}>{formatMoney(r.price)}</span>,
    },
    {
      key: 'recommended',
      label: 'Recommended',
      align: 'right',
      render: (r) => <strong className="text-slate-900">{formatMoney(r.recommended)}</strong>,
    },
    {
      key: 'changePct',
      label: 'Change %',
      align: 'right',
      render: (r) => <Badge tone={r.changePct > 0 ? 'green' : r.changePct < 0 ? 'red' : 'gray'}>{formatPercent(r.changePct)}</Badge>,
    },
    { key: 'margin', label: 'Est. Margin', align: 'right', render: (r) => `${r.margin.toFixed(1)}%` },
    {
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (r) => {
        const done = applied.includes(r.id);
        return (
          <div className="flex gap-2">
            {canApprove && (
              <button
                aria-pressed={done}
                className={done ? 'btn-secondary !text-up-fg' : 'btn-primary'}
                onClick={() => {
                  toast(done ? `Undone for ${r.name}` : `Price applied for ${r.name} (sample data only)`);
                  setApplied(flip(applied, r.id));
                }}
              >
                {done && <Check size={16} />}
                {done ? 'Applied' : 'Apply'}
              </button>
            )}
            <button
              className="btn-secondary"
              onClick={() => {
                setSimulating(r);
                setOpen(true);
              }}
            >
              <SlidersHorizontal size={16} /> Simulate
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pricing"
        actions={
          <>
            <Segmented label="Strategy" options={['Demand-Based', 'Stock-Driven', 'Hybrid AI']} value={mode} onChange={setMode} />
            <button className="btn-secondary" onClick={() => toast(`${mode} recalculation is not connected yet`)}>
              <RefreshCw size={16} /> Recalculate Prices
            </button>
            {canApprove && (
              <button
                className="btn-primary"
                disabled={!selected.length}
                onClick={() => {
                  setApplied([...new Set([...applied, ...selected])]);
                  toast(`${selected.length} price(s) approved (sample data only)`);
                  setSelected([]);
                }}
              >
                Approve Selected
              </button>
            )}
          </>
        }
      />
      <Card>
        <DataTable columns={columns} rows={rows} pageSize={8} />
      </Card>
      <Drawer open={open} title="Price simulator" onClose={() => setOpen(false)}>
        {simulating && <Simulator key={simulating.id} product={simulating} />}
      </Drawer>
    </div>
  );
}
