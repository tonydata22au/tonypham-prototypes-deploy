import { ols } from './ols';

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

/** Centre the inputs and the outcome, as scikit-learn does when it fits an intercept. */
function centred(X: number[][], y: number[]) {
  const n = X.length, p = X[0].length;
  const mx = Array.from({ length: p }, (_, j) => mean(X.map((r) => r[j]))), my = mean(y);
  return { Xc: X.map((r) => r.map((v, j) => v - mx[j])), yc: y.map((v) => v - my), mx, my, n, p };
}
const finish = (coef: number[], mx: number[], my: number) => ({ coef, intercept: my - coef.reduce((s, c, j) => s + c * mx[j], 0) });

/** Ridge: minimises RSS + alpha·Σβ² (intercept not penalised). Matches sklearn Ridge(alpha). NaN when the system is singular. */
export function ridge(X: number[][], y: number[], alpha: number) {
  const { Xc, yc, mx, my, p } = centred(X, y);
  const A = Array.from({ length: p }, (_, i) => [
    ...Array.from({ length: p }, (_, j) => Xc.reduce((s, r) => s + r[i] * r[j], 0) + (i === j ? alpha : 0)),
    Xc.reduce((s, r, k) => s + r[i] * yc[k], 0),
  ]);
  for (let c = 0; c < p; c++) { // Gaussian elimination with partial pivoting
    let piv = c;
    for (let r = c + 1; r < p; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    if (Math.abs(A[piv][c]) < 1e-12) return { coef: new Array<number>(p).fill(NaN), intercept: NaN };
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = 0; r < p; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k <= p; k++) A[r][k] -= f * A[c][k];
    }
  }
  return finish(A.map((row, i) => row[p] / row[i]), mx, my);
}

/**
 * Elastic net by coordinate descent: minimises RSS/(2n) + alpha·l1Ratio·Σ|β| + alpha·(1−l1Ratio)/2·Σβ².
 * l1Ratio = 1 is lasso. Matches sklearn ElasticNet / Lasso when they are run to a tight tolerance.
 */
export function elasticNet(X: number[][], y: number[], alpha: number, l1Ratio: number, maxSweeps = 20000) {
  const { Xc, yc, mx, my, n, p } = centred(X, y);
  const norm = Array.from({ length: p }, (_, j) => Xc.reduce((s, r) => s + r[j] ** 2, 0));
  const w = new Array<number>(p).fill(0), res = [...yc];
  const cut = n * alpha * l1Ratio, ridgePart = n * alpha * (1 - l1Ratio);
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let move = 0;
    for (let j = 0; j < p; j++) {
      const denom = norm[j] + ridgePart;
      if (denom === 0) continue;
      const z = Xc.reduce((s, r, k) => s + r[j] * res[k], 0) + norm[j] * w[j];
      const next = Math.sign(z) * Math.max(Math.abs(z) - cut, 0) / denom;
      if (next !== w[j]) { Xc.forEach((r, k) => { res[k] -= r[j] * (next - w[j]); }); move = Math.max(move, Math.abs(next - w[j])); w[j] = next; }
    }
    if (move < 1e-13) break;
  }
  return finish(w, mx, my);
}

/** Least-squares polynomial of the given degree (coef[i] multiplies x^i). NaN everywhere when there are too few distinct points. */
export function polyFit(x: number[], y: number[], degree: number) {
  const names = Array.from({ length: degree + 1 }, (_, i) => `x${i}`);
  const bad = { coef: names.map(() => NaN), r2: NaN, adjR2: NaN, predict: (_x: number) => NaN };
  if (x.length <= degree + 1) return bad;
  try {
    const r = ols(x.map((v) => names.map((_, i) => v ** i)), y, names);
    const coef = names.map((k) => r.coef[k]);
    return { coef, r2: r.r2, adjR2: 1 - (1 - r.r2) * (x.length - 1) / r.df, predict: (v: number) => coef.reduce((s, c, i) => s + c * v ** i, 0) };
  } catch { return bad; }
}
