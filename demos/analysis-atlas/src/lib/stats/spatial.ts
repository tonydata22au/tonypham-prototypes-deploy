import { normalCdf } from '../distributions';

/**
 * Global Moran's I with the analytic z test under the normality assumption (Cliff and Ord).
 * `w[i][j]` is the weight of neighbour j for place i (usually row-standardised). NaN when all values are equal or there are no links.
 */
export function moransI(values: number[], w: number[][]) {
  const n = values.length, mean = values.reduce((s, v) => s + v, 0) / n, dz = values.map((v) => v - mean);
  const ss = dz.reduce((s, v) => s + v * v, 0);
  let s0 = 0, s1 = 0, s2 = 0, cross = 0;
  for (let i = 0; i < n; i++) {
    let row = 0, col = 0;
    for (let j = 0; j < n; j++) {
      s0 += w[i][j]; s1 += 0.5 * (w[i][j] + w[j][i]) ** 2; row += w[i][j]; col += w[j][i]; cross += dz[i] * w[i][j] * dz[j];
    }
    s2 += (row + col) ** 2;
  }
  if (n < 3 || s0 <= 0 || ss < 1e-12) return { I: NaN, expected: NaN, variance: NaN, z: NaN, p: NaN };
  const I = (n / s0) * (cross / ss), expected = -1 / (n - 1);
  const variance = (n * n * s1 - n * s2 + 3 * s0 * s0) / ((n * n - 1) * s0 * s0) - expected * expected;
  const z = variance > 0 ? (I - expected) / Math.sqrt(variance) : NaN;
  return { I, expected, variance, z, p: 2 * (1 - normalCdf(Math.abs(z))) };
}
