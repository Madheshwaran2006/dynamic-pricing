import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fetchDeclining, fetchEvaluation, fetchTrends, runAnalysis } from '../api/analysis';
import { errorMessage } from '../api/client';
import { fetchRecommendations } from '../api/pricing';
import { fetchProducts } from '../api/products';
import Badge from '../components/Badge';
import Card from '../components/Card';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import ForecastChart from '../components/ForecastChart';
import KpiCard from '../components/KpiCard';
import LoadingSkeleton from '../components/LoadingSkeleton';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatMoney, formatPercent } from '../format';

const number = (v, digits = 1) => (v == null ? '—' : Number(v).toFixed(digits));

const decliningColumns = [
  { key: 'name', label: 'Product', searchKeys: ['sku'] },
  {
    key: 'growth_pct',
    label: 'Change in 4 weeks',
    align: 'right',
    render: (r) => <Badge tone="red">{formatPercent(r.growth_pct)}</Badge>,
  },
  {
    key: 'severity',
    label: 'How serious',
    render: (r) => <Badge tone={r.severity === 'serious' ? 'red' : 'amber'}>{r.severity}</Badge>,
  },
  { key: 'stock_qty', label: 'Stock', align: 'right' },
  { key: 'suggested_action', label: 'Suggested action' },
];
const elasticityColumns = [
  { key: 'name', label: 'Product', searchKeys: ['sku'] },
  {
    key: 'true_elasticity',
    label: 'True',
    align: 'right',
    render: (r) => number(r.true_elasticity, 2),
  },
  { key: 'elasticity', label: 'Estimated', align: 'right', render: (r) => number(r.elasticity, 2) },
  {
    key: 'gap',
    label: 'Difference',
    align: 'right',
    render: (r) => (r.gap == null ? '—' : r.gap.toFixed(2)),
  },
];
// Plain words for people who do not know the model.
const DEMAND = { Rising: 'Going up', Stable: 'Steady', Declining: 'Going down' };

const accuracyColumns = [
  { key: 'name', label: 'Product', searchKeys: ['sku'] },
  {
    key: 'wape_model',
    label: 'LightGBM WAPE %',
    align: 'right',
    render: (r) => number(r.wape_model),
  },
  {
    key: 'wape_baseline',
    label: 'Baseline WAPE %',
    align: 'right',
    render: (r) => number(r.wape_baseline),
  },
  { key: 'mae', label: 'MAE', align: 'right', render: (r) => number(r.mae, 2) },
  { key: 'rmse', label: 'RMSE', align: 'right', render: (r) => number(r.rmse, 2) },
  { key: 'coverage', label: 'Coverage %', align: 'right', render: (r) => number(r.coverage) },
  {
    key: 'model_used',
    label: 'Model used',
    render: (r) => (
      <Badge tone={r.model_used === 'lightgbm' ? 'green' : 'amber'}>{r.model_used}</Badge>
    ),
  },
];

