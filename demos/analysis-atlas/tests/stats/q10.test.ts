import { describe, it, expect } from 'vitest';
import { dijkstra, pagerank } from '@/lib/stats/network';
import { fftAmplitude } from '@/lib/stats/signal';
import { moransI } from '@/lib/stats/spatial';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
const net = inputs.network;

describe('PageRank vs the exact linear solve in numpy', () => {
  const r = pagerank(net.n, net.edges as [number, number][], 0.85);
  it('matches every page to 1e-6 and adds to 1', () => {
    reference.network.pagerank.forEach((v, i) => expect(rel(r[i], v), `page ${i}`).toBeLessThan(1e-6));
    expect(Math.abs(r.reduce((a, b) => a + b, 0) - 1)).toBeLessThan(1e-9);
  });
  it('returns an empty list, not a crash, for an empty network', () => expect(pagerank(0, [], 0.85)).toEqual([]));
});

describe('Dijkstra vs scipy.sparse.csgraph.dijkstra', () => {
  const edges = [...net.roads, ...net.roads.map(([a, b, w]) => [b, a, w])] as [number, number, number][];
  const d = dijkstra(net.n, edges, net.source);
  it('matches every distance, with Infinity where no road leads', () => {
    reference.network.dijkstra.forEach((v, i) => (v === null ? expect(d[i]).toBe(Infinity) : expect(d[i]).toBeCloseTo(v, 9)));
  });
});

describe('FFT amplitude vs numpy.fft.fft', () => {
  const a = fftAmplitude(inputs.signal.x);
  it('matches all 64 bins to 1e-6', () => {
    expect(a).toHaveLength(64);
    reference.signal.amplitude.forEach((v, i) => expect(rel(a[i], v), `bin ${i}`).toBeLessThan(1e-6));
  });
  it('pads to the next power of two for other lengths', () => expect(fftAmplitude([1, 2, 3])).toHaveLength(4));
});

describe("Moran's I (normality assumption) vs numpy", () => {
  const r = moransI(inputs.spatial.values, inputs.spatial.w);
  it('I, expected value, variance and z match to 1e-6, p to 1e-4', () => {
    expect(rel(r.I, reference.spatial.I)).toBeLessThan(1e-6);
    expect(rel(r.expected, reference.spatial.expected)).toBeLessThan(1e-6);
    expect(rel(r.variance, reference.spatial.variance)).toBeLessThan(1e-6);
    expect(rel(r.z, reference.spatial.z)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - reference.spatial.p)).toBeLessThan(1e-4);
  });
  it('gives NaN when every value is the same', () => expect(moransI([2, 2, 2, 2], [[0, 1, 0, 0], [1, 0, 1, 0], [0, 1, 0, 1], [0, 0, 1, 0]]).I).toBeNaN());
});
