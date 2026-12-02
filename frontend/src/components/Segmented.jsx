export default function Segmented({ options, value, onChange, label }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex flex-wrap rounded-lg border border-line bg-white p-0.5"
    >
      {options.map((option) => (
        <button
          key={option}
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${
            value === option ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
