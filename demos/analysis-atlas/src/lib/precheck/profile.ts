import type { ColumnType } from '@/content/types';
import { skewness, tukeyFences } from '@/lib/stats/summary';

export interface ColumnProfile { type: ColumnType; filled: number; distinct: number; scalePoints?: number;
  skew?: number; zeroShare?: number; beyondFences?: number }     // shares are 0..1
export interface FileProfile { rows: number; duplicates: number; outcomeName: string; outcome: ColumnProfile;
  groupName?: string; groupSizes?: Record<string, number> }

const NUM = /^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
/** Reads "$12.50", "€1,200", "1,200", "45%" (kept as 45, not 0.45), "+1" and "1e3" as numbers. "12,5" is not a number: it collides with thousands separators. */
const toNumber = (raw: string): number | undefined => {
  let s = raw.replace(/^([+-]?)[$€£¥]/, '$1').replace(/^\+/, '').replace(/%$/, '');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  return NUM.test(s) ? Number(s) : undefined;
};
const DATE = /^(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})$/;
const isDate = (v: string) => {
  if (!DATE.test(v)) return false;
  const [a, b, c] = v.split(/[-/]/).map(Number);
  const [y, m, d] = a > 31 ? [a, b, c] : [c, b, a];   // year first, else day/month first or month/day first
  const ok = (mm: number, dd: number) => mm >= 1 && mm <= 12 && dd >= 1 && dd <= new Date(y, mm, 0).getDate();
  return ok(m, d) || ok(d, m);
};

export function profileColumn(values: string[]): ColumnProfile {
  const v = values.map((s) => s.trim()).filter((s) => s !== '');
  const distinct = new Set(v).size, filled = v.length, base = { filled, distinct };
  if (!filled) return { type: 'text', ...base };
  const parsed = v.map(toNumber), numeric = parsed.every((n) => n !== undefined);
  const nums = numeric ? (parsed as number[]) : [];
  const measures = (type: ColumnType, extra: Partial<ColumnProfile> = {}): ColumnProfile => {
    const f = tukeyFences(nums);
    return { type, ...base, ...extra, skew: skewness(nums), zeroShare: nums.filter((n) => n === 0).length / filled, beyondFences: f.flagged.length / filled };
  };
  const whole = numeric && nums.every(Number.isInteger), nonNeg = whole && nums.every((n) => n >= 0);
  if (distinct === 2) return numeric ? measures('yes-no') : { type: 'yes-no', ...base };
  if (nonNeg && Math.max(...nums) <= 10 && distinct >= 3 && distinct <= 11) return measures('ordered-scale', { scalePoints: distinct });
  if (nonNeg) return measures('count');
  if (numeric) return measures('number');
  if (v.every(isDate)) return { type: 'date', ...base };
  return { type: distinct <= 20 || distinct <= filled / 2 ? 'category' : 'text', ...base };
}

/** A likely outcome column: the last measurable column that does not look like an id. */
export function proposeOutcome(header: string[], rows: string[][]): string | undefined {
  for (let i = header.length - 1; i >= 0; i--) {
    const vals = rows.map((r) => r[i] ?? ''), p = profileColumn(vals);
    const idLike = /(^|[_\s-])id$/i.test(header[i].trim()) || (p.filled > 2 && p.distinct === p.filled && (p.type === 'count' || p.type === 'text'));
    if (!idLike && ['number', 'count', 'ordered-scale', 'yes-no'].includes(p.type)) return header[i];
  }
  return undefined;
}

export function profileFile(csv: { header: string[]; rows: string[][] }, outcome: string, group?: string): FileProfile {
  const o = csv.header.indexOf(outcome), g = group === undefined ? -1 : csv.header.indexOf(group);
  const out: FileProfile = {
    rows: csv.rows.length,
    duplicates: csv.rows.length - new Set(csv.rows.map((r) => r.join('\u0001'))).size,
    outcomeName: outcome,
    outcome: profileColumn(o < 0 ? [] : csv.rows.map((r) => r[o] ?? '')),
  };
  if (g >= 0) {
    out.groupName = group; out.groupSizes = {};
    for (const r of csv.rows) { const k = (r[g] ?? '').trim(); if (k) out.groupSizes[k] = (out.groupSizes[k] ?? 0) + 1; }
  }
  return out;
}
