import { AlertTriangle } from 'lucide-react';
import Badge from './Badge';

export default function AiAnswer({ result }) {
  return (
    <div className="space-y-2 text-sm">
      <p className="whitespace-pre-wrap text-slate-800">{result.answer}</p>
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
          Check these figures, they are not in the system data: {result.unverified_numbers.join(', ')}
        </p>
      )}
    </div>
  );
}
