import { useState } from 'react';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import Badge from '../components/Badge';
import Card from '../components/Card';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import Segmented from '../components/Segmented';
import Thumb from '../components/Thumb';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { categories, products, stockStatus } from '../data/uiMockData';
import { formatMoney } from '../format';

const tabs = { All: null, 'In Stock': 'In stock', 'Low Stock': 'Low stock', Overstock: 'Overstock' };
const bars = { 'In stock': 'bg-green-500', 'Low stock': 'bg-amber-500', Overstock: 'bg-blue-500' };
const fields = [
  ['name', 'Product name', 'text'],
  ['sku', 'SKU', 'text'],
  ['cost', 'Base cost (₹)', 'number'],
  ['price', 'Current price (₹)', 'number'],
  ['stock', 'Stock quantity', 'number'],
];

export default function Products() {
  const [rows, setRows] = useState(products);
  const [tab, setTab] = useState('All');
  const [category, setCategory] = useState('All categories');
  const [selected, setSelected] = useState([]);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const toast = useToast();
  const { hasRole } = useAuth();
  const canEdit = hasRole('admin');

  const visible = rows.filter(
    (r) => (!tabs[tab] || r.status === tabs[tab]) && (category === 'All categories' || r.category === category),
  );

  const save = (e) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.target));
    const [cost, price, stock] = [form.cost, form.price, form.stock].map(Number);
    const next = {
      ...editing,
      ...form,
      cost,
      price,
      stock,
      min: Math.ceil(cost * 1.15),
      max: Math.round(price * 1.15),
      status: stockStatus(stock),
    };
    setRows(editing.id ? rows.map((r) => (r.id === editing.id ? next : r)) : [{ ...next, id: Date.now() }, ...rows]);
    toast(editing.id ? 'Product updated (sample data only)' : 'Product added (sample data only)');
    setEditing(null);
  };

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const columns = [
    {
      key: 'select',
      label: '',
      sortable: false,
      render: (r) => (
        <input type="checkbox" aria-label={`Select ${r.name}`} checked={selected.includes(r.id)} onChange={() => toggle(r.id)} />
      ),
    },
    {
      key: 'name',
      label: 'Product',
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
    { key: 'cost', label: 'Base Cost', align: 'right', render: (r) => formatMoney(r.cost) },
    { key: 'price', label: 'Current Price', align: 'right', render: (r) => formatMoney(r.price) },
    {
      key: 'min',
      label: 'Min / Max Guardrails',
      render: (r) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-slate-600">
          <Lock size={14} /> {formatMoney(r.min)} – {formatMoney(r.max)}
        </span>
      ),
    },
    {
      key: 'stock',
      label: 'Stock Availability',
      render: (r) => (
        <div className="w-40">
          <div className="mb-1 flex items-center justify-between">
            <span>{r.stock}</span>
            <Badge>{r.status}</Badge>
          </div>
          <div className="h-1.5 rounded-full bg-line">
            <div className={`h-full rounded-full ${bars[r.status] || ''}`} style={{ width: `${Math.min(100, r.stock / 3)}%` }} />
          </div>
        </div>
      ),
    },
  ];
  if (canEdit) {
    columns.push({
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (r) => (
        <div className="flex gap-3 text-slate-500">
          <button aria-label={`Edit ${r.name}`} onClick={() => setEditing(r)}>
            <Pencil size={16} />
          </button>
          <button aria-label={`Delete ${r.name}`} className="hover:text-down-fg" onClick={() => setDeleting(r)}>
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
        subtitle={selected.length ? `${selected.length} selected` : undefined}
        actions={
          canEdit && (
            <button className="btn-primary" onClick={() => setEditing({ category: categories[0] })}>
              <Plus size={16} /> Add Product
            </button>
          )
        }
      />
      <Card>
        <div className="mb-4 flex flex-wrap justify-between gap-3">
          <Segmented label="Stock filter" options={Object.keys(tabs)} value={tab} onChange={setTab} />
          <select className="input !w-auto" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {['All categories', ...categories].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <DataTable columns={columns} rows={visible} pageSize={8} />
      </Card>

      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit product' : 'Add product'} onClose={() => setEditing(null)}>
        {editing && (
          <form onSubmit={save} className="space-y-3">
            {fields.map(([name, label, type]) => (
              <label key={name} className="block text-sm font-medium">
                {label}
                <input
                  className="input mt-1"
                  name={name}
                  type={type}
                  min={type === 'number' ? 0 : undefined}
                  required
                  defaultValue={editing[name]}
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
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className="btn-primary">Save</button>
            </div>
          </form>
        )}
      </Modal>
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete product"
        message={`Delete ${deleting?.name}?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          setRows(rows.filter((r) => r.id !== deleting.id));
          setDeleting(null);
          toast('Product deleted (sample data only)');
        }}
      />
    </>
  );
}
