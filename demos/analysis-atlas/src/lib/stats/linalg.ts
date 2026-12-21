/** Householder QR of [X | y]: returns R (p×p upper triangular), Qᵀy (first p entries) and the residual sum of squares. */
export function qrSolve(X: number[][], y: number[]): { R: number[][]; qty: number[]; rss: number } {
  const n = X.length;
  const p = X[0].length;
  const A = X.map((row, i) => [...row, y[i]]);
  for (let k = 0; k < p; k++) {
    let norm = 0;
    for (let i = k; i < n; i++) norm += A[i][k] ** 2;
    norm = Math.sqrt(norm);
    if (norm === 0) continue;
    const alpha = A[k][k] > 0 ? -norm : norm;
    const v = A.slice(k).map((r) => r[k]);
    v[0] -= alpha;
    const vv = v.reduce((s, a) => s + a * a, 0);
    if (vv === 0) continue;
    for (let j = k; j <= p; j++) {
      let dot = 0;
      for (let i = k; i < n; i++) dot += v[i - k] * A[i][j];
      const f = (2 * dot) / vv;
      for (let i = k; i < n; i++) A[i][j] -= f * v[i - k];
    }
  }
  const R = A.slice(0, p).map((r, i) => r.slice(0, p).map((a, j) => (j < i ? 0 : a)));
  const qty = A.slice(0, p).map((r) => r[p]);
  let rss = 0;
  for (let i = p; i < n; i++) rss += A[i][p] ** 2;
  return { R, qty, rss };
}

/** Solve R b = c for upper-triangular R. Throws /singular/ when a pivot is negligible. */
export function backSolve(R: number[][], c: number[]): number[] {
  const p = R.length;
  const scale = Math.max(...R.map((r, i) => Math.abs(r[i])), 1e-300);
  const b = new Array<number>(p).fill(0);
  for (let i = p - 1; i >= 0; i--) {
    if (Math.abs(R[i][i]) < 1e-10 * scale) throw new Error('singular design matrix');
    let s = c[i];
    for (let j = i + 1; j < p; j++) s -= R[i][j] * b[j];
    b[i] = s / R[i][i];
  }
  return b;
}

/** (XᵀX)⁻¹ = R⁻¹ R⁻ᵀ, built column by column from R⁻¹. */
export function xtxInverse(R: number[][]): number[][] {
  const p = R.length;
  const cols = Array.from({ length: p }, (_, j) => backSolve(R, R.map((_, i) => (i === j ? 1 : 0))));
  // cols[j][i] = Rinv[i][j]
  return Array.from({ length: p }, (_, i) =>
    Array.from({ length: p }, (_, j) => cols.reduce((s, _c, k) => s + cols[k][i] * cols[k][j], 0)),
  );
}
