import { describe, it, expect } from 'vitest';
import { andersonDarling, iqr, kde, kurtosis, mad, mean, median, modifiedZ, mode, paretoShares, qqPlot, quantile, sd, skewness, tukeyFences, zScores } from '@/lib/stats/summary';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);
const d = inputs.summary, ref = reference.summary;

describe('summary statistics vs numpy / scipy', () => {
  it('mean matches np.mean', () => expect(rel(mean(d.x), ref.mean)).toBeLessThan(1e-6));
  it('median matches np.median', () => expect(rel(median(d.x), ref.median)).toBeLessThan(1e-6));
  it('mode matches scipy.stats.mode (smallest value wins ties)', () => expect(mode(d.modeX)).toBe(ref.mode));
  it('sd matches np.std with ddof=1 and ddof=0', () => {
    expect(rel(sd(d.x), ref.sd)).toBeLessThan(1e-6);
    expect(rel(sd(d.x, 0), ref.sdPop)).toBeLessThan(1e-6);
  });
  it('quartiles and IQR match np.percentile and scipy.stats.iqr', () => {
    expect(rel(quantile(d.x, 0.25), ref.q1)).toBeLessThan(1e-6);
    expect(rel(quantile(d.x, 0.75), ref.q3)).toBeLessThan(1e-6);
    expect(rel(iqr(d.x), ref.iqr)).toBeLessThan(1e-6);
  });
  it('MAD matches median_abs_deviation, raw and scaled to the normal', () => {
    expect(rel(mad(d.x), ref.mad)).toBeLessThan(1e-6);
    expect(rel(mad(d.x, true), ref.madScaled)).toBeLessThan(1e-6);
  });
  it('KDE matches gaussian_kde (Scott bandwidth)', () => {
    const k = kde(d.x);
    expect(rel(k.factor, ref.kde.factor)).toBeLessThan(1e-6);
    d.kdeGrid.forEach((g, i) => expect(rel(k.at(g), ref.kde.density[i]), `x=${g}`).toBeLessThan(1e-6));
  });
  it('KDE with a wider bandwidth multiplier matches gaussian_kde(bw_method=2 x Scott)', () => {
    const k = kde(d.x, 2);
    d.kdeGrid.forEach((g, i) => expect(rel(k.at(g), ref.kdeWide[i]), `x=${g}`).toBeLessThan(1e-6));
  });
  it('Q-Q plot matches scipy.stats.probplot (Filliben positions, fitted line, r)', () => {
    const q = qqPlot(d.x);
    expect(rel(q.r, ref.qq.r)).toBeLessThan(1e-6);
    expect(rel(q.slope, ref.qq.slope)).toBeLessThan(1e-6);
    expect(rel(q.intercept, ref.qq.intercept)).toBeLessThan(1e-6);
    [0, 1, 15, 29].forEach((i, j) => {
      expect(rel(q.theory[i], ref.qq.theory[j]), `theory ${i}`).toBeLessThan(1e-6);
      expect(rel(q.sample[i], ref.qq.sample[j]), `sample ${i}`).toBeLessThan(1e-6);
    });
  });
  it('Anderson-Darling matches statsmodels normal_ad', () => {
    for (const k of ['normal', 'skewed'] as const) {
      const r = andersonDarling(d[k]);
      expect(rel(r.a2, ref[k].a2), k).toBeLessThan(1e-6);
      expect(Math.abs(r.p - ref[k].p), k).toBeLessThan(1e-4);
    }
  });
});

describe('summary edges: NaN, never a throw', () => {
  it('empty or tiny input', () => {
    expect(Number.isNaN(mean([]))).toBe(true);
    expect(Number.isNaN(median([]))).toBe(true);
    expect(Number.isNaN(sd([1]))).toBe(true);
    expect(Number.isNaN(iqr([]))).toBe(true);
    expect(Number.isNaN(andersonDarling([1, 2, 3]).p)).toBe(true);
    expect(Number.isNaN(andersonDarling([5, 5, 5, 5, 5, 5, 5, 5]).p)).toBe(true);
  });
  it('Q-Q plot of a constant column or fewer than 3 values gives NaN', () => {
    expect(Number.isNaN(qqPlot([2, 2, 2, 2]).r)).toBe(true);
    expect(Number.isNaN(qqPlot([1, 2]).r)).toBe(true);
  });
  it('zero-spread KDE returns NaN', () => expect(Number.isNaN(kde([4, 4, 4]).at(4))).toBe(true));
});

