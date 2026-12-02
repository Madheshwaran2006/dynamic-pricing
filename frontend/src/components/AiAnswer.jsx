import { AlertTriangle } from 'lucide-react';
import Badge from './Badge';

// Models answer with light markdown. Show **bold** and bullets as text, never as HTML.
function RichText({ text }) {
  const parts = text
    .replace(/^\s*[*-]\s+/gm, '• ')
    .replace(/^#+\s*/gm, '')
    .split('**');
  return (
    <p className="whitespace-pre-wrap text-slate-800">
      {parts.map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))}
    </p>
  );
}

export default function AiAnswer({ result }) {
  return (
    <div className="space-y-2 text-sm">
      <RichText text={result.answer} />
      {(result.sources?.length > 0 || result.tools_used?.length > 0) && (
        <div className="flex flex-wrap gap-1">
          {result.sources?.map((s) => (
            <Badge key={s} tone="blue">
              {s}
            </Badge>
          ))}
          {[...new Set(result.tools_used)].map((t) => (
            <Badge key={t} tone="gray">
              live data: {t.replace('get_', '').replaceAll('_', ' ')}
            </Badge>
          ))}
        </div>
      )}
      {result.unverified_numbers?.length > 0 && (
        <p className="flex gap-1 text-xs text-amber-700">
          <AlertTriangle size={14} className="shrink-0" />
          Check these figures, they are not in the system data:{' '}
          {result.unverified_numbers.join(', ')}
        </p>
      )}
    </div>
  );
}
