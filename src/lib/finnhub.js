const FH_BASE = 'https://finnhub.io/api/v1';
const FH_KEY = process.env.REACT_APP_FINNHUB_KEY;
const AV_KEY = process.env.REACT_APP_ALPHA_VANTAGE_KEY;

async function getJson(url, label) {
  const res = await fetch(url, { mode: 'cors', cache: 'no-store' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`${label} [${res.status}] ${text.slice(0, 200)}`);
    err.status = res.status;
    err.body = text;
    throw err;
  }
  return res.json();
}

const num = (v) => {
  if (v == null) return 0;
  if (typeof v === 'number') return v;
  const s = String(v).replace(/[%,$\s]/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};

async function avGlobalQuote(symbol) {
  if (!AV_KEY) throw new Error('Alpha Vantage key missing (REACT_APP_ALPHA_VANTAGE_KEY)');
  const url = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(
    symbol
  )}&apikey=${AV_KEY}`;
  const j = await getJson(url, `AlphaVantage quote failed: ${symbol}`);
  if (j.Note || j['Error Message'] || j.Information) {
    const err = new Error(j.Note || j['Error Message'] || j.Information || 'AlphaVantage error');
    err.status = 429;
    throw err;
  }
  const gq = j['Global Quote'] || {};
  return {
    c: num(gq['05. price']),
    d: num(gq['09. change']),
    dp: num((gq['10. change percent'] || '').replace('%', '')),
  };
}

async function avDaily(symbol, days = 180) {
  if (!AV_KEY) throw new Error('Alpha Vantage key missing (REACT_APP_ALPHA_VANTAGE_KEY)');
  const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY_ADJUSTED&symbol=${encodeURIComponent(
    symbol
  )}&outputsize=compact&apikey=${AV_KEY}`;
  const j = await getJson(url, `AlphaVantage candles failed: ${symbol}`);
  if (j.Note || j['Error Message'] || j.Information) {
    const err = new Error(j.Note || j['Error Message'] || j.Information || 'AlphaVantage error');
    err.status = 429;
    throw err;
  }
  const series = j['Time Series (Daily)'];
  if (!series) return { s: 'no_data', c: [], t: [], __meta: { label: 'no data (AV)' } };

  const dates = Object.keys(series).sort();
  const last = dates.slice(-days);
  const t = [];
  const c = [];
  last.forEach((d) => {
    t.push(Math.floor(new Date(d).getTime() / 1000));
    c.push(num(series[d]['4. close']));
  });
  return { s: c.length ? 'ok' : 'no_data', c, t, __meta: { label: `${Math.min(days, last.length)}d (1D, AV)`, res: 'D' } };
}

async function fhQuote(symbol) {
  if (!FH_KEY) throw Object.assign(new Error('Finnhub key missing'), { status: 403 });
  const url = `${FH_BASE}/quote?symbol=${encodeURIComponent(symbol)}&token=${FH_KEY}`;
  return getJson(url, `Finnhub quote failed: ${symbol}`);
}

async function fhDaily(symbol, days = 180) {
  if (!FH_KEY) throw Object.assign(new Error('Finnhub key missing'), { status: 403 });
  const now = Math.floor(Date.now() / 1000);
  const from = now - days * 24 * 60 * 60;
  const url = `${FH_BASE}/stock/candle?symbol=${encodeURIComponent(
    symbol
  )}&resolution=D&from=${from}&to=${now}&token=${FH_KEY}`;
  const j = await getJson(url, `Candles failed: ${symbol}`);
  if (j?.s === 'ok' && j.c?.length) {
    j.__meta = { label: `${days}d (1D)`, res: 'D', from, to: now };
    return j;
  }
  return { s: 'no_data', c: [], t: [], __meta: { label: 'no data (FH)' } };
}

export async function fetchQuote(symbol) {
  try {
    const q = await fhQuote(symbol);
    return { c: num(q.c), d: num(q.d), dp: num(q.dp) };
  } catch (e) {
    if (AV_KEY) {
      const q = await avGlobalQuote(symbol);
      return q;
    }
    throw e;
  }
}

export async function fetchCandlesDaily(symbol, days = 180) {
  try {
    return await fhDaily(symbol, days);
  } catch (e) {
    if (AV_KEY) {
      return await avDaily(symbol, days);
    }
    throw e;
  }
}
