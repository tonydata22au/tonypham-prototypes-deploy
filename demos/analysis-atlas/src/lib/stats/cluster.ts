import type { Rng } from '../../content/types';

const d2 = (a: number[], b: number[]) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);

/**
 * Lloyd's k-means from the given start centres: assign each row to its nearest centre, move each centre to the mean of its rows, repeat
 * until no row changes (or `maxIter`). Matches scikit-learn KMeans(init=centres, n_init=1, algorithm='lloyd', tol=0).
 * shortcut: a group that empties keeps its old centre (scikit-learn moves it to the farthest row); upgrade if empty groups matter.
 * Everything is NaN when there are fewer rows than groups.
 */
export function kmeans(X: number[][], init: number[][], maxIter = 100) {
  const k = init.length, n = X.length;
  if (k < 1 || n < k) return { labels: X.map(() => NaN), centers: init.map((c) => c.map(() => NaN)), inertia: NaN, iters: 0 };
  let centers = init.map((c) => [...c]), labels = Array<number>(n).fill(-1), iters = 0;
  for (; iters < maxIter; iters++) {
    const next = X.map((x) => centers.reduce((best, c, j) => (d2(x, c) < d2(x, centers[best]) ? j : best), 0));
    const changed = next.some((l, i) => l !== labels[i]);
    labels = next;
    centers = centers.map((c, j) => {
      const rows = X.filter((_, i) => labels[i] === j);
      return rows.length ? c.map((_, m) => rows.reduce((s, r) => s + r[m], 0) / rows.length) : c;
    });
    if (!changed) break;
  }
  return { labels, centers, inertia: X.reduce((s, x, i) => s + d2(x, centers[labels[i]]), 0), iters };
}

/** k-means++ start: the first centre is a random row, each next one is drawn with chance proportional to its squared distance from the nearest centre. */
export function kmeansPlusPlus(X: number[][], k: number, rng: Rng): number[][] {
  const out = [X[Math.min(X.length - 1, Math.floor(rng.next() * X.length))]];
  while (out.length < k) {
    const w = X.map((x) => Math.min(...out.map((c) => d2(x, c))));
    const total = w.reduce((s, v) => s + v, 0);
    let r = rng.next() * total, i = 0;
    for (; i < X.length - 1 && r >= w[i]; i++) r -= w[i];
    out.push(X[i]);
  }
  return out.map((c) => [...c]);
}

/** Mean silhouette (scikit-learn silhouette_score, euclidean). NaN with fewer than 2 or all-distinct groups. */
export function silhouette(X: number[][], labels: number[]): number {
  const ids = [...new Set(labels)], n = X.length;
  if (ids.length < 2 || ids.length >= n) return NaN;
  const dist = (a: number[], b: number[]) => Math.sqrt(d2(a, b));
  let total = 0;
  for (let i = 0; i < n; i++) {
    const mean = (g: number) => {
      const rows = X.filter((_, j) => labels[j] === g && j !== i);
      return rows.reduce((s, r) => s + dist(X[i], r), 0) / rows.length;
    };
    if (labels.filter((l) => l === labels[i]).length < 2) continue; // a one-row group scores 0
    const a = mean(labels[i]), b = Math.min(...ids.filter((g) => g !== labels[i]).map(mean));
    total += Math.max(a, b) > 0 ? (b - a) / Math.max(a, b) : 0;
  }
  return total / n;
}

/** Share of rows whose group holds a majority of one planted group: sum over groups of the biggest planted count, over n. */
export function purity(labels: number[], truth: number[]): number {
  const by = new Map<number, Map<number, number>>();
  labels.forEach((l, i) => { const m = by.get(l) ?? new Map<number, number>(); m.set(truth[i], (m.get(truth[i]) ?? 0) + 1); by.set(l, m); });
  return [...by.values()].reduce((s, m) => s + Math.max(...m.values()), 0) / labels.length;
}
