import type { MethodDetail } from '../../types';
import { barsChart, normPool, take, tex, unifPool } from '../sim';

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** Sorted-array quantile with straight-line steps between neighbours. */
const quantile = (s: number[], q: number) => { const h = q * (s.length - 1), i = Math.floor(h); return s[i] + (h - i) * ((s[i + 1] ?? s[i]) - s[i]); };
const DRAW = 100; // the largest sample any slider allows: each resample reads this many fixed uniforms

const detail: MethodDetail = {
  id: 'bootstrap-ci',
  analogy: 'You have one bag of 60 order values and want to know how much the typical order might wobble. You cannot go back and collect more bags. So you draw 60 orders from the bag, put each one back after noting it, and record the median. Repeat a thousand times. The spread of those medians is your error bar.',
  formula: {
    latex: '\\text{CI}_{\\,1-\\sym{alpha}{\\alpha}} = \\left[\\ \\sym{theta}{\\theta^{*}}_{(\\alpha/2)},\\ \\ \\theta^{*}_{(1-\\alpha/2)}\\ \\right]\\quad\\text{from }\\sym{B}{B}\\text{ resamples}',
    symbols: {
      alpha: 'The share of resamples you leave out in total, split between the two ends. For a 95% interval it is 5%.',
      theta: 'The measure (median, ratio, anything) recomputed on one resample. The two ends are the values that cut off the lowest and highest slices of these.',
      B: 'The number of resamples you draw. More resamples make the two ends steadier.',
    },
    substituted: (o, p) => `\\hat\\theta = ${tex(o.values.estimate, 1)},\\ \\text{CI}_{${tex(p.level * 100, 0)}\\%} = [${tex(o.values.lo, 1)},\\ ${tex(o.values.hi, 1)}],\\ B = ${tex(p.resamples, 0)}`,
  },
  howToUse: {
    inputs: ['One column of numbers, one row per person or order', 'The measure you want a range for, such as the median or the average of a ratio', 'A confidence level you pick before you look, such as 95%'],
    steps: [
      'Draw as many rows as you have, picking at random with replacement, so some rows repeat and some are left out.',
      'Compute your measure on that resample and store it. Repeat this several hundred to a thousand times.',
      'Sort the stored values. The cut-offs that leave out the lowest and highest slices are your interval.',
      'Report the measure from your real data together with the range.',
    ],
  },
  keyMetrics: [
    { name: 'Interval ends (lower, upper)', range: 'same units as your data', meaning: 'The range that holds the middle share of the resampled measures, such as the middle 95%.' },
    { name: 'Interval width', range: '0 or more', meaning: 'Upper end minus lower end. A narrow range means your measure is pinned down. A wide one means more data would help.' },
    { name: 'Bootstrap standard error', range: '0 or more', meaning: 'The spread of the resampled measures. It is a plain-words size for how much the measure wobbles from sample to sample.' },
  ],
  benefits: [
    'Works for medians, ratios, percentiles and other measures that have no simple error-bar formula.',
    'Needs no assumption that your data is bell-shaped.',
    'Uses only your own data and a computer, so it is easy to explain to a business reader.',
    'The same code works for any measure: swap the one line that computes it.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the interval is narrower than 20% of the measure (a rough guide, not a standard)', metric: 'rel', op: 'lt', value: 0.2, means: 'the measure is fairly well pinned down for most business decisions' },
      { when: 'the interval is 20% of the measure or wider (a rough guide, not a standard)', metric: 'rel', op: 'gte', value: 0.2, means: 'the measure is loose: any decision that depends on a small difference needs more data' },
    ],
    answerTheQuestion: 'The true value of your measure plausibly sits inside the interval. A 95% interval means that the method catches the true value in about 95 of 100 repeated samples, not that this one range is 95% certain.',
    nextAction: 'If the range is too wide for your decision, collect more rows. If it is fine, report the measure with the range, never the measure alone.',
  },
  watchOutFor: [
    'It cannot fix a bad sample. If your rows are not typical of the people you care about, the range is precise but wrong.',
    'Rows must be independent. If one customer appears many times, resample customers, not rows.',
    'Very small samples give ranges that are too narrow, because the resamples can only reuse what you saw.',
    'Measures driven by the largest values, such as the maximum, are poorly served by this method.',
  ],
  fitsWhen: [
    'You need an error bar for a median, a ratio or a percentile and no simple formula exists.',
    'Your data is lopsided or has a few very large values, so a bell-shape formula would mislead.',
    'You can afford several hundred quick recalculations on your own data.',
  ],
  assumptions: [
    { text: 'The sample is large enough to look like the wider group. As a rule of thumb, aim for at least 30 rows.', check: 'min-rows' },
    { text: 'Each row is a separate, independent person or order.' },
    { text: 'Your sample was drawn fairly from the group you want to describe.' },
  ],
  fixedConstants: [],
  alternatives: [
    { id: 'delta-method', pickWhen: 'When your measure is a ratio or product of averages and you want a quick formula-based error bar.' },
    { id: 'one-sample-t-test', pickWhen: 'When the measure is a plain average and the data is roughly bell-shaped.' },
  ],
  python: {
    snippet: `import numpy as np
from scipy.stats import bootstrap

rng = np.random.default_rng(42)
spend = rng.lognormal(mean=3.5, sigma=0.8, size=80)   # lopsided order values

# method="percentile" matches the formula: the cut-offs of the sorted resampled medians.
# scipy's default, "BCa", adjusts the ends for skew and may differ slightly.
res = bootstrap((spend,), np.median, n_resamples=2000, confidence_level=0.95,
                method="percentile", random_state=rng)
low, high = res.confidence_interval
print(f"median {np.median(spend):.1f}, 95% interval {low:.1f} to {high:.1f}")
print(f"bootstrap standard error {res.standard_error:.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'What is the typical order value, and how sure are we, when a few huge orders skew the average?',
      whatTheyDid: 'An analyst takes the median of 80 orders, resamples the orders 2,000 times, and reports the middle 95% of the resampled medians as the range.',
    },
    {
      kind: 'typical',
      question: 'Did revenue per visitor rise in the test, when no simple error-bar formula exists for that ratio?',
      whatTheyDid: 'A product team resamples visitors in each arm, recomputes revenue per visitor on every resample, and checks whether the interval for the difference stays above zero.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.bootstrap' },
  ],
  sandbox: {
    prep: ['Put the numbers in one column, one row per person or order.', 'Delete blank cells and obvious typing slips, and note how many rows remain.', 'Decide the measure (median, ratio, percentile) and the confidence level before you look at results.'],
    kind: 'bootstrap-ci', mode: 'illustrative', headline: 'width',
    params: [
      { key: 'n', label: 'Rows in your sample', min: 10, max: 100, step: 5, default: 60, meaning: 'How many orders or people your single sample holds.', fromData: 'The number of rows in your column after you delete blanks.' },
      { key: 'typical', label: 'Typical order value', min: 10, max: 200, step: 5, default: 50, meaning: 'The middle value of your orders, in your own currency or unit.', fromData: 'The median of your numbers column.' },
      { key: 'skew', label: 'How lopsided the values are', min: 0.1, max: 1.5, step: 0.05, default: 0.8, meaning: 'Higher means a few very large values stretch the top end. Low means values sit close together.', fromData: 'Compare the average of your column with its median: the further apart they are, the higher this is.' },
      { key: 'resamples', label: 'Number of resamples', min: 200, max: 1000, step: 100, default: 1000, meaning: 'How many times the sample is redrawn. More draws give steadier interval ends.', fromData: 'Count the rows in your column. The resample count itself is your choice in the code, so more rows do not change it.' },
      { key: 'level', label: 'Confidence level', min: 0.8, max: 0.99, step: 0.01, default: 0.95, meaning: 'The share of resampled medians the interval must cover. Higher gives a wider range.', fromData: 'Count the rows in your column: with few rows the range stays wide at any level you pick.' },
    ],
    labels: { width: 'Interval width', estimate: 'Median of your sample', lo: 'Lower end', hi: 'Upper end', se: 'Bootstrap standard error', rel: 'Width as a share of the median' },
    compute: (p, rng) => {
      // Fixed draws up front: sample values and every resample's row picks never change when a slider moves.
      const z = normPool(rng, 100), u = unifPool(rng, 1000 * DRAW);
      const n = Math.round(p.n), B = Math.round(p.resamples);
      const x = take(z, n, Math.log(p.typical), p.skew).map(Math.exp);
      const meds = Array.from({ length: B }, (_, b) => median(Array.from({ length: n }, (__, i) => x[Math.floor(u[b * DRAW + i] * n)]))).sort((a, c) => a - c);
      const alpha = 1 - p.level, lo = quantile(meds, alpha / 2), hi = quantile(meds, 1 - alpha / 2), est = median(x);
      const mean = meds.reduce((s, v) => s + v, 0) / B, se = Math.sqrt(meds.reduce((s, v) => s + (v - mean) ** 2, 0) / (B - 1));
      const bins = 12, a = meds[0], w = (meds[B - 1] - a) / bins || 1, count = new Array(bins).fill(0);
      meds.forEach((v) => { count[Math.min(bins - 1, Math.floor((v - a) / w))] += 1; });
      return {
        values: { estimate: est, lo, hi, width: hi - lo, se, rel: (hi - lo) / est },
        chart: barsChart(count.map((c, i): [string, number] => [(a + i * w).toFixed(1), c])),
      };
    },
  },
};
export default detail;
