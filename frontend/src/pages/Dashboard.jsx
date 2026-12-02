import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, IndianRupee, Package, Percent, ShoppingCart, Tag } from 'lucide-react';
import { errorMessage } from '../api/client';
import {
  downloadReport,
  fetchCategory,
  fetchDemandTrend,
  fetchSummary,
  fetchTopProducts,
} from '../api/dashboard';
import Badge from '../components/Badge';
import Card from '../components/Card';
import CategoryBars from '../components/CategoryBars';
import DataTable from '../components/DataTable';
import DemandChart from '../components/DemandChart';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import KpiCard from '../components/KpiCard';
import LoadingSkeleton from '../components/LoadingSkeleton';
import PageHeader from '../components/PageHeader';
import Segmented from '../components/Segmented';
import { useToast } from '../components/Toast';
import { formatDate, formatMoney, formatPercent } from '../format';

const topColumns = [
  { key: 'name', label: 'Product', searchKeys: ['sku'] },
  { key: 'category', label: 'Category' },
  { key: 'units', label: 'Units', align: 'right' },
  { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => formatMoney(r.revenue) },
  { key: 'profit', label: 'Gross profit', align: 'right', render: (r) => formatMoney(r.profit) },
];

const changePill = (value) =>
  value == null
    ? {}
    : { pill: `${formatPercent(value)} vs previous`, tone: value >= 0 ? 'green' : 'red' };

export default function Dashboard() {
  const [range, setRange] = useState('30D');
  const [category, setCategory] = useState('');
  const [data, setData] = useState(null);
  const [trend, setTrend] = useState([]);
  const [error, setError] = useState('');
  const toast = useToast();
  const days = parseInt(range, 10);

  const load = useCallback(async () => {
    try {
      const [summary, top, categories] = await Promise.all([
        fetchSummary(days),
        fetchTopProducts(days),
        fetchCategory(days),
      ]);
      setData({ summary, top, categories });
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let stale = false;
    fetchDemandTrend(days, category || undefined)
      .then((rows) => !stale && setTrend(rows))
      .catch((err) => !stale && toast(errorMessage(err), 'error'));
    return () => {
      stale = true;
    };
  }, [days, category, toast]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <LoadingSkeleton rows={8} />;
  const { summary, top, categories } = data;

  const exportReport = () =>
    downloadReport('sales', { from: summary.from, to: summary.to, format: 'pdf' }).catch((err) =>
      toast(errorMessage(err), 'error'),
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        subtitle={`${formatDate(summary.from)} to ${formatDate(summary.to)}`}
        actions={
          <>
            <Segmented
              label="Date range"
              options={['7D', '30D', '90D']}
              value={range}
              onChange={setRange}
            />
            <button className="btn-primary" onClick={exportReport}>
              <Download size={16} /> Export Report
            </button>
          </>
        }
      />
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          label="Revenue"
          value={formatMoney(summary.revenue)}
          icon={IndianRupee}
          {...changePill(summary.revenue_change_pct)}
        />
        <KpiCard
          label="Units sold"
          value={summary.units.toLocaleString('en-IN')}
          icon={ShoppingCart}
          {...changePill(summary.units_change_pct)}
        />
        <KpiCard
          label="Avg. margin"
          value={summary.avg_margin_pct == null ? '—' : `${summary.avg_margin_pct}%`}
          icon={Percent}
        />
        <KpiCard
          label="Pending prices"
          value={summary.pending_recommendations}
          icon={Tag}
          pill={summary.pending_recommendations ? 'Awaiting review' : undefined}
          tone="amber"
        />
        <KpiCard
          label="Low stock"
          value={summary.low_stock_count}
          icon={Package}
          pill={summary.low_stock_count ? 'Reorder soon' : undefined}
          tone="amber"
        />
      </div>
      <Card
        title="Demand Forecast vs. Historical Sales"
        actions={
          <select
            className="input !w-auto"
            aria-label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All categories</option>
            {categories.totals.map((c) => (
              <option key={c.category}>{c.category}</option>
            ))}
          </select>
        }
      >
        {trend.length ? <DemandChart data={trend} /> : <EmptyState title="No sales data yet" />}
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Declining demand">
          {summary.declining.length ? (
            <ul className="divide-y divide-line">
              {summary.declining.map((p) => (
                <li key={p.product_id} className="flex items-center gap-3 py-3 text-sm">
                  <span className="flex-1 font-medium">{p.name}</span>
                  <Badge tone="red">{formatPercent(p.growth_pct)}</Badge>
                  <Link to="/forecast" className="font-medium text-primary-600 hover:underline">
                    Review
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No declining products" message="Based on the last analysis run." />
          )}
        </Card>
        <Card title="Low stock">
          {summary.low_stock.length ? (
            <ul className="max-h-72 divide-y divide-line overflow-y-auto">
              {summary.low_stock.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3 text-sm">
                  <span className="flex-1 font-medium">{p.name}</span>
                  <span className="text-slate-500">
                    {p.stock_qty} units
                    {p.days_of_stock != null &&
                      ` · ${Math.round(p.days_of_stock)} day${Math.round(p.days_of_stock) === 1 ? '' : 's'}`}
                  </span>
                  <Badge>{p.stock_status}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Stock levels are fine" />
          )}
        </Card>
        <Card title="Revenue by category">
          <ul className="space-y-3">
            {categories.totals.map((c) => (
              <li key={c.category} className="text-sm">
                <div className="mb-1 flex justify-between">
                  <span>{c.category}</span>
                  <span className="font-medium">{formatMoney(c.revenue)}</span>
                </div>
                <div className="h-2 rounded-full bg-line">
                  <div
                    className="h-full rounded-full bg-primary-600"
                    style={{ width: `${(c.revenue / categories.totals[0].revenue) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Monthly units by category (latest month may be partial)">
          <CategoryBars rows={categories.monthly} />
        </Card>
      </div>
      <Card title="Top 10 products by revenue">
        <DataTable columns={topColumns} rows={top} rowKey="product_id" searchable={false} />
      </Card>
    </div>
  );
}
