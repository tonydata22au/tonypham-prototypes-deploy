import { describe, it, expect } from 'vitest';
import { calinskiHarabasz, cronbachAlpha, daviesBouldin, distanceShares, silhouetteFast, minMax, oneHot, standardise } from '@/lib/stats/rb5d';
import { silhouette } from '@/lib/stats/cluster';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = (inputs as any).rb5d, ref = (reference as any).rb5d;
const cols = (rows: number[][]) => rows[0].map((_, m) => rows.map((r) => r[m]));
const close = (a: number[][], b: number[][]) => a.forEach((r, i) => r.forEach((v, j) => expect(v).toBeCloseTo(b[i][j], 9)));

describe('rb5d q08 techniques vs numpy / scikit-learn', () => {
  it('Cronbach alpha matches the variance formula, and is negative with an uncoded reverse item', () => {
    expect(cronbachAlpha(d.items)).toBeCloseTo(ref.alpha, 9);
    expect(cronbachAlpha(d.items)).toBeLessThan(0);
    const recoded = d.items.map((r: number[]) => [...r.slice(0, -1), -r[r.length - 1]]);
    expect(cronbachAlpha(recoded)).toBeCloseTo(ref.alphaRecoded, 9);
  });
  it('Cronbach alpha is undefined for one item', () => {
    expect(Number.isNaN(cronbachAlpha([[1], [2], [3]]))).toBe(true);
  });
  it('standardise matches StandardScaler (population SD), min-max matches MinMaxScaler', () => {
    close(cols(d.scaleCols).map(standardise), cols(ref.z));
    close(cols(d.scaleCols).map(minMax), cols(ref.minmax));
  });
  it('one-hot matches OneHotEncoder', () => {
    const o = oneHot(d.categories);
    expect(o.levels).toEqual(ref.oneHotLevels);
    expect(o.rows).toEqual(ref.oneHot);
  });
  it('column shares of distance match pdist, before and after standardising', () => {
    distanceShares(d.scaleCols).forEach((v, m) => expect(v).toBeCloseTo(ref.shares[m], 9));
    distanceShares(d.scaleCols.map((_: number[], i: number) => cols(d.scaleCols).map((c) => standardise(c)[i]))).forEach((v, m) => expect(v).toBeCloseTo(ref.sharesAfterZ[m], 9));
    expect(distanceShares(d.scaleCols).reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
  });
  it('silhouette, Calinski-Harabasz and Davies-Bouldin match scikit-learn', () => {
    expect(silhouette(d.blobs, d.blobLabels)).toBeCloseTo(ref.silhouette, 9);
    expect(calinskiHarabasz(d.blobs, d.blobLabels)).toBeCloseTo(ref.calinski, 7);
    expect(daviesBouldin(d.blobs, d.blobLabels)).toBeCloseTo(ref.davies, 9);
  });
  it('cluster scores are undefined for one group', () => {
    expect(Number.isNaN(calinskiHarabasz([[0], [1], [2]], [0, 0, 0]))).toBe(true);
    expect(Number.isNaN(daviesBouldin([[0], [1], [2]], [0, 0, 0]))).toBe(true);
  });
});

describe('silhouetteFast', () => {
  it('matches the slower silhouette, including a one-row group and a single group', () => {
    const X = [[0, 0], [0, 1], [1, 0], [5, 5], [5, 6], [6, 5], [9, 0]];
    for (const labels of [[0, 0, 0, 1, 1, 1, 2], [0, 0, 1, 1, 2, 2, 2], [0, 0, 0, 0, 0, 0, 0]]) {
      const a = silhouette(X, labels), b = silhouetteFast(X, labels);
      if (Number.isNaN(a)) expect(Number.isNaN(b)).toBe(true); else expect(b).toBeCloseTo(a, 12);
    }
  });
});
