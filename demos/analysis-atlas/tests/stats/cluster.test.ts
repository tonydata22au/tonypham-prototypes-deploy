import { describe, it, expect } from 'vitest';
import { kmeans, silhouette } from '@/lib/stats/cluster';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);

describe.each(['separated', 'overlapping'] as const)('k-means vs scikit-learn KMeans (%s data)', (name) => {
  const d = inputs.cluster[name], ref = reference.cluster[name], r = kmeans(d.X, d.init, 500);
  it('same labels, centres and inertia from the same start, to 1e-6', () => {
    expect(r.labels).toEqual(ref.labels);
    expect(rel(r.inertia, ref.inertia)).toBeLessThan(1e-6);
    ref.centers.forEach((c, i) => c.forEach((v, j) => expect(rel(r.centers[i][j], v), `centre ${i},${j}`).toBeLessThan(1e-6)));
  });
  it('silhouette matches scikit-learn silhouette_score to 1e-6', () => expect(rel(silhouette(d.X, r.labels), ref.silhouette)).toBeLessThan(1e-6));
});

describe('k-means edge cases', () => {
  it('gives NaN, not a crash, with fewer rows than groups or one group', () => {
    expect(kmeans([[1, 2]], [[1, 2], [3, 4]], 10).inertia).toBeNaN();
    expect(silhouette([[1, 2], [3, 4]], [0, 0])).toBeNaN();
  });
});
