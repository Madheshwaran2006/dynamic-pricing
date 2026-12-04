import { useCallback, useEffect, useState } from 'react';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import Badge from '../components/Badge';
import Card from '../components/Card';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import Modal from '../components/Modal';
import NextMonthPlan from '../components/NextMonthPlan';
import PageHeader from '../components/PageHeader';
import Segmented from '../components/Segmented';
import Thumb from '../components/Thumb';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api/client';
import { createProduct, deleteProduct, fetchProducts, updateProduct } from '../api/products';
import { formatMoney } from '../format';

const CATEGORIES = ['Electronics', 'Fashion', 'Home & Kitchen', 'Grocery'];
const tabs = {
  All: null,
  Healthy: 'Healthy',
  Low: 'Low',
  'Out of stock': 'Out of stock',
  Overstock: 'Overstock',
};
const bars = { Healthy: 'bg-green-500', Low: 'bg-amber-500', Overstock: 'bg-blue-500' };
// name, label, input type, extra input props, optional
const fields = [
  ['name', 'Product name', 'text'],
  ['sku', 'SKU', 'text'],
  ['brand', 'Brand', 'text', {}, true],
  ['cost_price', 'Base cost (₹)', 'number', { min: 0.01, step: 0.01 }],
  ['current_price', 'Current price (₹)', 'number', { min: 0.01, step: 0.01 }],
  ['min_margin_pct', 'Minimum margin (%)', 'number', { min: 0, step: 0.1 }],
  ['stock_qty', 'Stock quantity', 'number', { min: 0, step: 1 }],
  ['reorder_level', 'Reorder level', 'number', { min: 0, step: 1 }],
];
const numeric = fields.filter((f) => f[2] === 'number').map((f) => f[0]);
const minPrice = (r) => Math.ceil(r.cost_price * (1 + r.min_margin_pct / 100));

