export default function StockTable({ rows, sortBy, sortDir, onSort, onOpenChart }) {
  const Th = ({ id, right, children }) => (
    <th
      onClick={id ? () => onSort(id) : undefined}
      className={
        'px-4 py-3 text-xs font-semibold text-slate-400 select-none ' +
        (right ? 'text-right ' : 'text-left ') +
        (id ? 'cursor-pointer hover:text-slate-200' : '')
      }
    >
      <span className="inline-flex items-center gap-1">
        {children}
        {id && sortBy === id && <span>{sortDir === 'asc' ? '▲' : '▼'}</span>}
      </span>
    </th>
  );

  const CellNum = ({ value }) => (
    <td className="px-4 py-3 text-right tabular-nums">{Number(value).toFixed(2)}</td>
  );

  const CellChange = ({ value }) => {
    const v = Number(value) || 0;
    const cls =
      v > 0 ? 'text-emerald-400' : v < 0 ? 'text-rose-400' : 'text-slate-300';
    return (
      <td className={`px-4 py-3 text-right tabular-nums ${cls}`}>
        {v > 0 ? '+' : ''}{v.toFixed(2)}
      </td>
    );
  };

  const CellChangePct = ({ value }) => {
    const v = Number(value) || 0;
    const cls =
      v > 0 ? 'text-emerald-400' : v < 0 ? 'text-rose-400' : 'text-slate-300';
    return (
      <td className={`px-4 py-3 text-right tabular-nums ${cls}`}>
        {v > 0 ? '+' : ''}{v.toFixed(2)}%
      </td>
    );
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/50">
      <table className="min-w-full">
        <thead className="border-b border-slate-800/80 bg-slate-900/40">
          <tr>
            <Th id="symbol">Symbol</Th>
            <Th id="price" right>Price</Th>
            <Th id="change" right>Change</Th>
            <Th id="changePct" right>Change %</Th>
            <Th right>Chart</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.symbol} className="border-b border-slate-800/40">
              <td className="px-4 py-3 font-medium">{r.symbol}</td>
              <CellNum value={r.price} />
              <CellChange value={r.change} />
              <CellChangePct value={r.changePct} />
              <td className="px-4 py-3 text-right">
                <button
                  onClick={() => onOpenChart(r.symbol)}
                  className="rounded-md bg-slate-800 px-3 py-1 text-sm hover:bg-slate-700"
                >
                  View
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
