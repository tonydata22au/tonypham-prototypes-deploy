import { chi2Sf } from '../distributions';

/** Eigen-decomposition of a symmetric matrix by cyclic Jacobi rotations. Returns eigenvalues (descending) and unit eigenvectors as rows. */
function jacobiEigen(S: number[][]) {
  const p = S.length, A = S.map((r) => [...r]), V: number[][] = S.map((_, i) => S.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let i = 0; i < p; i++) for (let j = i + 1; j < p; j++) off += A[i][j] ** 2;
    if (off < 1e-30) break;
    for (let a = 0; a < p; a++) for (let b = a + 1; b < p; b++) {
      if (Math.abs(A[a][b]) < 1e-300) continue;
      const th = (A[b][b] - A[a][a]) / (2 * A[a][b]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < p; k++) { const x = A[k][a], y = A[k][b]; A[k][a] = c * x - s * y; A[k][b] = s * x + c * y; }
      for (let k = 0; k < p; k++) { const x = A[a][k], y = A[b][k]; A[a][k] = c * x - s * y; A[b][k] = s * x + c * y; }
      for (let k = 0; k < p; k++) { const x = V[k][a], y = V[k][b]; V[k][a] = c * x - s * y; V[k][b] = s * x + c * y; }
    }
  }
  const order = A.map((_, i) => i).sort((i, j) => A[j][j] - A[i][i]);
  return { values: order.map((i) => A[i][i]), vectors: order.map((i) => V.map((r) => r[i])) };
}

/**
 * Principal components: centre each column, eigen-decompose the covariance matrix (divide by n - 1), keep the top `k`.
 * Matches scikit-learn PCA(svd_solver='full') up to the sign of each component. `ratio` is each component's share of the total variance.
 * Everything is NaN with fewer than 2 rows or no variation at all. A component's sign is arbitrary: compare components and scores up to sign.
 */
export function pca(X: number[][], k: number) {
  const n = X.length, p = X[0]?.length ?? 0, kk = Math.max(0, Math.min(k, p));
  const nan = (len: number) => Array<number>(len).fill(NaN);
  const bad = { variance: nan(kk), ratio: nan(kk), components: Array.from({ length: kk }, () => nan(p)), scores: X.map(() => nan(kk)) };
  if (n < 2 || p < 1) return bad;
  const mean = Array.from({ length: p }, (_, j) => X.reduce((s, r) => s + r[j], 0) / n), C = X.map((r) => r.map((v, j) => v - mean[j]));
  const S = Array.from({ length: p }, (_, a) => Array.from({ length: p }, (_, b) => C.reduce((s, r) => s + r[a] * r[b], 0) / (n - 1)));
  const total = S.reduce((s, r, i) => s + r[i], 0);
  if (!(total > 1e-12)) return bad;
  const e = jacobiEigen(S), comps = e.vectors.slice(0, kk).map((v) => { // fix the sign: the largest-magnitude entry is positive, so repeated runs agree
    const big = v.reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m), 0);
    return big < 0 ? v.map((x) => -x) : v;
  });
  const variance = e.values.slice(0, kk).map((v) => Math.max(0, v));
  return { variance, ratio: variance.map((v) => v / total), components: comps, scores: C.map((r) => comps.map((c) => c.reduce((s, x, j) => s + x * r[j], 0))) };
}

/**
 * Share of each row's `k` nearest neighbours in the original columns that are still among its `k` nearest in the map. 1 means every close pair stayed close.
 * NaN with fewer than k + 2 rows.
 */
export function neighbourOverlap(X: number[][], Y: number[][], k = 5): number {
  const n = X.length;
  if (n < k + 2) return NaN;
  const nearest = (M: number[][], i: number) => M.map((r, j) => ({ j, d: r.reduce((s, v, m) => s + (v - M[i][m]) ** 2, 0) })).filter((o) => o.j !== i).sort((a, b) => a.d - b.d || a.j - b.j).slice(0, k).map((o) => o.j);
  let hit = 0;
  for (let i = 0; i < n; i++) { const b = new Set(nearest(Y, i)); hit += nearest(X, i).filter((j) => b.has(j)).length; }
  return hit / (n * k);
}

/** Lower Cholesky factor of a symmetric matrix, or null when it is not positive definite (a column with no spread, or a column copied from another). */
function cholesky(S: number[][]): number[][] | null {
  const p = S.length, L = S.map(() => Array<number>(p).fill(0));
  for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) {
    const s = S[i][j] - L[i].slice(0, j).reduce((t, v, k) => t + v * L[j][k], 0);
    if (i === j) { if (!(s > 1e-12)) return null; L[i][i] = Math.sqrt(s); } else L[i][j] = s / L[j][j];
  }
  return L;
}

/** Solves L Z = B for lower-triangular L by forward substitution. */
const solveLower = (L: number[][], B: number[][]) => {
  const Z = B.map((r) => [...r]);
  for (let i = 0; i < L.length; i++) for (let c = 0; c < Z[i].length; c++) {
    for (let k = 0; k < i; k++) Z[i][c] -= L[i][k] * Z[k][c];
    Z[i][c] /= L[i][i];
  }
  return Z;
};