describe('shape and outlier yardsticks vs scipy / numpy', () => {
  for (const name of ['x', 'skewed'] as const) {
    const a = d[name], r = ref[`outliers_${name}`];
    const picks = [0, 1, 15, 29];
    it(`${name}: skewness and kurtosis match scipy.stats.skew / kurtosis (plain and bias-corrected)`, () => {
      expect(rel(skewness(a), r.skew)).toBeLessThan(1e-6);
      expect(rel(skewness(a, false), r.skewAdj)).toBeLessThan(1e-6);
      expect(rel(kurtosis(a), r.kurt)).toBeLessThan(1e-6);
      expect(rel(kurtosis(a, false), r.kurtAdj)).toBeLessThan(1e-6);
    });
    it(`${name}: z-scores match scipy.stats.zscore`, () => {
      const z = zScores(a);
      picks.forEach((i, j) => expect(rel(z[i], r.z[j]), `z[${i}]`).toBeLessThan(1e-6));
      expect(rel(Math.max(...z.map(Math.abs)), r.zMax)).toBeLessThan(1e-6);
      expect(z.filter((v) => Math.abs(v) > 3).length).toBe(r.zFlag3);
      expect(z.filter((v) => Math.abs(v) > 2).length).toBe(r.zFlag2);
    });
    it(`${name}: modified z-scores match 0.6745 (x - median) / MAD`, () => {
      const m = modifiedZ(a);
      picks.forEach((i, j) => expect(rel(m[i], r.mz[j]), `mz[${i}]`).toBeLessThan(1e-6));
      expect(m.filter((v) => Math.abs(v) > 3.5).length).toBe(r.mzFlag);
    });
    it(`${name}: Tukey fences match np.percentile-based fences`, () => {
      const t = tukeyFences(a);
      expect(rel(t.lo, r.lo)).toBeLessThan(1e-6);
      expect(rel(t.hi, r.hi)).toBeLessThan(1e-6);
      expect(t.flagged.length).toBe(r.fenceFlag);
    });
  }
});

describe('shape and outlier edges: NaN, never a throw', () => {
  it('too few values or no spread', () => {
    expect(Number.isNaN(skewness([1, 2]))).toBe(true);
    expect(Number.isNaN(kurtosis([5, 5, 5, 5]))).toBe(true);
    expect(zScores([3, 3, 3]).every(Number.isNaN)).toBe(true);
    expect(modifiedZ([4, 4, 4, 9]).every(Number.isNaN)).toBe(true); // MAD is 0, so the score is undefined
    expect(Number.isNaN(tukeyFences([]).lo)).toBe(true);
    expect(tukeyFences([1, 2, 3, 4, 100]).flagged).toEqual([100]);
  });
});

describe('Pareto / ABC shares vs numpy cumsum', () => {
  it('cumulative shares, the top-20% share and the A / B class sizes match', () => {
    const r = ref.pareto, p = paretoShares(d.x);
    [0, 4, 29].forEach((i, j) => expect(rel(p.cum[i], r.cum[j]), `cum[${i}]`).toBeLessThan(1e-6));
    expect(rel(p.topShare, r.top20)).toBeLessThan(1e-6);
    expect(p.nA).toBe(r.nA);
    expect(p.nB).toBe(r.nB);
  });
  it('is NaN when the total is not positive', () => {
    expect(Number.isNaN(paretoShares([0, 0, 0]).topShare)).toBe(true);
    expect(paretoShares([]).cum).toEqual([]);
  });
});
