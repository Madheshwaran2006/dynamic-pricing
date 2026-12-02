import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, TrendingDown } from 'lucide-react';
import Badge from '../components/Badge';
import Card from '../components/Card';
import DemandChart from '../components/DemandChart';
import KpiCard from '../components/KpiCard';
import PageHeader from '../components/PageHeader';
import Segmented from '../components/Segmented';
import Thumb from '../components/Thumb';
import { useToast } from '../components/Toast';
import { categories, demandSeries, kpis, products } from '../data/uiMockData';
import { formatPercent } from '../format';

const hikes = products.filter((p) => p.trend === 'Rising' && p.recommended > p.price).slice(0, 3);
const declining = products.filter((p) => p.trend === 'Declining').slice(0, 3);

function Row({ product, children }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <Thumb />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900">{product.name}</p>
        <p className="text-xs text-slate-500">{product.sku}</p>
      </div>
      {children}
    </li>
  );
}

export default function Dashboard() {
  const [range, setRange] = useState('30D');
  const [category, setCategory] = useState('All categories');
  const toast = useToast();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        actions={
          <>
            <Segmented label="Date range" options={['7D', '30D', '90D']} value={range} onChange={setRange} />
            <button className="btn-primary" onClick={() => toast('Export is not connected yet')}>
              <Download size={16} /> Export Report
            </button>
          </>
        }
      />
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>
      <Card
        title="Demand Forecast vs. Historical Sales"
        actions={
          <select className="input !w-auto" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {['All categories', ...categories].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        }
      >
        <DemandChart data={demandSeries(category, parseInt(range, 10))} />
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Price Hike Opportunities (High Demand / Low Stock)">
          <ul className="divide-y divide-line">
            {hikes.map((p) => (
              <Row key={p.id} product={p}>
                <Badge tone={p.stock < 20 ? 'amber' : 'gray'}>{p.stock} left</Badge>
                <Link to="/pricing" className="text-sm font-medium text-primary-600 hover:underline">
                  Review
                </Link>
              </Row>
            ))}
          </ul>
        </Card>
        <Card title="Declining Demand Watchlist">
          <ul className="divide-y divide-line">
            {declining.map((p) => (
              <Row key={p.id} product={p}>
                <span className="inline-flex items-center gap-1 text-sm text-down-fg">
                  <TrendingDown size={16} /> {formatPercent(p.growth)}
                </span>
                <Badge tone="red">Markdown {formatPercent((p.recommended / p.price - 1) * 100)}</Badge>
              </Row>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