/**
 * Canonical correlations between the columns of X and the columns of Y: whiten each set with its Cholesky factor, then they are the
 * singular values of the whitened cross-covariance (found here as the square roots of its eigenvalues). Matches numpy.
 * NaN with too few rows (n <= p + q) or a column with no spread.
 */
export function cca(X: number[][], Y: number[][]) {
  const n = X.length, p = X[0]?.length ?? 0, q = Y[0]?.length ?? 0, m = Math.max(0, Math.min(p, q));
  const bad = { corr: Array<number>(m).fill(NaN) };
  if (n <= p + q || Y.length !== n || m < 1) return bad;
  const mean = (M: number[][], j: number) => M.reduce((s, r) => s + r[j], 0) / n;
  const mx = Array.from({ length: p }, (_, j) => mean(X, j)), my = Array.from({ length: q }, (_, j) => mean(Y, j));
  const cov = (A: number[][], ma: number[], B: number[][], mb: number[]) =>
    ma.map((a, i) => mb.map((b, j) => A.reduce((s, r, t) => s + (r[i] - a) * (B[t][j] - b), 0) / (n - 1)));
  const Lx = cholesky(cov(X, mx, X, mx)), Ly = cholesky(cov(Y, my, Y, my));
  if (!Lx || !Ly) return bad;
  const A = solveLower(Lx, cov(X, mx, Y, my)), K = solveLower(Ly, A[0].map((_, j) => A.map((r) => r[j]))); // K is q x p: the transpose of the whitened cross-covariance
  const KK = Array.from({ length: p }, (_, a) => Array.from({ length: p }, (_, b) => K.reduce((s, r) => s + r[a] * r[b], 0)));
  return { corr: jacobiEigen(KK).values.slice(0, m).map((v) => Math.sqrt(Math.min(1, Math.max(0, v)))) };
}

/**
 * Correspondence analysis of a table of counts: the principal inertias are the squared singular values of the standardised residuals
 * (observed share minus expected share, over the square root of the expected share). Their sum, the total inertia, equals chi-square / n.
 * NaN for a table with fewer than 2 rows or columns, no counts, or an empty row or column.
 */
export function correspondence(T: number[][]) {
  const R = T.length, C = T[0]?.length ?? 0, k = Math.max(0, Math.min(R, C) - 1);
  const n = T.reduce((s, r) => s + r.reduce((t, v) => t + v, 0), 0);
  const r = T.map((row) => row.reduce((s, v) => s + v, 0) / n), c = Array.from({ length: C }, (_, j) => T.reduce((s, row) => s + row[j], 0) / n);
  const bad = { inertias: Array<number>(k).fill(NaN), total: NaN, chi2: NaN, p: NaN, n };
  if (R < 2 || C < 2 || !(n > 0) || r.some((v) => !(v > 0)) || c.some((v) => !(v > 0))) return bad;
  const S = T.map((row, i) => row.map((v, j) => (v / n - r[i] * c[j]) / Math.sqrt(r[i] * c[j])));
  const SS = S.map((a) => S.map((b) => a.reduce((s, v, j) => s + v * b[j], 0)));
  const inertias = jacobiEigen(SS).values.slice(0, k).map((v) => Math.max(0, v)), total = inertias.reduce((s, v) => s + v, 0);
  return { inertias, total, chi2: total * n, p: chi2Sf(total * n, (R - 1) * (C - 1)), n };
}

/**
 * First PLS component for one outcome: the weights are each centred column's covariance with the outcome, the component is the weighted sum
 * of the columns, and the R-squared is the squared correlation of that component with the outcome (in-sample). Matches scikit-learn
 * PLSRegression(n_components=1, scale=False). NaN with fewer than 3 rows, a flat outcome, or no column that moves with the outcome.
 */
export function pls1(X: number[][], y: number[]) {
  const n = X.length, p = X[0]?.length ?? 0, bad = { r2: NaN, weights: Array<number>(p).fill(NaN) };
  if (n < 3 || p < 1 || y.length !== n) return bad;
  const my = y.reduce((s, v) => s + v, 0) / n, mx = Array.from({ length: p }, (_, j) => X.reduce((s, r) => s + r[j], 0) / n);
  const w = mx.map((m, j) => X.reduce((s, r, i) => s + (r[j] - m) * (y[i] - my), 0)), norm = Math.sqrt(w.reduce((s, v) => s + v * v, 0));
  const t = X.map((r) => r.reduce((s, v, j) => s + (v - mx[j]) * w[j], 0)), stt = t.reduce((s, v) => s + v * v, 0), syy = y.reduce((s, v) => s + (v - my) ** 2, 0);
  if (!(norm > 1e-12) || !(stt > 1e-12) || !(syy > 1e-12)) return bad;
  const sty = t.reduce((s, v, i) => s + v * (y[i] - my), 0); // t has mean 0
  return { r2: (sty * sty) / (stt * syy), weights: w.map((v) => v / norm) };
}
