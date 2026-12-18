/* rb6a: first-, last- and linear-touch credit, and Markov-chain removal-effect credit. Pure functions; the journey generator takes its random source as an argument. */

/** One customer journey: channel numbers (0 to k-1) in time order, and whether it ended in a conversion. */
export interface Journey { path: number[]; conv: boolean }

/** Credit per channel under three fixed rules. Only converted journeys count; each hands out exactly one conversion. */
export function heuristicCredits(js: Journey[], k: number) {
  const first = new Array<number>(k).fill(0), last = new Array<number>(k).fill(0), linear = new Array<number>(k).fill(0);
  for (const j of js) {
    if (!j.conv || j.path.length === 0) continue;
    first[j.path[0]] += 1;
    last[j.path[j.path.length - 1]] += 1;
    for (const c of j.path) linear[c] += 1 / j.path.length;
  }
  return { first, last, linear };
}

/** Solve A x = b by Gaussian elimination with partial pivoting. A pivot of zero leaves that unknown at 0. */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length, m = a.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    if (Math.abs(m[c][c]) < 1e-12) continue;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      for (let q = c; q <= n; q++) m[r][q] -= f * m[c][q];
    }
  }
  return m.map((r, i) => (Math.abs(r[i]) < 1e-12 ? 0 : r[n] / r[i]));
}

/**
 * First-order Markov chain over states start, channel 1..k, with two ends: conversion and null.
 * Returns the chance that a journey from start ends in a conversion, optionally with one channel removed (moves into it end as null).
 */
function convChance(move: number[][], toConv: number[], out: number[], removed: number): number {
  const n = out.length; // state 0 is start, state i is channel i-1
  const a = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0) - (out[i] > 0 ? move[i][j] / out[i] : 0)));
  const b = toConv.map((v, i) => (out[i] > 0 ? v / out[i] : 0));
  if (removed >= 0) { a[removed + 1] = a[removed + 1].map((_, j) => (j === removed + 1 ? 1 : 0)); b[removed + 1] = 0; }
  return solve(a, b)[0];
}

/**
 * Removal effect of channel c = (conversion chance with all channels) minus (conversion chance with c sent to null).
 * Credit = effect / sum of effects x total conversions, so the credits add up to the conversions (all zero if no effect).
 */
export function markovCredits(js: Journey[], k: number) {
  const n = k + 1, move = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const toConv = new Array<number>(n).fill(0), out = new Array<number>(n).fill(0);
  let conversions = 0;
  for (const j of js) {
    if (j.path.length === 0) continue;
    const seq = [0, ...j.path.map((c) => c + 1)];
    for (let t = 0; t + 1 < seq.length; t++) { move[seq[t]][seq[t + 1]] += 1; out[seq[t]] += 1; }
    out[seq[seq.length - 1]] += 1;
    if (j.conv) { toConv[seq[seq.length - 1]] += 1; conversions += 1; }
  }
  const pAll = conversions > 0 ? convChance(move, toConv, out, -1) : 0;
  const effects = Array.from({ length: k }, (_, c) => (conversions > 0 ? Math.max(0, pAll - convChance(move, toConv, out, c)) : 0));
  const total = effects.reduce((s, v) => s + v, 0);
  const credits = effects.map((e) => (total > 1e-12 ? (e / total) * conversions : 0));
  return { pAll, effects, credits, conversions };
}

export const CHANNELS = ['Social', 'Display', 'Email', 'Search'];

/**
 * Simulated journeys over Social, Display, Email, Search. `open` is the chance a journey opens with Social or Display, otherwise any channel;
 * later touches are Email or Search 70% of the time. Conversion chance = base + boost if Search is in the path + boost/2 for Email + boost/4 for Social (Display adds nothing), at most 0.95.
 */
export function simulateJourneys(o: { n: number; len: number; base: number; boost: number; open: number }, next: () => number): Journey[] {
  return Array.from({ length: Math.round(o.n) }, () => {
    const L = 1 + Math.floor(next() * Math.max(1, Math.round(o.len))), path: number[] = [];
    for (let t = 0; t < L; t++) {
      if (t === 0) path.push(next() < o.open ? Math.floor(next() * 2) : Math.floor(next() * 4));
      else path.push(next() < 0.7 ? 2 + Math.floor(next() * 2) : Math.floor(next() * 4));
    }
    const has = (c: number) => (path.includes(c) ? 1 : 0);
    const p = Math.min(0.95, o.base + o.boost * has(3) + (o.boost / 2) * has(2) + (o.boost / 4) * has(0));
    return { path, conv: next() < p };
  });
}

/** Percent of the total for each credit (all zero when the total is zero). */
export const shares = (c: number[]): number[] => { const t = c.reduce((s, v) => s + v, 0); return c.map((v) => (t > 0 ? (100 * v) / t : 0)); };
