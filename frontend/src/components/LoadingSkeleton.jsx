export default function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="animate-pulse space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-5 rounded bg-slate-200" />
      ))}
    </div>
  );
}
