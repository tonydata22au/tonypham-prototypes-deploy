import type { Params, Rng, SliderSpec } from '../types';

/** The shared dots for the three correlation sandboxes: a trend, noise on top, and one optional far-out point. */
export const scatterParams = (withBend = false): SliderSpec[] => [
  { key: 'strength', label: 'Trend strength', min: 0, max: 1, step: 0.05, default: 0.9, meaning: 'How closely the two columns follow one trend.', fromData: 'Look at your scatter chart: dots tight along a line mean high, a loose cloud means low.' },
  { key: 'noise', label: 'Scatter around the trend', min: 0, max: 3, step: 0.1, default: 0.8, meaning: 'How far real rows stray from the trend through ordinary variation.', fromData: 'Check how far your rows sit above or below the fitted trend line.' },
  { key: 'n', label: 'Number of points', min: 5, max: 100, step: 1, default: 30, meaning: 'How many rows, such as weeks or customers, enter the calculation.', fromData: 'The row count of your two columns after you remove blanks.' },
  { key: 'extreme', label: 'Add an extreme point (0 = none)', min: 0, max: 10, step: 1, default: 0, meaning: 'One unusual row far from the rest, such as a data-entry error.', fromData: 'Sort each column and check whether the largest or smallest value sits far from the others.' },
  ...(withBend ? [{ key: 'bend', label: 'Bend the trend into a curve', min: 0, max: 1, step: 0.1, default: 0, meaning: 'How much the trend curves instead of running straight.', fromData: 'Plot the two columns and see whether the dots bow away from a straight line.' }] : []),
];

/** Each dot draws its position and its noise in a fixed order, so moving one slider does not reshuffle the cloud. */
export function scatterData(p: Params, rng: Rng) {
  const n = Math.round(p.n), bend = p.bend ?? 0;
  const x: number[] = [], y: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = rng.next(), z = rng.normal();
    const shape = bend > 0 ? (Math.exp(3 * bend * t) - 1) / (Math.exp(3 * bend) - 1) : t;
    x.push(10 * t);
    y.push(10 * p.strength * shape + 2 * p.noise * z);
  }
  if (p.extreme > 0) { x.push(9.5); y.push(-2 * p.extreme); } // far below the trend, near the right edge
  return { x, y, points: x.map((v, i) => [v, y[i]] as [number, number]) };
}

/** A number for a KaTeX string, or "n/a" when the sandbox has no valid result. */
export const tex = (v: number, digits = 2) => (Number.isFinite(v) ? v.toFixed(digits) : '\\text{n/a}');
