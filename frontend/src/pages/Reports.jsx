import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchReportSummary } from '../api/ai';
import { fetchDeclining, fetchEvaluation } from '../api/analysis';
import AiAnswer from '../components/AiAnswer';
import { errorMessage } from '../api/client';
import { downloadReport, fetchCategory } from '../api/dashboard';
import { fetchProducts } from '../api/products';
import Badge from '../components/Badge';
import Card from '../components/Card';
import CategoryBars, { CATEGORY_COLORS } from '../components/CategoryBars';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { formatPercent } from '../format';

const TYPES = { sales: 'Sales', pricing: 'Pricing', inventory: 'Inventory' };
const FORMATS = { csv: 'CSV', xlsx: 'Excel (XLSX)', pdf: 'PDF' };

const columns = [
  { key: 'name', label: 'Product', searchKeys: ['sku'] },
  {
    key: 'growth_pct',
    label: 'Velocity',
    render: (r) => <Badge tone="red">{formatPercent(r.growth_pct)}</Badge>,
  },
  { key: 'stock_qty', label: 'Current stock', align: 'right' },
  { key: 'suggested_action', label: 'Suggested action' },
  {
    key: 'link',
    label: '',
    sortable: false,
    render: () => (
      <Link to="/pricing" className="font-medium text-primary-600 hover:underline">
        Review pricing
      </Link>
    ),
  },
];

// Demand index (100 at today's price) from the average estimated elasticity per category.
function elasticityCurves(evaluation, products) {
  const category = new Map(products.map((p) => [p.id, p.category]));
  const groups = {};
  for (const row of evaluation?.elasticity || []) {
    if (row.elasticity != null) (groups[category.get(row.product_id)] ||= []).push(row.elasticity);
  }
  const names = Object.keys(groups).sort();
  const data = Array.from({ length: 7 }, (_, i) => {
    const change = -15 + i * 5;
    const point = { change };
    for (const name of names) {
      const e = groups[name].reduce((a, b) => a + b, 0) / groups[name].length;
      point[name] = Math.round(100 * (1 + change / 100) ** e * 10) / 10;
    }
    return point;
  });
  return { names, data };
}

export default function Reports() {
  const [form, setForm] = useState({ type: 'sales', from: '', to: '', format: 'pdf' });
  const [busy, setBusy] = useState(false);
  const [includeSummary, setIncludeSummary] = useState(true);
  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const toast = useToast();

  useEffect(() => {
    Promise.all([fetchCategory(30), fetchEvaluation(), fetchProducts(), fetchDeclining()])
      .then(([category, evaluation, products, declining]) =>
        setAnalytics({
          monthly: category.monthly,
          declining,
          curves: elasticityCurves(evaluation, products),
        }),
      )
      .catch((err) => toast(errorMessage(err), 'error'));
  }, [toast]);

  const snapshot = form.type === 'inventory';
  const invalid = !snapshot && form.from && form.to && form.from > form.to;

  const range = () => {
    const params = {};
    if (!snapshot && form.from) params.from = form.from;
    if (!snapshot && form.to) params.to = form.to;
    return params;
  };

  const summarise = async () => {
    const label = TYPES[form.type];
    setSummary({ label, loading: true });
    try {
      setSummary({ label, result: await fetchReportSummary(form.type, range()) });
    } catch (err) {
      setSummary({ label, error: errorMessage(err) });
    }
  };

  const download = async (e) => {
    e.preventDefault();
    const params = { format: form.format, ...range() };
    if (includeSummary && form.format !== 'csv') params.summary = '1';
    setBusy(true);
    try {
      await downloadReport(form.type, params);
      toast(`${TYPES[form.type]} report downloaded`);
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const set = (key) => (e) => {
    setForm({ ...form, [key]: e.target.value });
    setSummary(null);
  };
  const options = (map) =>
    Object.entries(map).map(([value, label]) => (
      <option key={value} value={value}>
        {label}
      </option>
    ));

  return (
    <div className="space-y-6">
      <PageHeader title="Demand Analytics & Reports" />
      <Card title="Download a report">
        <form onSubmit={download} className="flex flex-wrap items-end gap-3 text-sm font-medium">
          <label>
            Report
            <select className="input mt-1" value={form.type} onChange={set('type')}>
              {options(TYPES)}
            </select>
          </label>
          <label>
            From
            <input
              className="input mt-1"
              type="date"
              disabled={snapshot}
              value={form.from}
              onChange={set('from')}
            />
          </label>
          <label>
            To
            <input
              className="input mt-1"
              type="date"
              disabled={snapshot}
              value={form.to}
              onChange={set('to')}
            />
          </label>
          <label>
            Format
            <select className="input mt-1" value={form.format} onChange={set('format')}>
              {options(FORMATS)}
            </select>
          </label>
          <button className="btn-primary" disabled={busy || invalid}>
            <Download size={16} /> {busy ? 'Preparing…' : 'Download'}
          </button>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              disabled={form.format === 'csv'}
              checked={includeSummary && form.format !== 'csv'}
              onChange={(e) => setIncludeSummary(e.target.checked)}
            />
            Include AI summary in Excel and PDF
          </label>
          <button
            type="button"
            className="btn-secondary"
            disabled={invalid || summary?.loading}
            onClick={summarise}
          >
            <FileText size={16} /> Preview AI summary
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {invalid
            ? 'The From date is after the To date.'
            : snapshot
              ? 'The inventory report shows current stock, so dates do not apply.'
              : 'Leave the dates empty to include everything.'}
        </p>
      </Card>
      {summary && (
        <Card title={`Executive summary: ${summary.label} report`}>
          {summary.loading && (
            <p className="animate-pulse text-sm text-slate-500">Writing… this can take a minute.</p>
          )}
          {summary.error && <p className="text-sm text-down-fg">{summary.error}</p>}
          {summary.result && (
            <AiAnswer
              result={{
                answer: summary.result.summary,
                unverified_numbers: summary.result.unverified_numbers,
              }}
            />
          )}
        </Card>
      )}
      {analytics && (
        <>
          <div className="grid gap-6 xl:grid-cols-2">
            <Card title="Category demand trends (units per month, latest may be partial)">
              {analytics.monthly.length ? (
                <CategoryBars rows={analytics.monthly} />
              ) : (
                <EmptyState title="No sales data yet" />
              )}
            </Card>
            <Card title="Price elasticity overview (demand index by price change)">
              {analytics.curves.names.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={analytics.curves.data}>
                    <CartesianGrid stroke="#E1E3E5" vertical={false} />
                    <XAxis dataKey="change" fontSize={12} unit="%" />
                    <YAxis fontSize={12} domain={['auto', 'auto']} />
                    <Tooltip labelFormatter={(v) => `Price change ${formatPercent(v)}`} />
                    <Legend />
                    {analytics.curves.names.map((name, i) => (
                      <Line
                        key={name}
                        dataKey={name}
                        type="monotone"
                        stroke={CATEGORY_COLORS[i]}
                        strokeWidth={2}
                        dot={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState title="Run the analysis to see elasticity" />
              )}
            </Card>
          </div>
          <Card title="Products with declining demand">
            {analytics.declining.length ? (
              <DataTable
                columns={columns}
                rows={analytics.declining}
                rowKey="product_id"
                searchable={false}
              />
            ) : (
              <EmptyState title="No declining products" />
            )}
          </Card>
        </>
      )}
    </div>
  );
}
