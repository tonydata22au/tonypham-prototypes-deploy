import { describe, it, expect } from 'vitest';
import { boxCox, boxCoxLambda, npsOf, topBox, trimMean, winsorise } from '@/lib/stats/prep';
import { chiSquare } from '@/lib/stats/nonparametric';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = inputs.prep, ref = reference.prep;
const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);

describe('data prep and survey readouts vs scipy / numpy', () => {
  it('winsorise matches scipy.stats.mstats.winsorize', () => {
    const w = winsorise(d.x, 0.05, 0.1);
    ref.winsor.forEach((v: number, i: number) => expect(w[i]).toBeCloseTo(v, 9));
  });
  it('trimMean matches scipy.stats.trim_mean', () => expect(rel(trimMean(d.x, 0.1), ref.trimMean)).toBeLessThan(1e-9));
  it('NPS and its standard error match the definition computed in numpy', () => {
    const r = npsOf(d.scores);
    expect(rel(r.nps, ref.nps)).toBeLessThan(1e-9);
    expect(rel(r.se, ref.npsSe)).toBeLessThan(1e-9);
  });
  it('Box-Cox lambda and values match scipy.stats.boxcox', () => {
    expect(Math.abs(boxCoxLambda(d.x) - ref.boxcoxLambda)).toBeLessThan(1e-3);
    const l = boxCoxLambda(d.x);
    [0, 1, 15, 39].forEach((i, k) => expect(rel(boxCox(d.x, l)[i], ref.boxcox[k])).toBeLessThan(2e-3));
  });
  it('top-2-box counts feed the chi-square the same way as scipy', () => {
    const t = [d.ratingsA, d.ratingsB].map((r) => topBox(r, 2, 5));
    expect(t.map((x) => [x.top, x.rest])).toEqual(ref.top2);
    expect(rel(chiSquare(t.map((x) => [x.top, x.rest])).stat, ref.top2Chi)).toBeLessThan(1e-9);
  });
});