export default function Products() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [tab, setTab] = useState('All');
  const [category, setCategory] = useState('All categories');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const toast = useToast();
  const { hasRole } = useAuth();
  const canEdit = hasRole('admin');

  const load = useCallback(async () => {
    try {
      setRows(await fetchProducts());
      setLoadError('');
    } catch (err) {
      setLoadError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const categories = [...new Set([...CATEGORIES, ...rows.map((r) => r.category)])];
  const visible = rows.filter(
    (r) =>
      (!tabs[tab] || r.stock_status === tabs[tab]) &&
      (category === 'All categories' || r.category === category),
  );

  const openForm = (product) => {
    setFormError('');
    setEditing(product);
  };
  const closeForm = useCallback(() => setEditing(null), []);

  const save = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    numeric.forEach((key) => {
      body[key] = Number(body[key]);
    });
    body.brand = body.brand.trim() || null;
    setSaving(true);
    setFormError('');
    try {
      await (editing.id ? updateProduct(editing.id, body) : createProduct(body));
      toast(editing.id ? 'Product updated' : 'Product added');
      closeForm();
      await load();
    } catch (err) {
      const details = err.response?.data?.error?.details;
      setFormError(
        details
          ? Object.entries(details)
              .map(([field, messages]) => `${field}: ${messages[0]}`)
              .join('; ')
          : errorMessage(err),
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const { id, name, sales } = deleting;
    setDeleting(null);
    try {
      await deleteProduct(id, Boolean(sales));
      toast('Product deleted');
      await load();
    } catch (err) {
      const problem = err.response?.data?.error;
      if (problem?.code === 'HAS_SALES') {
        // Ask a second time, now saying what would be lost.
        setDeleting({ id, name, sales: problem.details.sales });
      } else toast(errorMessage(err), 'error');
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Product',
      searchKeys: ['sku'],
      render: (r) => (
        <div className="flex items-center gap-3">
          <Thumb />
          <div>
            <p className="font-medium text-slate-900">{r.name}</p>
            <p className="text-xs text-slate-500">{r.sku}</p>
          </div>
        </div>
      ),
    },
    { key: 'category', label: 'Category' },
    {
      key: 'cost_price',
      label: 'Base Cost',
      align: 'right',
      render: (r) => formatMoney(r.cost_price),
    },
    {
      key: 'current_price',
      label: 'Current Price',
      align: 'right',
      render: (r) => formatMoney(r.current_price),
    },
    {
      key: 'guardrails',
      sortable: false,
      label: 'Min / Max Guardrails',
      render: (r) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-slate-600">
          <Lock size={14} /> {formatMoney(minPrice(r))} –{' '}
          {formatMoney(Math.round(r.current_price * 1.15))}
        </span>
      ),
    },
    {
      key: 'stock_qty',
      label: 'Stock Availability',
      render: (r) => (
        <div className="w-40">
          <div className="mb-1 flex items-center justify-between">
            <span>{r.stock_qty}</span>
            <Badge>{r.stock_status}</Badge>
          </div>
          <div className="h-1.5 rounded-full bg-line">
            <div
              className={`h-full rounded-full ${bars[r.stock_status] || ''}`}
              style={{ width: `${Math.min(100, r.stock_qty / 3)}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'days_of_stock',
      label: 'Days Left',
      align: 'right',
      render: (r) => (r.days_of_stock === null ? '—' : Math.round(r.days_of_stock)),
    },
  ];
  if (canEdit) {
    columns.push({
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (r) => (
        <div className="flex gap-3 text-slate-500">
          <button aria-label={`Edit ${r.name}`} onClick={() => openForm(r)}>
            <Pencil size={16} />
          </button>
          <button
            aria-label={`Delete ${r.name}`}
            className="hover:text-down-fg"
            onClick={() => setDeleting(r)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
    });
  }

  return (
    <>
      <PageHeader
        title="Products & Inventory"
        actions={
          canEdit && (
            <button
              className="btn-primary"
              onClick={() =>
                openForm({
                  category: CATEGORIES[0],
                  min_margin_pct: 15,
                  stock_qty: 0,
                  reorder_level: 20,
                })
              }
            >
              <Plus size={16} /> Add Product
            </button>
          )
        }
      />
      <Card>
        <div className="mb-4 flex flex-wrap justify-between gap-3">
          <Segmented
            label="Stock filter"
            options={Object.keys(tabs)}
            value={tab}
            onChange={setTab}
          />
          <select
            className="input !w-auto"
            aria-label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {['All categories', ...categories].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        {loading && <LoadingSkeleton rows={8} />}
        {!loading && loadError && <ErrorState message={loadError} onRetry={load} />}
        {!loading && !loadError && <DataTable columns={columns} rows={visible} pageSize={8} />}
      </Card>
      <NextMonthPlan products={rows} onUpdated={load} />

      <Modal
        open={Boolean(editing)}
        title={editing?.id ? 'Edit product' : 'Add product'}
        onClose={closeForm}
      >
        {editing && (
          <form onSubmit={save} className="space-y-3">
            {fields.map(([name, label, type, props, optional]) => (
              <label key={name} className="block text-sm font-medium">
                {label}
                <input
                  className="input mt-1"
                  name={name}
                  type={type}
                  required={!optional}
                  defaultValue={editing[name] ?? ''}
                  {...props}
                />
              </label>
            ))}
            <label className="block text-sm font-medium">
              Category
              <select className="input mt-1" name="category" defaultValue={editing.category}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            {formError && (
              <p role="alert" className="text-sm text-down-fg">
                {formError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-secondary" onClick={closeForm}>
                Cancel
              </button>
              <button className="btn-primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        )}
      </Modal>
      <ConfirmDialog
        open={Boolean(deleting)}
        title={deleting?.sales ? 'This product has sales history' : 'Delete product'}
        message={
          deleting?.sales
            ? `${deleting.name} has sales history (records: ${deleting.sales}). Deleting it permanently removes the sales and its price history. This cannot be undone.`
            : `Delete ${deleting?.name}?`
        }
        confirmLabel={deleting?.sales ? 'Delete product and sales' : 'Delete'}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </>
  );
}
