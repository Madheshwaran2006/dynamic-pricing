import { useState } from 'react';
import { Download, UploadCloud } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Badge from '../components/Badge';
import Card from '../components/Card';
import DataTable from '../components/DataTable';
import PageHeader from '../components/PageHeader';
import Segmented from '../components/Segmented';
import { useToast } from '../components/Toast';
import { uploadPreview } from '../data/uiMockData';
import { formatDate, formatMoney } from '../format';

const TABS = ['Upload Historical Sales', 'Synthetic Sales Generator'];
const sliders = [
  ['horizon', 'Forecast Horizon', 30, 365, 'days'],
  ['season', 'Seasonality Amplitude', 0, 100, '%'],
  ['noise', 'Demand Volatility', 0, 100, '%'],
  ['sensitivity', 'Price Sensitivity', 0, 100, '%'],
];

// Draws a preview curve only; the real simulator lives in the ML service.
const simulate = ({ horizon, season, noise, sensitivity }) =>
  Array.from({ length: horizon }, (_, i) => ({
    day: i + 1,
    units: Math.max(
      0,
      Math.round(
        100 + season * 0.6 * Math.sin(i / 14) + noise * 0.4 * Math.sin(i * 2.7) - sensitivity * 0.3 * Math.sin(i / 7),
      ),
    ),
  }));

const columns = [
  { key: 'date', label: 'Date', render: (r) => formatDate(r.date) },
  { key: 'sku', label: 'SKU' },
  { key: 'units', label: 'Units', align: 'right' },
  { key: 'price', label: 'Unit price', align: 'right', render: (r) => formatMoney(r.price) },
  { key: 'status', label: 'Validation', render: (r) => <Badge tone={r.status === 'Valid' ? 'green' : 'red'}>{r.status}</Badge> },
];

export default function Sales() {
  const [tab, setTab] = useState(TABS[0]);
  const [settings, setSettings] = useState({ horizon: 180, season: 40, noise: 20, sensitivity: 30 });
  const [preview, setPreview] = useState(() => simulate(settings));
  const [fileName, setFileName] = useState('');
  const toast = useToast();

  const pick = (file) => {
    if (!file) return;
    setFileName(file.name);
    toast('File selected. Upload is not connected yet.');
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob(['date,sku,units_sold,unit_price\n'], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: 'sales_template.csv' }).click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Sales Data" actions={<Segmented label="Data source" options={TABS} value={tab} onChange={setTab} />} />
      {tab === TABS[0] ? (
        <>
          <Card>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                pick(e.dataTransfer.files[0]);
              }}
              className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-line py-10 text-sm text-slate-500 focus-within:border-primary-500 hover:border-primary-500"
            >
              <UploadCloud size={32} />
              <span className="font-medium text-slate-700">{fileName || 'Drag and drop a CSV, or click to browse'}</span>
              Columns: date, sku, units_sold, unit_price
              <input type="file" accept=".csv" className="sr-only" onChange={(e) => pick(e.target.files[0])} />
            </label>
            <button onClick={downloadTemplate} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:underline">
              <Download size={16} /> Download Sample CSV Template
            </button>
          </Card>
          <Card title="Example of validated rows">
            <DataTable columns={columns} rows={uploadPreview} searchable={false} />
          </Card>
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Generator settings">
            <div className="space-y-4">
              {sliders.map(([key, label, min, max, unit]) => (
                <label key={key} className="block text-sm">
                  <span className="flex justify-between font-medium">
                    {label}
                    <span className="text-slate-500">
                      {settings[key]} {unit}
                    </span>
                  </span>
                  <input
                    type="range"
                    className="w-full"
                    min={min}
                    max={max}
                    value={settings[key]}
                    onChange={(e) => setSettings({ ...settings, [key]: Number(e.target.value) })}
                  />
                </label>
              ))}
              <button
                className="btn-primary w-full"
                onClick={() => {
                  setPreview(simulate(settings));
                  toast('Preview updated (nothing saved)');
                }}
              >
                Generate Preview
              </button>
            </div>
          </Card>
          <Card title="Simulated demand preview" className="lg:col-span-2">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={preview}>
                <CartesianGrid stroke="#E1E3E5" vertical={false} />
                <XAxis dataKey="day" fontSize={12} minTickGap={24} />
                <YAxis fontSize={12} />
                <Tooltip labelFormatter={(d) => `Day ${d}`} />
                <Line name="Units" dataKey="units" stroke="#4F46E5" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </div>
      )}
    </div>
  );
}
