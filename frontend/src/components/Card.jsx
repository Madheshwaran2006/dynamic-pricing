export default function Card({ title, actions, className = '', children }) {
  return (
    <section className={`rounded-lg border border-line bg-white p-4 shadow-card ${className}`}>
      {(title || actions) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}
