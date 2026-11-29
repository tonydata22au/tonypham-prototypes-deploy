import { formatClock, formatNumber } from '../data/format';
import { msg } from '../i18n';
import { useT } from './useT';

export interface ChartLine {
  label: string;
  kind: 'observed' | 'estimate' | 'projection';
  color: string;
  points: Array<{ t: number; v: number }>;
}

const W = 320;
const H = 150;
const M = { l: 46, r: 10, t: 10, b: 26 };
const KIND = { observed: msg('observed'), estimate: msg('estimate'), projection: msg('projection') };

/** A small labelled trend: units on the axis, the covered period in the caption. */
export function Chart({ title, unit, lines, threshold, caption }: { title: string; unit: string; lines: ChartLine[]; threshold?: { v: number; label: string }; caption: string }) {
  const t = useT();
  const all = lines.flatMap((l) => l.points);
  const t0 = Math.min(...all.map((p) => p.t));
  const t1 = Math.max(...all.map((p) => p.t));
  const vs = all.map((p) => p.v).concat(threshold ? [threshold.v] : []);
  let v0 = Math.min(...vs);
  let v1 = Math.max(...vs);
  const pad = (v1 - v0) * 0.12 || Math.abs(v1) * 0.02 || 1;
  v0 -= pad;
  v1 += pad;
  const x = (t: number) => M.l + ((t - t0) / (t1 - t0 || 1)) * (W - M.l - M.r);
  const y = (v: number) => H - M.b - ((v - v0) / (v1 - v0)) * (H - M.t - M.b);
  const ticks = [v0 + pad, (v0 + v1) / 2, v1 - pad];
  const xt = [t0, (t0 + t1) / 2, t1];
  const first = lines[0].points[0];
  const last = lines[0].points[lines[0].points.length - 1];
  return (
    <figure className="my-3">
      <figcaption className="mb-1 text-[13px] font-semibold text-ink">{title}</figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full rounded-lg bg-slate-50 ring-1 ring-slate-200"
        role="img"
        aria-label={t('{title}. {line} from {from} to {to} {unit}, {start} to {end} ICT.', { title, line: lines[0].label, from: formatNumber(first.v), to: formatNumber(last.v), unit, start: formatClock(first.t), end: formatClock(last.t) })}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="#E2E8F0" />
            <text x={M.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#475569">
              {formatNumber(Number(v.toFixed(1)))}
            </text>
          </g>
        ))}
        <text x={4} y={M.t + 2} fontSize="10" fill="#475569" dominantBaseline="hanging">
          {unit}
        </text>
        {xt.map((t, i) => (
          <text key={t} x={x(t)} y={H - 8} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fontSize="10" fill="#475569">
            {formatClock(t)}
          </text>
        ))}
        {threshold && (
          <g>
            <line x1={M.l} x2={W - M.r} y1={y(threshold.v)} y2={y(threshold.v)} stroke="#E31837" strokeDasharray="3 3" />
            <text x={W - M.r - 2} y={y(threshold.v) - 4} textAnchor="end" fontSize="10" fill="#B91C1C">
              {threshold.label}
            </text>
          </g>
        )}
        {lines.map((l) => (
          <g key={l.label}>
            <polyline
              fill="none"
              stroke={l.color}
              strokeWidth={l.kind === 'observed' ? 2.2 : 2}
              strokeDasharray={l.kind === 'estimate' ? '6 3' : l.kind === 'projection' ? '2 4' : undefined}
              points={l.points.map((p) => `${x(p.t)},${y(p.v)}`).join(' ')}
            />
            {l.kind === 'observed' && l.points.map((p) => <circle key={p.t} cx={x(p.t)} cy={y(p.v)} r="2.6" fill={l.color} />)}
          </g>
        ))}
      </svg>
      <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-slate-700">
        {lines.map((l) => (
          <li key={l.label} className="flex items-center gap-1">
            <svg width="18" height="6" aria-hidden="true">
              <line x1="0" x2="18" y1="3" y2="3" stroke={l.color} strokeWidth="2" strokeDasharray={l.kind === 'estimate' ? '6 3' : l.kind === 'projection' ? '2 4' : undefined} />
            </svg>
            {l.label} <span className="text-slate-500">({t(KIND[l.kind])})</span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[11.5px] leading-snug text-slate-600">{caption}</p>
    </figure>
  );
}
