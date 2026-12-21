/* rb5a: benchmark forecasts (naive, drift, seasonal naive) and Holt-style ETS(A,A,N). Pure functions, no randomness. */

/** Repeat the last value h times. */
export const naiveForecast = (y: number[], h: number): number[] => Array.from({ length: h }, () => y[y.length - 1]);

/** Last value plus the average step between first and last value, times the steps ahead. */
export const driftForecast = (y: number[], h: number): number[] => {
  const slope = y.length > 1 ? (y[y.length - 1] - y[0]) / (y.length - 1) : 0;
  return Array.from({ length: h }, (_, k) => y[y.length - 1] + (k + 1) * slope);
};

/** Each forecast is the value from the same point in the cycle, one or more cycles back. Needs at least one full cycle (NaN otherwise). */
export const seasonalNaiveForecast = (y: number[], m: number, h: number): number[] =>
  Array.from({ length: h }, (_, k) => (m >= 1 && y.length >= m ? y[y.length - m + (k % m)] : NaN));

export const mae = (actual: number[], forecast: number[]): number => actual.reduce((s, v, i) => s + Math.abs(v - forecast[i]), 0) / actual.length;

/**
 * ETS(A,A,N): additive error, additive trend, no season, with given weights.
 * Same recursion as statsmodels ETSModel(error='add', trend='add'): e = y - (l + b); l += b + alpha*e; b += beta*e.
 * Starts from level l0 and trend b0 (default: first value, first step). Returns the squared one-step error sum and the h-step forecast.
 */
export function etsAAN(y: number[], alpha: number, beta: number, h: number, l0 = y[0], b0 = y.length > 1 ? y[1] - y[0] : 0) {
  let l = l0, b = b0, sse = 0;
  for (const v of y) { const e = v - (l + b); sse += e * e; l += b + alpha * e; b += beta * e; }
  return { sse, level: l, trend: b, forecast: Array.from({ length: h }, (_, k) => l + (k + 1) * b) };
}

/** Pick the (alpha, beta) pair on a grid with the smallest one-step squared error; the first pair wins a tie. In this error-correction form beta = alpha x Holt's weight, so pairs with beta above alpha are skipped. */
export function etsGrid(y: number[], alphas: number[], betas: number[], l0?: number, b0?: number) {
  let best = { alpha: alphas[0], beta: betas[0], sse: Infinity };
  for (const a of alphas) for (const b of betas) { if (b > a) continue; const s = etsAAN(y, a, b, 0, l0, b0).sse; if (s < best.sse) best = { alpha: a, beta: b, sse: s }; }
  return best;
}
