import { useCallback, useEffect, useState } from 'react';
import { Check, Play, SlidersHorizontal, HelpCircle, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { explainRecommendation } from '../api/ai';
import { errorMessage } from '../api/client';
import AiAnswer from '../components/AiAnswer';
import { decide, fetchRecommendations, runPricing } from '../api/pricing';
import Badge from '../components/Badge';
import Card from '../components/Card';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import Drawer from '../components/Drawer';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import LoadingSkeleton from '../components/LoadingSkeleton';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import PriceHistory from '../components/PriceHistory';
import PriceSimulator from '../components/PriceSimulator';
import Segmented from '../components/Segmented';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { formatMoney, formatPercent } from '../format';

const STATUSES = ['pending', 'approved', 'rejected'];

export default function Pricing() {
  const [status, setStatus] = useState('pending');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [skipped, setSkipped] = useState([]);
  const [running, setRunning] = useState(false);
  const [selected, setSelected] = useState([]);
  const [bulk, setBulk] = useState(false);
  const [deciding, setDeciding] = useState(null);
  const [note, setNote] = useState('');
  const [simulating, setSimulating] = useState(null);
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const [explaining, setExplaining] = useState(null);
  const toast = useToast();
  const { hasRole } = useAuth();
  const canDecide = hasRole('manager');

  const load = useCallback(async () => {
    try {
      setRows(await fetchRecommendations(status));
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [status]);

  useEffect(() => {
    setRows(null);
    setSelected([]);
    load();
  }, [load]);

  const refresh = async () => {
    setSelected([]);
    await load();
    setVersion((v) => v + 1);
  };

  const run = async () => {
    setRunning(true);
    try {
      const result = await runPricing();
      setSkipped(result.skipped);
      toast(`${result.created} recommendation(s) created`);
      setStatus('pending');
      await refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setRunning(false);
    }
  };

  const apply = async (ids, action, text) => {
    let done = 0;
    for (const id of ids) {
      try {
        await decide(id, action, text);
        done += 1;
      } catch (err) {
        toast(errorMessage(err), 'error');
      }
    }
    if (done) toast(`${done} recommendation(s) ${action === 'approve' ? 'approved' : 'rejected'}`);
    await refresh();
  };

  const closeExplain = useCallback(() => setExplaining(null), []);
  const explain = async (rec) => {
    setExplaining({ rec });
    // Ignore the reply if the dialog was closed or another product was opened meanwhile.
    const finish = (extra) =>
      setExplaining((current) => (current?.rec.id === rec.id ? { rec, ...extra } : current));
    try {
      finish({ result: await explainRecommendation(rec.id) });
    } catch (err) {
      finish({ error: errorMessage(err) });
    }
  };

  const closeModal = useCallback(() => setDeciding(null), []);
  const ask = (rec, action) => {
    setNote('');
    setDeciding({ rec, action });
  };
  const toggle = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const pending = status === 'pending';

  const columns = [
    {
      key: 'name',
      label: 'Product & Stock',
      searchKeys: ['sku'],
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.name}</p>
          <div className="mt-1 flex gap-1">
            {r.stock_status && <Badge>{r.stock_status}</Badge>}
            {r.trend_label && <Badge>{r.trend_label}</Badge>}
          </div>
        </div>
      ),
    },
    {
      key: 'original_price',
      label: 'Original',
      align: 'right',
      render: (r) => (
        <span className="text-slate-400 line-through">{formatMoney(r.original_price)}</span>
      ),
    },
    {
      key: 'recommended_price',
      label: 'Recommended',
      align: 'right',
      render: (r) => <strong className="text-slate-900">{formatMoney(r.recommended_price)}</strong>,
    },
    {
      key: 'change_pct',
      label: 'Change',
      align: 'right',
      render: (r) => (
        <Badge tone={r.change_pct > 0 ? 'green' : 'red'}>{formatPercent(r.change_pct)}</Badge>
      ),
    },
    {
      key: 'expected_profit_recommended',
      label: '30-day profit',
      align: 'right',
      render: (r) => (
        <div className="whitespace-nowrap">
          <p className="font-medium">{formatMoney(r.expected_profit_recommended)}</p>
          <p className="text-xs text-slate-500">was {formatMoney(r.expected_profit_original)}</p>
        </div>
      ),
    },
    {
      key: 'reason',
      label: 'Reason',
      sortable: false,
      render: (r) => (
        <p className="min-w-[16rem] max-w-sm text-xs text-slate-600">
          {r.reason.replace(/ \(elasticity [^)]*\)/, '')}
          {r.manager_note && <span className="mt-1 block italic">Note: {r.manager_note}</span>}
          <button
            className="mt-1 flex items-center gap-1 font-medium text-primary-600 hover:underline"
            onClick={() => explain(r)}
          >
            <HelpCircle size={13} /> Explain
          </button>
        </p>
      ),
    },
  ];
  if (pending) {
    if (canDecide) {
      columns.unshift({
        key: 'select',
        label: '',
        sortable: false,
        render: (r) => (
          <input
            type="checkbox"
            aria-label={`Select ${r.name}`}
            checked={selected.includes(r.id)}
            onChange={() => toggle(r.id)}
          />
        ),
      });
    }
    columns.push({
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (r) => (
        <div className="flex gap-2">
          {canDecide && (
            <>
              <button
                className="btn-primary !px-2"
                aria-label={`Approve ${r.name}`}
                title="Approve"
                onClick={() => ask(r, 'approve')}
              >
                <Check size={16} />
              </button>
              <button
                className="btn-secondary !px-2"
                aria-label={`Reject ${r.name}`}
                title="Reject"
                onClick={() => ask(r, 'reject')}
              >
                <X size={16} />
              </button>
            </>
          )}
          <button
            className="btn-secondary !px-2"
            aria-label={`Simulate ${r.name}`}
            title="Simulate"
            onClick={() => {
              setSimulating(r);
              setOpen(true);
            }}
          >
            <SlidersHorizontal size={16} />
          </button>
        </div>
      ),
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pricing"
        actions={
          <>
            <Segmented label="Status" options={STATUSES} value={status} onChange={setStatus} />
            {canDecide && (
              <>
                <button className="btn-secondary" disabled={running} onClick={run}>
                  <Play size={16} /> {running ? 'Running…' : 'Run pricing engine'}
                </button>
                <button
                  className="btn-primary"
                  disabled={!selected.length}
                  onClick={() => setBulk(true)}
                >
                  Approve Selected
                </button>
              </>
            )}
          </>
        }
      />
      <Card>
        {error && <ErrorState message={error} onRetry={load} />}
        {!error && !rows && <LoadingSkeleton rows={6} />}
        {!error && rows && !rows.length && (
          <EmptyState
            title={`No ${status} recommendations`}
            message={
              pending ? 'Press Run pricing engine after the analysis has been run.' : undefined
            }
          />
        )}
        {!error && rows?.length > 0 && <DataTable columns={columns} rows={rows} pageSize={12} />}
      </Card>
      {skipped.length > 0 && (
        <Card title="No change recommended (last run)">
          <ul className="divide-y divide-line text-sm">
            {skipped.map((s) => (
              <li key={s.product_id} className="flex flex-wrap gap-x-3 py-2">
                <span className="font-medium">{s.name}</span>
                <span className="text-slate-500">{s.reason}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {rows?.length > 0 && (
        <Card title="Original vs recommended price">
          <ResponsiveContainer width="100%" height={340}>
            <BarChart data={rows} margin={{ bottom: 70 }}>
              <CartesianGrid stroke="#E1E3E5" vertical={false} />
              <XAxis dataKey="name" interval={0} angle={-30} textAnchor="end" fontSize={11} />
              <YAxis fontSize={12} tickFormatter={formatMoney} width={70} />
              <Tooltip formatter={formatMoney} />
              <Legend verticalAlign="top" />
              <Bar name="Original" dataKey="original_price" fill="#94A3B8" radius={[3, 3, 0, 0]} />
              <Bar
                name="Recommended"
                dataKey="recommended_price"
                fill="#33418F"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}
      <PriceHistory version={version} />

      <Modal
        open={Boolean(deciding)}
        title={deciding?.action === 'approve' ? 'Approve price' : 'Reject recommendation'}
        onClose={closeModal}
        footer={
          <>
            <button className="btn-secondary" onClick={closeModal}>
              Cancel
            </button>
            <button
              className={deciding?.action === 'approve' ? 'btn-primary' : 'btn-danger'}
              onClick={() => {
                const { rec, action } = deciding;
                closeModal();
                apply([rec.id], action, note.trim());
              }}
            >
              {deciding?.action === 'approve' ? 'Approve' : 'Reject'}
            </button>
          </>
        }
      >
        {deciding && (
          <>
            <p className="mb-3 text-sm text-slate-600">
              {deciding.rec.name}: {formatMoney(deciding.rec.original_price)} →{' '}
              {formatMoney(deciding.rec.recommended_price)}
            </p>
            <label className="block text-sm font-medium">
              Note (optional)
              <textarea
                className="input mt-1"
                rows={3}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </>
        )}
      </Modal>
      <Modal
        open={Boolean(explaining)}
        title={`Explanation: ${explaining?.rec.name}`}
        onClose={closeExplain}
      >
        {explaining?.result && <AiAnswer result={explaining.result} />}
        {explaining?.error && <p className="text-sm text-down-fg">{explaining.error}</p>}
        {explaining && !explaining.result && !explaining.error && (
          <p className="animate-pulse text-sm text-slate-500">Writing… this can take a minute.</p>
        )}
      </Modal>
      <ConfirmDialog
        open={bulk}
        title="Approve selected prices"
        message={`Change the live price of ${selected.length} product(s)?`}
        confirmLabel="Approve"
        onCancel={() => setBulk(false)}
        onConfirm={() => {
          setBulk(false);
          apply(selected, 'approve');
        }}
      />
      <Drawer open={open} title="Price simulator" onClose={() => setOpen(false)}>
        {simulating && <PriceSimulator key={simulating.id} rec={simulating} />}
      </Drawer>
    </div>
  );
}
