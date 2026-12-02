import { useEffect, useState } from 'react';
import { errorMessage } from '../api/client';
import { fetchPriceHistory } from '../api/pricing';
import { fetchProducts } from '../api/products';
import { formatDate, formatMoney } from '../format';
import Card from './Card';
import DataTable from './DataTable';
import EmptyState from './EmptyState';
import { useToast } from './Toast';

const columns = [
  { key: 'changed_at', label: 'Date', render: (r) => formatDate(r.changed_at) },
  { key: 'old_price', label: 'Old price', align: 'right', render: (r) => formatMoney(r.old_price) },
  { key: 'new_price', label: 'New price', align: 'right', render: (r) => formatMoney(r.new_price) },
  { key: 'source', label: 'Source' },
];

export default function PriceHistory({ version }) {
  const [products, setProducts] = useState([]);
  const [id, setId] = useState(null);
  const [rows, setRows] = useState([]);
  const toast = useToast();

  useEffect(() => {
    fetchProducts()
      .then((list) => {
        setProducts(list);
        setId((current) => current ?? list[0]?.id ?? null);
      })
      .catch((err) => toast(errorMessage(err), 'error'));
  }, [toast]);

  useEffect(() => {
    if (id)
      fetchPriceHistory(id)
        .then(setRows)
        .catch((err) => toast(errorMessage(err), 'error'));
  }, [id, version, toast]);

  return (
    <Card
      title="Price history"
      actions={
        <select
          className="input !w-auto"
          aria-label="History product"
          value={id ?? ''}
          onChange={(e) => setId(Number(e.target.value))}
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      }
    >
      {rows.length ? (
        <DataTable columns={columns} rows={rows} searchable={false} />
      ) : (
        <EmptyState title="No price changes yet" />
      )}
    </Card>
  );
}
