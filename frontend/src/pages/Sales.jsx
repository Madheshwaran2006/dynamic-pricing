import { useEffect, useState } from 'react';
import { Download, UploadCloud } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { errorMessage } from '../api/client';
import { fetchProducts } from '../api/products';
import { downloadTemplate, fetchDaily, generateSales, uploadSales } from '../api/sales';
import Card from '../components/Card';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';
import PageHeader from '../components/PageHeader';
import SalesTable from '../components/SalesTable';
import UploadHistory from '../components/UploadHistory';
import Segmented from '../components/Segmented';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../format';

const TABS = ['Upload Historical Sales', 'Synthetic Sales Generator'];
const errorColumns = [
  { key: 'row', label: 'Row', align: 'right' },
  { key: 'sku', label: 'SKU' },
  { key: 'message', label: 'Problem' },
];

export default function Sales() {
  const [tab, setTab] = useState(TABS[0]);
  const [products, setProducts] = useState([]);
  const [daily, setDaily] = useState([]);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null);
  const [adjustStock, setAdjustStock] = useState(false);
  const [overwrite, setOverwrite] = useState(null);
  const [settings, setSettings] = useState({ start_date: '', end_date: '', seed: '42' });
  const [confirming, setConfirming] = useState(false);
  const toast = useToast();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('admin');

  useEffect(() => {
    fetchProducts()
      .then(setProducts)
      .catch((err) => toast(errorMessage(err), 'error'));
  }, [toast]);

  useEffect(() => {
    fetchDaily()
      .then(setDaily)
      .catch((err) => toast(errorMessage(err), 'error'));
  }, [version, toast]);

  const run = async (action) => {
    setBusy(true);
    try {
      await action();
      setVersion((v) => v + 1);
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  // "adjust" is remembered so that confirming uses the same choice as the first attempt.
  const upload = (file, replace = false, adjust = adjustStock) => {
    if (!file || busy) return;
    setReport(null);
    run(async () => {
      let result;
      try {
        result = await uploadSales(file, adjust, replace);
      } catch (err) {
        const problem = err.response?.data?.error;
        if (problem?.code !== 'REPLACE_CONFIRMATION_REQUIRED') throw err;
        setOverwrite({ file, adjust, ...problem.details });
        return;
      }
      setReport({ ...result, name: file.name });
      toast(
        `Imported ${result.imported} of ${result.total_rows} rows`,
        result.imported ? 'success' : 'error',
      );
    });
  };

  const generate = () => {
    setConfirming(false);
    const body = {};
    if (settings.start_date) body.start_date = settings.start_date;
    if (settings.end_date) body.end_date = settings.end_date;
    if (settings.seed !== '') body.seed = Number(settings.seed);
    run(async () => {
      const result = await generateSales(body);
      toast(
        `Generated ${result.rows.toLocaleString('en-IN')} rows for ${result.products} products`,
      );
    });
  };

  const field = (key, label, type) => (
    <label className="block text-sm font-medium">
      {label}
      <input
        className="input mt-1"
        type={type}
        min={type === 'number' ? 0 : undefined}
        value={settings[key]}
        onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
      />
    </label>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Data"
        actions={
          isAdmin && <Segmented label="Data source" options={TABS} value={tab} onChange={setTab} />
        }
      />
      {isAdmin && tab === TABS[0] && (
        <>
          <Card>
            <label className="mb-3 flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={adjustStock}
                onChange={(e) => setAdjustStock(e.target.checked)}
              />
              <span>
                <span className="font-medium">Subtract these sales from current stock</span>
                <span className="block text-slate-500">
                  Tick for new sales, such as last month&apos;s. Leave unticked for old history.
                </span>
              </span>
            </label>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                upload(e.dataTransfer.files[0]);
              }}
              className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-line py-10 text-sm text-slate-500 focus-within:border-primary-500 hover:border-primary-500"
            >
              <UploadCloud size={32} />
              <span className="font-medium text-slate-700">
                {busy ? 'Working…' : 'Drag and drop a CSV, or click to browse'}
              </span>
              Columns: date, sku, units_sold, unit_price (max 5 MB)
              <input
                type="file"
                accept=".csv"
                className="sr-only"
                onChange={(e) => {
                  upload(e.target.files[0]);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              onClick={() => downloadTemplate().catch((err) => toast(errorMessage(err), 'error'))}
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:underline"
            >
              <Download size={16} /> Download Sample CSV Template
            </button>
          </Card>
          {report && (
            <Card title={`Validation report: ${report.name}`}>
              <p className="mb-3 text-sm text-slate-600">
                {report.imported} imported ({report.replaced} replaced existing days),{' '}
                {report.failed} rejected, out of {report.total_rows} rows.
                {report.failed > report.errors.length &&
                  ` Showing the first ${report.errors.length} problems.`}
              </p>
              {report.stock_changes.length > 0 && (
                <ul className="mb-3 divide-y divide-line text-sm">
                  {report.stock_changes.map((c) => (
                    <li key={c.sku} className="flex flex-wrap gap-x-3 py-1.5">
                      <span className="font-medium">{c.name}</span>
                      <span>
                        stock {c.before} → {c.after}
                      </span>
                      {c.shortfall > 0 && (
                        <span className="text-down-fg">
                          Sold {c.shortfall} more than recorded stock. Please count this item.
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {report.errors.length > 0 && (
                <DataTable
                  columns={errorColumns}
                  rows={report.errors}
                  rowKey="row"
                  searchable={false}
                />
              )}
            </Card>
          )}
        </>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        {isAdmin && tab === TABS[1] && (
          <Card title="Generator settings">
            <div className="space-y-4">
              {field('start_date', 'Start date', 'date')}
              {field('end_date', 'End date', 'date')}
              {field('seed', 'Random seed', 'number')}
              <p className="text-xs text-slate-500">Leave the dates empty for the last 2 years.</p>
              <button
                className="btn-primary w-full"
                disabled={busy}
                onClick={() => setConfirming(true)}
              >
                {busy ? 'Generating…' : 'Generate simulated data'}
              </button>
            </div>
          </Card>
        )}
        <Card
          title="Daily units sold (all products)"
          className={isAdmin && tab === TABS[1] ? 'lg:col-span-2' : 'lg:col-span-3'}
        >
          {daily.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={daily}>
                <CartesianGrid stroke="#E1E3E5" vertical={false} />
                <XAxis
                  dataKey="date"
                  fontSize={12}
                  minTickGap={40}
                  tickFormatter={(d) => formatDate(d).slice(3)}
                />
                <YAxis fontSize={12} />
                <Tooltip labelFormatter={formatDate} />
                <Line name="Units" dataKey="units" stroke="#33418F" strokeWidth={1.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No sales data yet" />
          )}
        </Card>
      </div>
      <UploadHistory version={version} />
      <SalesTable products={products} version={version} />
      <ConfirmDialog
        open={Boolean(overwrite)}
        title="Replace existing sales?"
        message={
          overwrite &&
          `${overwrite.existing} of ${overwrite.total} rows in ${overwrite.file.name} already have sales for that product and date. Rows with different figures: ${overwrite.changed}. Replacing keeps only the figures in this file.`
        }
        confirmLabel="Replace"
        danger
        onCancel={() => setOverwrite(null)}
        onConfirm={() => {
          const { file, adjust } = overwrite;
          setOverwrite(null);
          upload(file, true, adjust);
        }}
      />
      <ConfirmDialog
        open={confirming}
        title="Replace sales data?"
        message="This deletes all current sales for every product, including uploaded rows, and replaces them with simulated data."
        confirmLabel="Replace and generate"
        danger
        onCancel={() => setConfirming(false)}
        onConfirm={generate}
      />
    </div>
  );
}
