import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/client';
import { fetchMonths, fetchSales } from '../api/sales';
import { formatDate, formatMoney, formatMonth, monthRange } from '../format';
import Card from './Card';
import DataTable from './DataTable';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import LoadingSkeleton from './LoadingSkeleton';

const LIMIT = 15;
const columns = [
  { key: 'date', label: 'Date', sortable: false, render: (r) => formatDate(r.date) },
  { key: 'sku', label: 'SKU', sortable: false },
  { key: 'name', label: 'Product', sortable: false },
  { key: 'units_sold', label: 'Units', align: 'right', sortable: false },
  {
    key: 'unit_price',
    label: 'Unit price',
    align: 'right',
    sortable: false,
    render: (r) => formatMoney(r.unit_price),
  },
];

// Server-side filtering and paging; "version" changes whenever new data is imported.
export default function SalesTable({ products, version }) {
  const [filters, setFilters] = useState({ product_id: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [months, setMonths] = useState([]);

  useEffect(() => {
    fetchMonths()
      .then(setMonths)
      .catch(() => setMonths([]));
  }, [version]);

  const load = useCallback(async () => {
    const params = { page, limit: LIMIT };
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params[key] = value;
    });
    try {
      setResult(await fetchSales(params));
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load, version]);

  const change = (key) => (e) => {
    setFilters({ ...filters, [key]: e.target.value });
    setPage(1);
  };
  const pages = Math.max(1, Math.ceil((result?.meta.total || 0) / LIMIT));
  const summary = result?.meta.summary;

  return (
    <Card
      title="Sales records"
      actions={
        summary?.rows > 0 && (
          <span className="text-xs text-slate-500">
            {summary.rows.toLocaleString('en-IN')} rows · {summary.units.toLocaleString('en-IN')}{' '}
            units · {formatDate(summary.first_date)} to {formatDate(summary.last_date)}
          </span>
        )
      }
    >
      <div className="mb-3 flex flex-wrap gap-3">
        <select
          className="input !w-auto"
          aria-label="Product"
          value={filters.product_id}
          onChange={change('product_id')}
        >
          <option value="">All products</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          className="input !w-auto"
          aria-label="Month"
          value={
            months.find(
              (m) =>
                monthRange(m.month).from === filters.from && monthRange(m.month).to === filters.to,
            )?.month ?? ''
          }
          onChange={(e) => {
            const range = e.target.value ? monthRange(e.target.value) : { from: '', to: '' };
            setFilters({ ...filters, ...range });
            setPage(1);
          }}
        >
          <option value="">All months</option>
          {months.map((m) => (
            <option key={m.month} value={m.month}>
              {formatMonth(m.month)} ({m.units.toLocaleString('en-IN')} units)
            </option>
          ))}
        </select>
        <input
          className="input !w-auto"
          type="date"
          aria-label="From date"
          value={filters.from}
          onChange={change('from')}
        />
        <input
          className="input !w-auto"
          type="date"
          aria-label="To date"
          value={filters.to}
          onChange={change('to')}
        />
      </div>
      {error && <ErrorState message={error} onRetry={load} />}
      {!error && !result && <LoadingSkeleton rows={6} />}
      {!error && result && !result.data.length && (
        <EmptyState
          title="No sales found"
          message="Upload a CSV, generate data, or change the filters."
        />
      )}
      {!error && result?.data.length > 0 && (
        <>
          <DataTable columns={columns} rows={result.data} searchable={false} pageSize={LIMIT} />
          <div className="mt-3 flex items-center justify-end gap-3 text-sm text-slate-500">
            <button
              className="btn-secondary"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            Page {page} of {pages}
            <button
              className="btn-secondary"
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </Card>
  );
}
