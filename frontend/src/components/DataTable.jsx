import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import EmptyState from './EmptyState';

// columns: [{ key, label, render?(row), align?: 'right', sortable?: false, searchKeys?: [] }]
// Searches, sorts and paginates the rows it is given (client side).
export default function DataTable({
  columns,
  rows,
  rowKey = 'id',
  pageSize = 10,
  searchable = true,
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(null);
  const [page, setPage] = useState(1);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? rows.filter((row) =>
          columns
            .flatMap((c) => [c.key, ...(c.searchKeys || [])])
            .some((key) =>
              String(row[key] ?? '')
                .toLowerCase()
                .includes(q),
            ),
        )
      : rows;
    if (!sort) return filtered;
    return [...filtered].sort(
      (a, b) =>
        sort.dir *
        String(a[sort.key] ?? '').localeCompare(String(b[sort.key] ?? ''), 'en', { numeric: true }),
    );
  }, [rows, columns, query, sort]);

  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const current = Math.min(page, pages);
  const slice = visible.slice((current - 1) * pageSize, current * pageSize);

  const toggleSort = (key) => setSort((s) => ({ key, dir: s?.key === key ? -s.dir : 1 }));

  return (
    <div>
      {searchable && (
        <input
          className="input mb-3 max-w-xs"
          placeholder="Search…"
          aria-label="Search table"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-slate-500">
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`px-3 py-2 font-medium ${c.align === 'right' ? 'text-right' : ''}`}
                >
                  {c.sortable === false ? (
                    c.label
                  ) : (
                    <button
                      className="inline-flex items-center gap-1"
                      onClick={() => toggleSort(c.key)}
                    >
                      {c.label}
                      {sort?.key === c.key &&
                        (sort.dir === 1 ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.map((row) => (
              <tr key={row[rowKey]} className="border-b border-slate-100 hover:bg-[#F9FAFB]">
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`px-3 py-2 ${c.align === 'right' ? 'text-right' : ''}`}
                  >
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!slice.length && <EmptyState title="No matching records" />}
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-3 text-sm text-slate-500">
          <button
            className="btn-secondary"
            disabled={current === 1}
            onClick={() => setPage(current - 1)}
          >
            Previous
          </button>
          Page {current} of {pages}
          <button
            className="btn-secondary"
            disabled={current === pages}
            onClick={() => setPage(current + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
