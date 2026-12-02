import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import Badge from '../components/Badge';
import Card from '../components/Card';
import DataTable from '../components/DataTable';
import DemandChart from '../components/DemandChart';
import KpiCard from '../components/KpiCard';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { demandSeries, modelMetrics, products } from '../data/uiMockData';
import { formatPercent } from '../format';

const columns = [
  { key: 'name', label: 'Product' },
  { key: 'growth', label: 'Growth (28d)', align: 'right', render: (r) => <Badge tone="red">{formatPercent(r.growth)}</Badge> },
  { key: 'severity', label: 'Severity' },
  { key: 'action', label: 'Suggested action' },
];
const declining = products
  .filter((p) => p.trend === 'Declining')
  .map((p) => ({
    ...p,
    severity: p.growth < -25 ? 'Serious' : 'Mild',
    action: p.growth < -25 ? 'Clear stock with a markdown' : 'Try a small discount or promotion',
  }));

export default function Forecast() {
  const [id, setId] = useState(1);
  const toast = useToast();
  const product = products.find((p) => p.id === id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Demand & Forecast"
        actions={
          <>
            <select className="input !w-auto" aria-label="Product" value={id} onChange={(e) => setId(Number(e.target.value))}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button className="btn-secondary" onClick={() => toast('Training is not connected yet')}>
              <RefreshCw size={16} /> Retrain model
            </button>
          </>
        }
      />
      <div className="grid gap-6 md:grid-cols-3">
        {modelMetrics.map((m) => (
          <KpiCard key={m.label} {...m} />
        ))}
      </div>
      <Card
        title={`History and 30-day forecast: ${product.name}`}
        actions={
          <div className="flex gap-2">
            <Badge>{product.trend}</Badge>
            <Badge tone="gray">{formatPercent(product.growth)}</Badge>
          </div>
        }
      >
        <DemandChart data={demandSeries(product.category, 90)} />
      </Card>
      <Card title="Declining demand">
        <DataTable columns={columns} rows={declining} searchable={false} />
      </Card>
    </div>
  );
}
