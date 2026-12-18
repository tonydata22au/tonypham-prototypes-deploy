import type { Outputs, SandboxSpec, VerdictRule } from '@/content/types';

export const NOT_ENOUGH = 'Not enough variation to tell yet';

function matches(r: VerdictRule, v: number | undefined): boolean {
  if (v === undefined || !Number.isFinite(v)) return false;
  const t = r.value;
  switch (r.op) {
    case 'lt': return v < (t as number);
    case 'lte': return v <= (t as number);
    case 'gt': return v > (t as number);
    case 'gte': return v >= (t as number);
    case 'between': return Array.isArray(t) && v >= t[0] && v <= t[1];
    case 'abs-gte': return Math.abs(v) >= (t as number);
    case 'abs-lt': return Math.abs(v) < (t as number);
  }
}

/** The first rule that matches, or null. */
export const pickVerdict = (rules: VerdictRule[], o: Outputs): VerdictRule | null =>
  rules.find((r) => matches(r, o.values[r.metric])) ?? null;

/** 4 significant figures; a p-value under 0.001 reads "< 0.001" instead of scientific notation. */
export const formatValue = (n: number | undefined, label = '', sf = 4): string =>
  n === undefined || !Number.isFinite(n) ? '—' : n > 0 && n < 0.001 && /p-value/i.test(label) ? '< 0.001' : String(Number(n.toPrecision(sf)));

/** "<label> = <value to 3 sf> → <meaning>", or a plain fallback. */
export function bannerText(spec: SandboxSpec, o: Outputs, rule: VerdictRule | null): string {
  const v = o.values[spec.headline];
  if (!rule || v === undefined || !Number.isFinite(v)) return NOT_ENOUGH;
  const label = spec.labels[spec.headline] ?? spec.headline;
  return `${label} = ${formatValue(v, label, 3)} → ${rule.means}`;
}
