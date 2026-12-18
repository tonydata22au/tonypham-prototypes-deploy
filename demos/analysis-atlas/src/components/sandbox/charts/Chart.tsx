import type { ChartData } from '@/content/types';

const W = 360, H = 200, PAD = 28;
// Series colours differ in lightness too, and lines are also labelled, so colour is never the only signal.
const SERIES = ['var(--accent, #2563eb)', 'var(--chart-2, #b45309)', 'var(--chart-3, #047857)', 'var(--chart-4, #7e22ce)'];
const INK = 'var(--text, #0f172a)', MUTED = 'var(--muted, #475569)', GRID = 'var(--border, #cbd5e1)';

const finite = (n: number) => Number.isFinite(n);
function scale(values: number[], lo: number, hi: number) {
  const v = values.filter(finite);
  if (!v.length) return null;
  const min = Math.min(...v), max = Math.max(...v), span = max - min || 1;
  return (x: number) => lo + ((x - min) / span) * (hi - lo);
}
const fmt = (n: number) => String(Number(n.toPrecision(3)));
const path = (pts: [number, number][], sx: (n: number) => number, sy: (n: number) => number, step = false) => {
  let d = '', prev: [number, number] | null = null;
  for (const [x, y] of pts) {
    if (!finite(x) || !finite(y)) { prev = null; continue; }
    d += prev ? (step ? `L${sx(x)},${sy(prev[1])}L${sx(x)},${sy(y)}` : `L${sx(x)},${sy(y)}`) : `M${sx(x)},${sy(y)}`;
    prev = [x, y];
  }
  return d;
};

