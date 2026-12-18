import { chi2Sf, normalCdf } from '../distributions';

/** At each distinct event time: people still at risk, and how many had the event. Censored people leave the risk set after their time. */
function eventTable(time: number[], event: number[]) {
  const ts = [...new Set(time.filter((_, i) => event[i] === 1))].sort((a, b) => a - b);
  return ts.map((t) => ({ t, n: time.filter((v) => v >= t).length, d: time.filter((v, i) => v === t && event[i] === 1).length }));
}

/** Kaplan-Meier: S(t) = product of (1 - d/n) over event times up to t. `median` is the first time S drops to 0.5 or below (Infinity if it never does). */
export function kaplanMeier(time: number[], event: number[]) {
  const tab = eventTable(time, event), t: number[] = [], s: number[] = [];
  let cur = 1;
  for (const r of tab) { cur *= 1 - r.d / r.n; t.push(r.t); s.push(cur); }
  const k = s.findIndex((v) => v <= 0.5);
  return { t, s, median: k < 0 ? Infinity : t[k] };
}

/** Survival at time x: 1 before the first event, the last step value after the last. */
export function survivalAt(km: { t: number[]; s: number[] }, x: number): number {
  let v = 1;
  for (let i = 0; i < km.t.length && km.t[i] <= x; i++) v = km.s[i];
  return v;
}

/** Nelson-Aalen: H(t) adds 1/(people at risk) for each event, one at a time when several tie (the lifelines convention; with no ties this is d/n). */
export function nelsonAalen(time: number[], event: number[]) {
  const tab = eventTable(time, event), t: number[] = [], h: number[] = [];
  let cur = 0;
  for (const r of tab) { for (let j = 0; j < r.d; j++) cur += 1 / (r.n - j); t.push(r.t); h.push(cur); }
  return { t, h };
}

/** Two-group log-rank: (observed - expected events in group 1)^2 / variance, 1 degree of freedom. NaN when a group is empty or no event happens. */
export function logRank(time: number[], event: number[], group: number[]) {
  let o = 0, e = 0, v = 0;
  for (const r of eventTable(time, event)) {
    const n1 = time.filter((x, i) => x >= r.t && group[i] === 1).length;
    const d1 = time.filter((x, i) => x === r.t && event[i] === 1 && group[i] === 1).length;
    o += d1; e += (r.d * n1) / r.n;
    if (r.n > 1) v += (r.d * (n1 / r.n) * (1 - n1 / r.n) * (r.n - r.d)) / (r.n - 1);
  }
  const chi2 = v > 1e-12 ? (o - e) ** 2 / v : NaN;
  return { chi2, p: Number.isFinite(chi2) ? chi2Sf(chi2, 1) : NaN, observed: o, expected: e };
}

/** Cox proportional hazards with one input. Pass `start` (with `time` as the stop) for start-stop rows, so the input can change during the wait. Breslow ties, Newton steps on the partial likelihood). NaN when there is no event, the input never changes, or the fit runs away. */
export function coxFit(time: number[], event: number[], x: number[], start?: number[]) {
  const bad = { coef: NaN, se: NaN, z: NaN, p: NaN };
  const tab = eventTable(time, event);
  if (!tab.length) return bad;
  let b = 0;
  for (let it = 0; it < 50; it++) {
    let u = 0, info = 0;
    for (const r of tab) {
      let s0 = 0, s1 = 0, s2 = 0, dx = 0;
      time.forEach((ti, i) => {
        if (ti >= r.t && (!start || start[i] < r.t)) { const w = Math.exp(b * x[i]); s0 += w; s1 += w * x[i]; s2 += w * x[i] * x[i]; }
        if (ti === r.t && event[i] === 1) dx += x[i];
      });
      u += dx - (r.d * s1) / s0; info += r.d * (s2 / s0 - (s1 / s0) ** 2);
    }
    if (!(info > 1e-10)) return bad;
    const step = Math.max(-5, Math.min(5, u / info));
    b += step;
    if (Math.abs(b) > 30) return bad;
    if (Math.abs(step) < 1e-10) {
      const se = 1 / Math.sqrt(info), z = b / se;
      return { coef: b, se, z, p: 2 * (1 - normalCdf(Math.abs(z))) };
    }
  }
  return bad;
}
