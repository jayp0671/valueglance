export default function Sparkline({ data }) {
  if (!Array.isArray(data) || data.length < 2) return null;

  const w = 120, h = 24, pad = 2;
  const values = data.map(d => Number(d.c) || 0);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const points = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (w - pad * 2);
    const y = pad + (1 - (v - min) / range) * (h - pad * 2);
    return `${x},${y}`;
  }).join(' ');

  const up = values[values.length - 1] >= values[0];

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className={up ? 'text-emerald-400' : 'text-rose-400'}
    >
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
