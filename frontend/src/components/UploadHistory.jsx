import { useEffect, useState } from 'react';
import { errorMessage } from '../api/client';
import { fetchUpload, fetchUploads } from '../api/sales';
import { formatDate, formatDateTime, formatMoney } from '../format';
import Card from './Card';
import DataTable from './DataTable';
import EmptyState from './EmptyState';
import LoadingSkeleton from './LoadingSkeleton';
import { useToast } from './Toast';

const productColumns = [
  { key: 'name', label: 'Product', searchKeys: ['sku'] },
  { key: 'units', label: 'Units sold', align: 'right' },
  { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => formatMoney(r.revenue) },
];
const rowColumns = [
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
const LIMIT = 15;

// Switch between past uploads. "version" changes after a new upload, which selects it.
export default function UploadHistory({ version }) {
  const [uploads, setUploads] = useState(null);
  const [selected, setSelected] = useState({ id: null, page: 1 });
  const [detail, setDetail] = useState(null);
  const toast = useToast();

  useEffect(() => {
    fetchUploads()
      .then((list) => {
        setUploads(list);
        setSelected({ id: list[0]?.id ?? null, page: 1 });
      })
      .catch((err) => toast(errorMessage(err), 'error'));
  }, [version, toast]);

  useEffect(() => {
    if (!selected.id) return undefined;
    let stale = false;
    fetchUpload(selected.id, selected.page)
      .then((result) => !stale && setDetail(result))
      .catch((err) => !stale && toast(errorMessage(err), 'error'));
    return () => {
      stale = true;
    };
  }, [selected, toast]);

  const upload = detail?.data.id === selected.id ? detail.data : null;
  const pages = Math.max(1, Math.ceil((detail?.meta.total || 0) / LIMIT));

  return (
    <Card
      title="Upload history"
      actions={
        uploads?.length > 0 && (
          <select
            className="input !w-auto"
            aria-label="Past upload"
            value={selected.id ?? ''}
            onChange={(e) => setSelected({ id: Number(e.target.value), page: 1 })}
          >
            {uploads.map((u) => (
              <option key={u.id} value={u.id}>
                {formatDateTime(u.uploaded_at)} · {u.filename}
              </option>
            ))}
          </select>
        )
      }
    >
      {!uploads && <LoadingSkeleton rows={3} />}
      {uploads && !uploads.length && (
        <EmptyState title="No uploads yet" message="Each CSV you upload will be listed here." />
      )}
      {uploads?.length > 0 && !upload && <LoadingSkeleton rows={5} />}
      {upload && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            {upload.first_date
              ? `Sales from ${formatDate(upload.first_date)} to ${formatDate(upload.last_date)}: ${upload.units} units, ${formatMoney(upload.revenue)}. `
              : ''}
            {upload.imported} rows imported, {upload.failed} rejected.{' '}
            {upload.adjusted_stock ? 'Stock was subtracted.' : 'Stock was not changed.'}
            {upload.uploaded_by && ` Uploaded by ${upload.uploaded_by}.`}
          </p>
          {upload.stock_changes.length > 0 && (
            <p className="text-sm">
              {upload.stock_changes.map((c) => `${c.name}: ${c.before} → ${c.after}`).join(' · ')}
            </p>
          )}
          {upload.errors.length > 0 && (
            <ul className="text-sm text-down-fg">
              {upload.errors.slice(0, 5).map((e) => (
                <li key={e.row}>
                  Row {e.row}: {e.message}
                </li>
              ))}
            </ul>
          )}
          {upload.products.length > 0 && (
            <>
              <h3 className="text-sm font-semibold">Total by product</h3>
              <DataTable
                columns={productColumns}
                rows={upload.products}
                rowKey="sku"
                searchable={false}
              />
              <h3 className="text-sm font-semibold">Rows in this file</h3>
              <DataTable
                key={`${selected.id}-${selected.page}`}
                columns={rowColumns}
                rows={upload.rows}
                searchable={false}
                pageSize={LIMIT}
              />
              <div className="flex items-center justify-end gap-3 text-sm text-slate-500">
                <button
                  className="btn-secondary"
                  disabled={selected.page <= 1}
                  onClick={() => setSelected({ ...selected, page: selected.page - 1 })}
                >
                  Previous
                </button>
                Page {selected.page} of {pages}
                <button
                  className="btn-secondary"
                  disabled={selected.page >= pages}
                  onClick={() => setSelected({ ...selected, page: selected.page + 1 })}
                >
                  Next
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