export default function Forecast() {
  const [products, setProducts] = useState([]);
  const [id, setId] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [declining, setDeclining] = useState([]);
  const [trends, setTrends] = useState(null);
  const [showBaseline, setShowBaseline] = useState(false);
  const [technical, setTechnical] = useState(false);
  const [advice, setAdvice] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const [version, setVersion] = useState(0);
  const toast = useToast();
  const { hasRole } = useAuth();

  const load = useCallback(async () => {
    try {
      const [list, latest, falling, pending] = await Promise.all([
        fetchProducts(),
        fetchEvaluation(),
        fetchDeclining(),
        fetchRecommendations('pending'),
      ]);
      setAdvice(pending);
      setProducts(list);
      setEvaluation(latest);
      setDeclining(falling);
      setId((current) => current ?? list[0]?.id ?? null);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, version]);

  useEffect(() => {
    if (!id) return undefined;
    let stale = false;
    fetchTrends(id)
      .then((result) => !stale && setTrends(result))
      .catch((err) => !stale && toast(errorMessage(err), 'error'));
    return () => {
      stale = true;
    };
  }, [id, version, toast]);

  const retrain = async () => {
    setRunning(true);
    try {
      const result = await runAnalysis();
      toast(`Forecast updated. ${result.declining} product(s) with falling demand.`);
      setVersion((v) => v + 1);
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setRunning(false);
    }
  };

  const overall = evaluation?.overall;
  const metrics = trends?.metrics;
  const product = products.find((p) => p.id === id);
  const expected = trends?.forecast.length
    ? Math.round(trends.forecast.reduce((sum, day) => sum + day.p50, 0))
    : null;
  const suggestion = advice.find((r) => r.product_id === id);
  const elasticity = (evaluation?.elasticity || []).map((r) => ({
    ...r,
    gap:
      r.true_elasticity == null || r.elasticity == null ? null : r.elasticity - r.true_elasticity,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Demand & Forecast"
        subtitle={evaluation && `Last updated ${formatDate(evaluation.trained_at)}`}
        actions={
          <>
            <select
              className="input !w-auto"
              aria-label="Product"
              value={id ?? ''}
              onChange={(e) => setId(Number(e.target.value))}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {hasRole('manager') && (
              <button className="btn-primary" disabled={running} onClick={retrain}>
                <RefreshCw size={16} className={running ? 'animate-spin' : ''} />
                {running ? 'Updating…' : 'Update forecast'}
              </button>
            )}
          </>
        }
      />
      {loading && <LoadingSkeleton rows={8} />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && !evaluation && (
        <Card>
          <EmptyState
            title="No forecast yet"
            message="Add sales data on the Sales Data page, then press Update forecast."
          />
        </Card>
      )}
      {evaluation && trends && product && (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Expected sales, next 30 days"
            value={expected === null ? '—' : `${expected} units`}
          />
          <KpiCard
            label="Demand"
            value={DEMAND[metrics?.trend_label] || '—'}
            pill={
              metrics?.growth_pct == null
                ? undefined
                : `${formatPercent(metrics.growth_pct)} in 4 weeks`
            }
            tone={{ Rising: 'green', Declining: 'red' }[metrics?.trend_label] || 'gray'}
          />
          <KpiCard
            label="Stock now"
            value={`${product.stock_qty} units`}
            pill={
              product.days_of_stock == null
                ? undefined
                : `About ${Math.round(product.days_of_stock)} days left`
            }
            tone={product.stock_status === 'Healthy' ? 'green' : 'amber'}
          />
          <KpiCard
            label="Suggested price"
            value={formatMoney(suggestion ? suggestion.recommended_price : product.current_price)}
            pill={suggestion ? `Now ${formatMoney(product.current_price)}` : 'No change suggested'}
            tone={suggestion ? 'amber' : 'gray'}
          />
        </div>
      )}
      {suggestion && (
        <p className="text-sm">
          <Link to="/pricing" className="font-medium text-primary-600 hover:underline">
            Review this price on the Pricing page
          </Link>
        </p>
      )}
      {trends && (
        <Card
          title={`Sales and next 30 days: ${trends.product.name}`}
          actions={
            technical && (
              <label className="flex items-center gap-2 text-sm">
                {metrics && <Badge tone="gray">WAPE {number(metrics.forecast_mape)}%</Badge>}
                <input
                  type="checkbox"
                  checked={showBaseline}
                  onChange={(e) => setShowBaseline(e.target.checked)}
                />
                Baseline
              </label>
            )
          }
        >
          {trends.history.length ? (
            <ForecastChart
              history={trends.history.slice(-120)}
              forecast={trends.forecast}
              showBaseline={showBaseline}
            />
          ) : (
            <EmptyState title="No sales for this product" />
          )}
          <p className="mt-2 text-xs text-slate-500">
            These are estimates. Actual sales can be higher or lower than the shaded range.
          </p>
        </Card>
      )}
      {evaluation && (
        <>
          <Card title="Products selling less">
            {declining.length ? (
              <DataTable
                columns={decliningColumns}
                rows={declining}
                rowKey="product_id"
                searchable={false}
              />
            ) : (
              <EmptyState title="No product is selling less" />
            )}
            <p className="mt-3 text-xs text-slate-500">
              Compares the last 4 weeks with the 4 weeks before, allowing for price changes and
              festivals.
            </p>
          </Card>
          {hasRole() && (
            <button className="btn-secondary" onClick={() => setTechnical(!technical)}>
              {technical ? 'Hide technical details' : 'Technical details'}
            </button>
          )}
        </>
      )}
      {technical && overall && (
        <>
          <div className="grid gap-6 md:grid-cols-3">
            <KpiCard
              label="WAPE (LightGBM)"
              value={`${number(overall.wape_model)}%`}
              pill={`With fallback ${number(overall.wape_used)}%`}
              tone="gray"
            />
            <KpiCard
              label="Improvement over baseline"
              value={formatPercent(overall.improvement_pct)}
              pill={`Baseline WAPE ${number(overall.wape_baseline)}%`}
              tone={overall.improvement_pct > 0 ? 'green' : 'red'}
            />
            <KpiCard
              label="p10–p90 coverage"
              value={`${number(overall.coverage)}%`}
              pill="Target 80%"
              tone="gray"
            />
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <Card title="Feature importance (share of gain)">
              <ResponsiveContainer width="100%" height={380}>
                <BarChart data={evaluation.feature_importance} layout="vertical">
                  <CartesianGrid stroke="#E1E3E5" horizontal={false} />
                  <XAxis type="number" unit="%" fontSize={12} />
                  <YAxis type="category" dataKey="feature" width={150} fontSize={12} interval={0} />
                  <Tooltip formatter={(v) => `${v}%`} />
                  <Bar
                    name="Importance"
                    dataKey="importance"
                    fill="#33418F"
                    radius={[0, 3, 3, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </Card>
            <Card title="Price elasticity: true vs estimated">
              <DataTable
                columns={elasticityColumns}
                rows={elasticity}
                rowKey="product_id"
                searchable={false}
                pageSize={12}
              />
              <p className="mt-3 text-xs text-slate-500">
                True values exist only for simulated data.
              </p>
            </Card>
          </div>
          <Card title="Accuracy by product (last 30 days held out)">
            <DataTable
              columns={accuracyColumns}
              rows={evaluation.products}
              rowKey="product_id"
              searchable={false}
              pageSize={12}
            />
          </Card>
        </>
      )}
    </div>
  );
}
