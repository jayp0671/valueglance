import { useEffect, useMemo, useState } from 'react';
import { fetchQuote } from './lib/finnhub';
import Spinner from './components/Spinner';
import StockTable from './components/StockTable';

const DEFAULT_SYMBOLS = ['AAPL', 'MSFT', 'AMZN', 'GOOGL'];
const AV_KEY = process.env.REACT_APP_ALPHA_VANTAGE_KEY;
console.log('AV key loaded?', !!process.env.REACT_APP_ALPHA_VANTAGE_KEY);

async function fetchDailySeriesAV(symbol, days = 180) {
  if (!AV_KEY) {
    const err = new Error('Alpha Vantage key missing (REACT_APP_ALPHA_VANTAGE_KEY)');
    err.status = 401;
    throw err;
  }
  const url =
    `https://www.alphavantage.co/query` +
    `?function=TIME_SERIES_DAILY_ADJUSTED&symbol=${encodeURIComponent(symbol)}` +
    `&outputsize=compact&apikey=${AV_KEY}`;
  const res = await fetch(url, { mode: 'cors', cache: 'no-store' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`AlphaVantage failed: ${symbol} [${res.status}] ${text.slice(0,200)}`);
    err.status = res.status;
    err.body = text;
    throw err;
  }
  const j = await res.json();
  if (j.Note || j['Error Message'] || j.Information) {
    const err = new Error(j.Note || j['Error Message'] || j.Information || 'AlphaVantage error');
    err.status = 429;
    throw err;
  }
  const series = j['Time Series (Daily)'];
  if (!series) return { s: 'no_data', data: [] };

  const datesAsc = Object.keys(series).sort();
  const sel = datesAsc.slice(-days);
  const data = sel.map((d) => ({
    t: new Date(d).getTime(),
    c: Number(series[d]['4. close']) || 0,
  }));
  return { s: data.length ? 'ok' : 'no_data', data, label: `${Math.min(days, sel.length)}d (1D, AV)` };
}

