import type { Params, SliderSpec, VerdictRule } from '../types';
import { take } from '../q02/sim';

export { barsChart, groupsChart, normPool, pRules, pools, tableChart, tex, unifPool, unifs } from '../q02/sim';

/** The five sliders every "typical value and spread" sandbox shares. */
export const COLUMN_SLIDERS: SliderSpec[] = [
  { key: 'n', label: 'How many values', min: 5, max: 100, step: 1, default: 30,
    meaning: 'How many rows the column holds.', fromData: 'Count the filled rows in your column. A spreadsheet COUNT does it.' },
  { key: 'center', label: 'Typical value', min: 0, max: 100, step: 1, default: 50,
    meaning: 'The usual value that most rows sit around.', fromData: 'Take the average or the median of your column.' },
  { key: 'spread', label: 'Natural spread', min: 1, max: 20, step: 0.5, default: 8,
    meaning: 'How much ordinary rows differ from each other.', fromData: 'Use the standard deviation of your column.' },
  { key: 'outliers', label: 'Number of huge values', min: 0, max: 5, step: 1, default: 2,
    meaning: 'How many rows hold a wildly large value, such as a keying error.', fromData: 'Sort your column from largest down and count the rows far above the rest.' },
  { key: 'outlierSize', label: 'How huge (in spreads)', min: 0, max: 20, step: 1, default: 8,
    meaning: 'How far above the usual value the huge ones sit, measured in spreads.', fromData: 'Take your largest value, subtract the usual value, then divide by the spread.' },
];

/** A column of n numbers around `center` with `spread`; the first `outliers` of them are swapped for huge ones. At least one stays normal. */
export function column(z: number[], p: Params) {
  const n = Math.round(p.n), k = Math.min(Math.round(p.outliers), n - 1);
  const values = take(z, n, p.center, p.spread);
  for (let i = 0; i < k; i++) values[i] = p.center + p.spread * p.outlierSize * (1 + 0.1 * i);
  return { values, clean: values.slice(k), k };
}

/** Standard-normal-ish values bent into a skewed shape by `skew` (0 = bell), with a few huge values on top. For the shape tests. */
export function shaped(z: number[], p: Params) {
  const n = Math.round(p.n), k = Math.min(Math.round(p.outliers), n - 1);
  const values = z.slice(0, n).map((v) => (p.skew > 1e-9 ? (Math.exp(p.skew * v) - 1) / p.skew : v));
  for (let i = 0; i < k; i++) values[i] = p.outlierSize * (1 + 0.1 * i);
  return values;
}

/** Slider specs for the shape tests (Q-Q plot, Shapiro-Wilk, Anderson-Darling). */
export const shapeSliders = (min: number, max: number, def: number): SliderSpec[] => [
  { key: 'n', label: 'How many values', min, max, step: 1, default: def,
    meaning: 'How many rows the column holds.', fromData: 'Count the filled rows in your column. A spreadsheet COUNT does it.' },
  { key: 'skew', label: 'Lopsidedness (0 = bell shape)', min: 0, max: 1.5, step: 0.1, default: 0,
    meaning: 'How strongly the data leans, with a long tail on one side.', fromData: 'Draw a histogram of your column. A longer tail on one side means a higher setting.' },
  { key: 'outliers', label: 'Number of huge values', min: 0, max: 5, step: 1, default: 0,
    meaning: 'How many rows hold a wildly large value, such as a keying error.', fromData: 'Sort your column from largest down and count the rows far above the rest.' },
  { key: 'outlierSize', label: 'How huge', min: 0, max: 12, step: 1, default: 6,
    meaning: 'How far the huge values sit from the rest of the data.', fromData: 'Compare your largest value with the median, using the typical spread as the unit.' },
];

/** Two rules on a "how much do extremes distort this" ratio: at 1.5 or more the plain statistic is being stretched. */
export const stretchRules = (metric: string, calm: string, stretched: string): VerdictRule[] => [
  { when: 'the extremes stretch the plain statistic', metric, op: 'gte', value: 1.5, means: stretched },
  { when: 'the extremes barely matter', metric, op: 'lt', value: 1.5, means: calm },
];

/** Equal-width histogram bars (`bins` of them) for a column, labelled by each bin's start. */
export function histBars(values: number[], bins = 10) {
  const lo = Math.min(...values), hi = Math.max(...values), w = (hi - lo) / bins || 1, counts = Array<number>(bins).fill(0);
  for (const v of values) counts[Math.min(bins - 1, Math.floor((v - lo) / w))]++;
  return { type: 'bars' as const, bars: counts.map((value, i) => ({ label: (lo + i * w).toFixed(1), value })) };
}
