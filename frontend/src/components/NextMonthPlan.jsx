import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { runAnalysis } from '../api/analysis';
import { errorMessage } from '../api/client';
import { runPricing } from '../api/pricing';
import { fetchPlan } from '../api/products';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatMoney } from '../format';
import Badge from './Badge';
import Card from './Card';
import DataTable from './DataTable';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import LoadingSkeleton from './LoadingSkeleton';
import { useToast } from './Toast';

const unknown = (v) => (v === null ? '—' : v);

const columns = [
  { key: 'name', label: 'Product', searchKeys: ['sku'] },
  { key: 'stock_qty', label: 'Stock now', align: 'right' },
  {
    key: 'expected_demand',
    label: 'Expected sales',
    align: 'right',
    render: (r) => unknown(r.expected_demand),
  },
  {
    key: 'order_qty',
    label: 'Order',
    align: 'right',
    render: (r) => <strong>{unknown(r.order_qty)}</strong>,
  },
  {
    key: 'trend_label',
    label: 'Demand',
    render: (r) => (r.trend_label ? <Badge>{r.trend_label}</Badge> : '—'),
  },
  {
    key: 'recommended_price',
    label: 'Price advice',
    render: (r) =>
      r.recommended_price
        ? `${formatMoney(r.current_price)} → ${formatMoney(r.recommended_price)}`
        : 'No change pending',
  },
];

// "products" changes whenever stock is edited, which reloads the plan.
export default function NextMonthPlan({ products, onUpdated }) {
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const { hasRole } = useAuth();

  const load = useCallback(async () => {
    try {
      setPlan(await fetchPlan());
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, products]);

  const update = async () => {
    setBusy(true);
    try {
      await runAnalysis();
      await runPricing();
      toast('Forecast and price advice updated');
      await onUpdated();
      await load();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      className="mt-6"
      title="Next month plan"
      actions={
        hasRole('manager') && (
          <button className="btn-secondary" disabled={busy} onClick={update}>
            <RefreshCw size={16} className={busy ? 'animate-spin' : ''} />
            {busy ? 'Updating…' : 'Update plan'}
          </button>
        )
      }
    >
      {error && <ErrorState message={error} onRetry={load} />}
      {!error && !plan && <LoadingSkeleton rows={4} />}
      {!error && plan && !plan.from && (
        <EmptyState
          title="No forecast yet"
          message="After uploading sales, press Update plan to forecast the next 30 days."
        />
      )}
      {!error && plan?.from && (
        <>
          <p className="mb-3 text-sm text-slate-500">
            Forecast for {formatDate(plan.from)} to {formatDate(plan.to)}. Order = expected sales
            plus {plan.safety_pct}% safety stock, minus current stock.
          </p>
          <DataTable columns={columns} rows={plan.items} pageSize={12} />
        </>
      )}
    </Card>
  );
}
