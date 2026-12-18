import type { Params, Rng, SliderSpec, VerdictRule } from '../types';
import { normPool } from './sim';

/** Sliders shared by the "odd rows in a cloud of points" sandboxes; each method adds its own knob. */
export const cloudSliders = (knob: SliderSpec, share: SliderSpec = { key: 'share', label: 'Share of rows flagged (%)', min: 1, max: 20, step: 1, default: 8,
  meaning: 'The share of rows you choose to flag for review.', fromData: 'Divide the rows your team can review by the total number of rows.' }): SliderSpec[] => [
  { key: 'n', label: 'How many rows', min: 30, max: 100, step: 1, default: 60,
    meaning: 'How many rows are in the table being checked.', fromData: 'Count the rows in your table, not counting the header.' },
  { key: 'outliers', label: 'Odd rows planted', min: 0, max: 6, step: 1, default: 3,
    meaning: 'How many rows behave very differently from the rest.', fromData: 'Count the rows your team already knows are wrong or suspicious, such as confirmed fraud.' },
  { key: 'distance', label: 'How far out they sit', min: 2, max: 10, step: 1, default: 6,
    meaning: 'How far the odd rows sit from the normal rows.', fromData: 'Compare an odd row with the average row, column by column, in typical spreads.' },
  knob,
  share,
];

export const cloudRules = (missed: string, clean: string): VerdictRule[] => [
  { when: 'no odd rows were planted', metric: 'planted', op: 'lt', value: 1, means: 'nothing to find: everything flagged is a false alarm' },
  { when: 'some planted odd rows were missed', metric: 'missed', op: 'gte', value: 1, means: missed },
  { when: 'every planted odd row was caught', metric: 'missed', op: 'lt', value: 1, means: clean },
];

/**
 * Illustrative only. A 2-D cloud of rows with some odd rows planted at `distance`; each row's score is its distance from the centre plus noise.
 * `quality` (0 to 1) is how well the method's own knob is set: the worse it is, the noisier the score. The top `flagShare` of rows are flagged.
 */
export function cloud(rng: Rng, p: Params, quality: number, flagShare: number) {
  const z = [normPool(rng, 100), normPool(rng, 100), normPool(rng, 100)];
  const n = Math.round(p.n), k = Math.min(Math.round(p.outliers), n - 1), noise = 0.3 + 2.5 * (1 - quality);
  const pts: [number, number][] = z[0].slice(0, n).map((x, i) => [x, z[1][i]]);
  for (let i = 0; i < k; i++) { const a = (2 * Math.PI * i) / k + 0.7; pts[i] = [p.distance * Math.cos(a), p.distance * Math.sin(a)]; }
  const score = pts.map(([x, y], i) => Math.hypot(x, y) + noise * Math.abs(z[2][i]));
  const take = Math.max(1, Math.ceil((flagShare / 100) * n)), cut = [...score].sort((a, b) => b - a)[take - 1];
  const flagged = score.map((s) => s >= cut);
  const caught = flagged.filter((f, i) => f && i < k).length;
  return {
    values: { caught, planted: k, missed: k - caught, falseAlarms: flagged.filter(Boolean).length - caught },
    chart: { type: 'scatter' as const, points: pts },
  };
}