export default function App() {
  const [symbols, setSymbols] = useState(DEFAULT_SYMBOLS);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('symbol');
  const [sortDir, setSortDir] = useState('asc');
  const [refreshSec, setRefreshSec] = useState(120);

  const [chartSymbol, setChartSymbol] = useState(null);
  const [chartData, setChartData] = useState(null);
  const [chartLabel, setChartLabel] = useState('');
  const [chartErr, setChartErr] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('symbols');
    if (saved) setSymbols(JSON.parse(saved));
  }, []);
  useEffect(() => {
    localStorage.setItem('symbols', JSON.stringify(symbols));
  }, [symbols]);

  const loadQuotes = async () => {
    try {
      setError(null);
      setLoading(true);
      const list = await Promise.all(
        symbols.map(async (sym) => {
          const q = await fetchQuote(sym);
          return {
            symbol: sym,
            price: q.c ?? 0,
            change: q.d ?? 0,
            changePct: q.dp ?? 0,
          };
        })
      );
      setRows(list);
    } catch (e) {
      setError(e?.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuotes();
    const id = setInterval(loadQuotes, refreshSec * 1000);
    return () => clearInterval(id);
  }, [symbols.join(','), refreshSec]);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      const av = a[sortBy];
      const bv = b[sortBy];
      if (typeof av === 'string' && typeof bv === 'string') {
        return av.localeCompare(bv) * mul;
      }
      return (Number(av) - Number(bv)) * mul;
    });
    return copy;
  }, [rows, sortBy, sortDir]);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    if (!q) return sorted;
    return sorted.filter((r) => r.symbol.includes(q));
  }, [sorted, query]);

  const onSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };
  const onAddSymbol = (sym) => {
    sym = sym.toUpperCase().trim();
    if (sym && !symbols.includes(sym)) setSymbols((s) => [...s, sym]);
  };
  const onRemoveSymbol = (sym) => {
    setSymbols((s) => s.filter((x) => x !== sym));
  };

  const openChart = async (sym) => {
    setChartSymbol(sym);
    setChartData(null);
    setChartLabel('loading…');
    setChartErr('');
    try {
      const r = await fetchDailySeriesAV(sym, 180);
      if (r.s === 'ok') {
        setChartLabel(r.label || 'daily');
        setChartData(r.data);
      } else {
        setChartLabel('no data');
        setChartData([]);
      }
    } catch (e) {
      if (e.status === 429) setChartLabel('rate limited (AV 5 req/min)');
      else if (e.status === 401) setChartLabel('missing AV key');
      else setChartLabel('network/API error');
      setChartErr(e?.message || '');
      setChartData([]);
    }
  };

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8 bg-slate-950 text-slate-100 min-h-screen">
      <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Stock Dashboard - Jay Patel</h1>

        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
          <div className="flex overflow-hidden rounded-lg border border-slate-800">
            <input
              placeholder="Add symbol e.g. NFLX"
              className="bg-slate-900/60 px-3 py-2 text-sm outline-none placeholder:text-slate-500"
              onKeyDown={(e) => {
                if (e.key === 'Enter') onAddSymbol(e.target.value);
              }}
            />
            <div className="hidden items-center gap-2 px-3 text-xs text-slate-400 md:flex">
              • Auto-refresh:
              <select
                value={refreshSec}
                onChange={(e) => setRefreshSec(parseInt(e.target.value))}
                className="rounded bg-slate-800 px-2 py-1"
              >
                <option value={60}>60s</option>
                <option value={120}>2m</option>
                <option value={300}>5m</option>
              </select>
            </div>
          </div>

          <input
            className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm placeholder:text-slate-500"
            placeholder="Search symbols…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </header>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-800/50 bg-rose-900/20 p-3 text-sm text-rose-300">
          {error} — check your API key or rate limit.
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-2">
        {symbols.map((sym) => (
          <span
            key={sym}
            className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/60 px-3 py-1 text-xs"
          >
            {sym}
            <button
              onClick={() => onRemoveSymbol(sym)}
              className="text-slate-400 hover:text-slate-200"
            >
              ✕
            </button>
          </span>
        ))}
      </div>

      <div className="rounded-xl bg-slate-900/40 p-3">
        {loading ? (
          <div className="py-10 text-center"><Spinner /></div>
        ) : (
          <StockTable
            rows={filtered}
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={onSort}
            onOpenChart={openChart}
          />
        )}
      </div>

      {chartSymbol !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setChartSymbol(null)}
        >
          <div
            className="w-full max-w-3xl rounded-xl border border-slate-800 bg-slate-900 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {chartSymbol} — {chartLabel || 'loading…'}
              </h2>
              <button
                className="rounded-lg bg-slate-800 px-3 py-1 text-sm hover:bg-slate-700"
                onClick={() => setChartSymbol(null)}
              >
                Close
              </button>
            </div>

            {!chartData ? (
              <div className="py-6"><Spinner /></div>
            ) : chartData.length ? (
              <div className="h-72 w-full">
                <svg viewBox="0 0 1000 300" className="h-full w-full">
                  {(() => {
                    const min = Math.min(...chartData.map((d) => d.c));
                    const max = Math.max(...chartData.map((d) => d.c));
                    const range = max - min || 1;
                    const points = chartData
                      .map((d, i) => {
                        const x = (i / (chartData.length - 1)) * 1000;
                        const y = 300 - ((d.c - min) / range) * 300;
                        return `${x},${y}`;
                      })
                      .join(' ');
                    return (
                      <polyline
                        points={points}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                      />
                    );
                  })()}
                </svg>
              </div>
            ) : (
              <div className="py-6 text-sm text-slate-400">
                No data for this window.
                {chartErr && (
                  <div className="mt-1 text-xs text-slate-500">Details: {chartErr}</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
