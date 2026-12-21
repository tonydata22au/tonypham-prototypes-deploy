/**
 * Split conformal: the ceil((n+1)(1-alpha))-th smallest score. Intervals are prediction ± this value.
 * Matches numpy quantile(method="higher") at level ceil((n+1)(1-alpha))/n. Infinity when n is too small for that level.
 */
export function conformalQuantile(scores: number[], alpha: number): number {
  const n = scores.length, k = Math.ceil((n + 1) * (1 - alpha));
  return k > n || n === 0 ? Infinity : [...scores].sort((a, b) => a - b)[k - 1];
}
