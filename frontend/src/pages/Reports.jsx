import { useState } from 'react';
import { FileDown, FileText } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Badge from '../components/Badge';
import Card from '../components/Card';
import DataTable from '../components/DataTable';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { categories, categoryTrends, products } from '../data/uiMockData';
import { formatMoney, formatPercent } from '../format';

const colors = ['#4F46E5', '#0D9488', '#F59E0B', '#64748B'];
const elasticity = Array.from({ length: 13 }, (_, i) => {
  const change = -30 + i * 5;
  const demand = (e) => Math.round(100 * (1 + change / 100) ** e);
  return { change, Electronics: demand(-1.8), Fashion: demand(-1.5), 'Home & Kitchen': demand(-1), Grocery: demand(-0.5) };
});
const declining = products.filter((p) => p.trend === 'Declining');

export default function Reports() {
  const [cleared, setCleared] = useState([]);
  const toast = useToast();
  const { hasRole } = useAuth();
  const exportSoon = (what) => toast(`${what} export is not connected yet`);

  const columns = [
    { key: 'name', label: 'Product' },
    { key: 'growth', label: 'Velocity', render: (r) => <Badge tone="red">{formatPercent(r.growth)} MoM</Badge> },
    { key: 'stock', label: 'Current stock', align: 'right' },
    { key: 'recommended', label: 'Clearance price', align: 'right', render: (r) => formatMoney(r.recommended) },
  ];
  if (hasRole('manager')) {
    columns.push({
      key: 'actions',
      label: '',
      sortable: false,
      render: (r) => (
        <button
          className="btn-secondary"
          disabled={cleared.includes(r.id)}
          onClick={() => {
            setCleared([...cleared, r.id]);
            toast(`Clearance price applied to ${r.name} (sample data only)`);
          }}
        >
          {cleared.includes(r.id) ? 'Applied' : 'Apply Clearance Price'}
        </button>
      ),
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Demand Analytics & Reports" />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">Export pricing and sales results.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={() => exportSoon('CSV')}>
              <FileDown size={16} /> Download Pricing Report (CSV)
            </button>
            <button className="btn-primary" onClick={() => exportSoon('PDF')}>
              <FileText size={16} /> Download Executive Summary (PDF)
            </button>
          </div>
        </div>
      </Card>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Category Demand Trends (units)">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={categoryTrends}>
              <CartesianGrid stroke="#E1E3E5" vertical={false} />
              <XAxis dataKey="month" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Legend />
              {categories.map((c, i) => (
                <Bar key={c} dataKey={c} fill={colors[i]} radius={[3, 3, 0, 0]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Price Elasticity Overview (demand index by price change)">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={elasticity}>
              <CartesianGrid stroke="#E1E3E5" vertical={false} />
              <XAxis dataKey="change" fontSize={12} unit="%" />
              <YAxis fontSize={12} />
              <Tooltip labelFormatter={(v) => `Price change ${formatPercent(v)}`} />
              <Legend />
              {categories.map((c, i) => (
                <Line key={c} dataKey={c} type="monotone" stroke={colors[i]} strokeWidth={2} dot={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <Card title="Products with Declining Demand">
        <DataTable columns={columns} rows={declining} searchable={false} />
      </Card>
    </div>
  );
}
