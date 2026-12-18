import { mean } from './summary';

const sorted = (a: number[]) => [...a].sort((x, y) => x - y);

/** scipy.stats.mstats.winsorize(limits=(lo, hi)): the lowest int(lo*n) values rise to the next value, the highest int(hi*n) fall to theirs. */
export function winsorise(a: number[], lo: number, hi: number) {
  const n = a.length, s = sorted(a);
  if (!n) return [];
  const low = s[Math.floor(lo * n)], high = s[n - 1 - Math.floor(hi * n)];
  return a.map((v) => Math.min(Math.max(v, low), high));
}

/** scipy.stats.trim_mean: drop int(p*n) values from each end, then average the rest. */
export function trimMean(a: number[], p: number) {
  const s = sorted(a), cut = Math.floor(p * s.length);
  return mean(s.slice(cut, s.length - cut));
}

/** Net Promoter Score on a 0-10 scale: promoters score 9-10, detractors 0-6. The standard error follows the multinomial variance. */
export function npsOf(scores: number[]) {
  const n = scores.length;
  if (!n) return { nps: NaN, se: NaN, promoters: NaN, passives: NaN, detractors: NaN };
  const pro = scores.filter((v) => v >= 9).length / n, det = scores.filter((v) => v <= 6).length / n;
  return { nps: 100 * (pro - det), se: 100 * Math.sqrt(Math.max(0, pro + det - (pro - det) ** 2) / n), promoters: pro, passives: 1 - pro - det, detractors: det };
}

/** Count answers in the top k points of a 1..scaleMax scale against the rest. */
export function topBox(ratings: number[], k: number, scaleMax: number) {
  const top = ratings.filter((v) => v > scaleMax - k).length;
  return { top, rest: ratings.length - top, share: ratings.length ? top / ratings.length : NaN };
}

/** Box-Cox transform of positive values for a given lambda (log when lambda is 0). */
export const boxCox = (a: number[], lambda: number) => a.map((v) => (Math.abs(lambda) < 1e-12 ? Math.log(v) : (v ** lambda - 1) / lambda));

function boxCoxLogLik(a: number[], lambda: number) {
  const y = boxCox(a, lambda), m = mean(y), n = a.length;
  const v = y.reduce((s, t) => s + (t - m) ** 2, 0) / n;
  return -(n / 2) * Math.log(v) + (lambda - 1) * a.reduce((s, t) => s + Math.log(t), 0);
}

/** The lambda in [-5, 5] that maximises the Box-Cox log-likelihood, like scipy.stats.boxcox (golden-section search). */
export function boxCoxLambda(a: number[]) {
  if (a.length < 3 || a.some((v) => !(v > 0))) return NaN;
  const g = (Math.sqrt(5) - 1) / 2;
  let lo = -5, hi = 5, x1 = hi - g * (hi - lo), x2 = lo + g * (hi - lo);
  for (let i = 0; i < 100; i++) {
    if (boxCoxLogLik(a, x1) < boxCoxLogLik(a, x2)) { lo = x1; x1 = x2; x2 = lo + g * (hi - lo); }
    else { hi = x2; x2 = x1; x1 = hi - g * (hi - lo); }
  }
  return (lo + hi) / 2;
}