function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${H}`} className="w-full max-w-md" style={{ color: INK }}>{children}</svg>;
}
const Empty = () => <p className="m-0 text-sm" style={{ color: MUTED }}>—</p>;
const axes = (
  <g stroke={GRID}><line x1={PAD} y1={H - PAD} x2={W - 8} y2={H - PAD} /><line x1={PAD} y1={8} x2={PAD} y2={H - PAD} /></g>
);

export function Chart({ data }: { data: ChartData }) {
  switch (data.type) {
    case 'table':
      return (
        <table className="w-full text-sm" style={{ borderCollapse: 'collapse' }}>
          <thead><tr>{data.header.map((h) => <th key={h} className="border p-1 text-left" style={{ borderColor: GRID }}>{h}</th>)}</tr></thead>
          <tbody>{data.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="border p-1" style={{ borderColor: GRID }}>{c}</td>)}</tr>)}</tbody>
        </table>
      );
    case 'scatter': {
      const pts = data.points.filter(([x, y]) => finite(x) && finite(y));
      const all = [...pts, ...(data.fit ?? [])];
      const sx = scale(all.map((p) => p[0]), PAD, W - 12), sy = scale(all.map((p) => p[1]), H - PAD, 10);
      if (!sx || !sy || !pts.length) return <Empty />;
      return (
        <Frame label={`Scatter plot of ${pts.length} points${data.fit ? ' with a fitted line' : ''}`}>
          {axes}
          {pts.map(([x, y], i) => <circle key={i} cx={sx(x)} cy={sy(y)} r={3} fill="var(--accent, #2563eb)" fillOpacity={0.7} />)}
          {data.fit && <path d={path(data.fit, sx, sy)} fill="none" stroke={INK} strokeWidth={2} />}
        </Frame>
      );
    }
    case 'groups': {
      const all = data.groups.flatMap((g) => g.values).filter(finite);
      const sy = scale(all, H - PAD, 10);
      if (!sy || !data.groups.length) return <Empty />;
      const slot = (W - PAD - 8) / data.groups.length;
      return (
        <Frame label={`Dot plot of ${data.groups.length} groups: ${data.groups.map((g) => g.label).join(', ')}`}>
          {axes}
          {data.groups.map((g, gi) => {
            const cx = PAD + slot * (gi + 0.5), v = g.values.filter(finite), mean = v.reduce((a, b) => a + b, 0) / (v.length || 1);
            return (
              <g key={g.label}>
                {v.map((y, i) => <circle key={i} cx={cx + ((i % 7) - 3) * 5} cy={sy(y)} r={3} fill={SERIES[gi % SERIES.length]} fillOpacity={0.7} />)}
                {v.length > 0 && <line x1={cx - slot * 0.35} x2={cx + slot * 0.35} y1={sy(mean)} y2={sy(mean)} stroke={INK} strokeWidth={2} />}
                <text x={cx} y={H - 10} textAnchor="middle" fontSize={11} fill="currentColor">{g.label}</text>
              </g>
            );
          })}
        </Frame>
      );
    }
    case 'line':
    case 'steps': {
      const pts = data.series.flatMap((s) => s.points).filter(([x, y]) => finite(x) && finite(y));
      const sx = scale(pts.map((p) => p[0]), PAD, W - 60), sy = scale(pts.map((p) => p[1]), H - PAD, 10);
      if (!sx || !sy) return <Empty />;
      const marker = data.type === 'line' ? data.marker : undefined;
      return (
        <Frame label={`${data.type === 'line' ? 'Line' : 'Step'} chart of ${data.series.map((s) => s.label).join(', ')}`}>
          {axes}
          {marker !== undefined && finite(marker) && <line x1={sx(marker)} x2={sx(marker)} y1={8} y2={H - PAD} stroke={MUTED} strokeDasharray="4 3" />}
          {data.series.map((s, i) => {
            const last = [...s.points].reverse().find(([x, y]) => finite(x) && finite(y));
            return (
              <g key={s.label}>
                <path d={path(s.points, sx, sy, data.type === 'steps')} fill="none" stroke={SERIES[i % SERIES.length]} strokeWidth={2} strokeDasharray={i % 2 ? '5 3' : undefined} />
                {last && <text x={sx(last[0]) + 4} y={sy(last[1])} fontSize={11} fill="currentColor">{s.label}</text>}
              </g>
            );
          })}
        </Frame>
      );
    }
    case 'bars': {
      const max = Math.max(0, ...data.bars.map((b) => b.value).filter(finite)) || 1, slot = (W - PAD - 8) / (data.bars.length || 1);
      if (!data.bars.length) return <Empty />;
      return (
        <Frame label={`Bar chart: ${data.bars.map((b) => `${b.label} ${finite(b.value) ? fmt(b.value) : '—'}`).join(', ')}`}>
          {axes}
          {data.bars.map((b, i) => {
            const h = finite(b.value) ? Math.max(0, (b.value / max) * (H - PAD - 22)) : 0, x = PAD + slot * i + slot * 0.15;
            return (
              <g key={b.label}>
                <rect x={x} y={H - PAD - h} width={slot * 0.7} height={h} fill="var(--accent, #2563eb)" />
                <text x={x + slot * 0.35} y={H - PAD - h - 4} textAnchor="middle" fontSize={11} fill="currentColor">{finite(b.value) ? fmt(b.value) : '—'}</text>
                <text x={x + slot * 0.35} y={H - 10} textAnchor="middle" fontSize={11} fill="currentColor">{b.label}</text>
              </g>
            );
          })}
        </Frame>
      );
    }
    case 'graph': {
      const nodes = data.nodes.filter((n) => finite(n.x) && finite(n.y));
      const sx = scale(nodes.map((n) => n.x), 20, W - 20), sy = scale(nodes.map((n) => n.y), H - 20, 20);
      if (!sx || !sy) return <Empty />;
      const at = new Map(nodes.map((n) => [n.id, n]));
      return (
        <Frame label={`Network of ${nodes.length} nodes and ${data.edges.length} links`}>
          {data.edges.map(([a, b], i) => {
            const p = at.get(a), q = at.get(b);
            return p && q ? <line key={i} x1={sx(p.x)} y1={sy(p.y)} x2={sx(q.x)} y2={sy(q.y)} stroke={GRID} strokeWidth={1.5} /> : null;
          })}
          {nodes.map((n) => (
            <g key={n.id}>
              <circle cx={sx(n.x)} cy={sy(n.y)} r={Math.max(3, Math.min(14, n.size))} fill="var(--accent, #2563eb)" fillOpacity={0.8} />
              <text x={sx(n.x)} y={sy(n.y) - Math.max(3, Math.min(14, n.size)) - 3} textAnchor="middle" fontSize={10} fill="currentColor">{n.id}</text>
            </g>
          ))}
        </Frame>
      );
    }
  }
}
