import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fetchDeclining, fetchEvaluation, fetchTrends, runAnalysis } from '../api/analysis';
import { errorMessage } from '../api/client';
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
import { formatDate, formatPercent } from '../format';

const number = (v, digits = 1) => (v == null ? '—' : Number(v).toFixed(digits));

const decliningColumns = [
  { key: 'name', label: 'Product', searchKeys: ['sku'] },
  {
    key: 'growth_pct',
    label: 'Growth (28d)',
    align: 'right',
    render: (r) => <Badge tone="red">{formatPercent(r.growth_pct)}</Badge>,
  },
  {
    key: 'severity',
    label: 'Severity',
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const [version, setVersion] = useState(0);
  const toast = useToast();
  const { hasRole } = useAuth();

  const load = useCallback(async () => {
    try {
      const [list, latest, falling] = await Promise.all([
        fetchProducts(),
        fetchEvaluation(),
        fetchDeclining(),
      ]);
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
      toast(`Model trained. ${result.declining} product(s) with declining demand.`);
      setVersion((v) => v + 1);
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setRunning(false);
    }
  };

  const overall = evaluation?.overall;
  const metrics = trends?.metrics;
  const elasticity = (evaluation?.elasticity || []).map((r) => ({
    ...r,
    gap:
      r.true_elasticity == null || r.elasticity == null ? null : r.elasticity - r.true_elasticity,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Demand & Forecast"
        subtitle={
          evaluation &&
          `Model trained ${formatDate(evaluation.trained_at)} · tested on ${formatDate(evaluation.holdout_start)} to ${formatDate(evaluation.holdout_end)}`
        }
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
                {running ? 'Training…' : 'Retrain model'}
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
            title="No model yet"
            message="Add sales data on the Sales Data page, then press Retrain model."
          />
        </Card>
      )}
      {overall && (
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
      )}
      {trends && (
        <Card
          title={`History and 30-day forecast: ${trends.product.name}`}
          actions={
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {metrics && (
                <>
                  <Badge>{metrics.trend_label}</Badge>
                  <Badge tone="gray">Growth {formatPercent(metrics.growth_pct)}</Badge>
                  <Badge tone="gray">WAPE {number(metrics.forecast_mape)}%</Badge>
                </>
              )}
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={showBaseline}
                  onChange={(e) => setShowBaseline(e.target.checked)}
                />
                Baseline
              </label>
            </div>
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
        </Card>
      )}
      {evaluation && (
        <>
          <Card title="Declining demand">
            {declining.length ? (
              <DataTable
                columns={decliningColumns}
                rows={declining}
                rowKey="product_id"
                searchable={false}
              />
            ) : (
              <EmptyState title="No product is declining" />
            )}
            <p className="mt-3 text-xs text-slate-500">
              Growth compares the last 28 days with the 28 before, with price changes and festival
              spikes removed.
            </p>
          </Card>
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
