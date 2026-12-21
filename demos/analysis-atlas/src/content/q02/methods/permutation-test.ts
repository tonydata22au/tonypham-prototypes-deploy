import type { MethodDetail } from '../../types';
import { barsChart, pRules, pools, take, tex, unifPool } from '../sim';

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const SLOT = 200; // two groups of 100 at most: each shuffle reads this many fixed uniforms

const detail: MethodDetail = {
  id: 'permutation-test',
  analogy: 'Two classes sat the same exam, and class A scored 4 points higher. Was that teaching, or luck of the draw? Write every score on a card, pool all the cards, and deal them into two piles at random. Note the gap between the piles. Do this a thousand times. If random deals rarely give a gap as big as 4, the real gap is not luck.',
  formula: {
    latex: '\\sym{p}{p} = \\dfrac{\\sym{k}{k} + 1}{\\sym{R}{R} + 1},\\qquad k = \\#\\{\\,|\\text{gap}^{*}| \\ge |\\sym{gap}{\\text{gap}}|\\,\\}',
    symbols: {
      p: 'The share of random shuffles that give a gap at least as large as yours, in either direction (the +1 counts your real result as one possible shuffle)',
      k: 'How many shuffles gave a gap at least as large as the one you saw, in size',
      R: 'The number of random shuffles you run',
      gap: 'The gap between the two group averages in your real data',
    },
    substituted: (o, p) => `\\text{gap} = ${tex(o.values.diff)},\\ k = ${tex(o.values.k, 0)},\\ R = ${tex(p.shuffles, 0)},\\ p = ${tex(o.values.p, 3)}`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'One column with the group label for each row, such as A or B', 'The gap you care about, such as the difference in averages, chosen before you look'],
    steps: [
      'Compute the gap between the two groups in your real data.',
      'Shuffle the group labels at random, keeping the numbers fixed, and compute the gap again. Repeat several hundred to a thousand times.',
      'Count how many shuffled gaps are as large as the real gap in size, in either direction.',
      'Add one to that count and to the number of shuffles, then divide. That is the p-value.',
    ],
  },
  keyMetrics: [
    { name: 'Permutation p-value', range: '0 to 1', meaning: 'The share of random shuffles that match or beat your gap. Below 0.05 is a common rule of thumb for "unlikely to be luck".' },
    { name: 'Observed gap', range: 'can be negative', meaning: 'Group A average minus group B average. Negative means group A is lower. The size matters, not the sign.' },
    { name: 'Shuffles at least as large', range: '0 to the number of shuffles', meaning: 'The count k in the formula. It is the raw evidence behind the p-value.' },
  ],
  benefits: [
    'Needs no bell-shape assumption, so it suits small, lopsided or odd-looking data.',
    'The p-value has a plain meaning you can explain: how often does shuffling alone give a gap this big?',
    'Works for any gap measure: averages, medians, or a ratio.',
    'With enough shuffles the result is stable and easy to reproduce with a fixed seed.',
  ],
  interpretingResults: {
    rules: pRules(
      'the gap is bigger than random shuffling usually produces, so luck alone is an unlikely explanation',
      'random shuffling often produces a gap this big, so the data cannot rule out luck',
    ),
    answerTheQuestion: 'A small p-value says the two groups differ by more than random labelling would give. It does not say the gap is large or important, only that it is unlikely to be luck.',
    nextAction: 'Report the gap and its size next to the p-value. If the p-value is near the cut-off, run more shuffles or collect more rows before you decide.',
  },
  watchOutFor: [
    'It tests whether the groups differ, not why. If people chose their own group, a small p-value does not show the group caused the gap.',
    'It assumes rows could be swapped between groups if there were no real difference. Matched or repeated rows break this.',
    'Too few shuffles make the p-value jumpy. Several hundred to a thousand is a common starting point.',
    'A very small p-value with a tiny gap can still be unimportant. Always look at the size of the gap.',
  ],
  fitsWhen: [
    'You have two groups and a small or lopsided sample, so a bell-shape test is hard to defend.',
    'You want a p-value that you can explain by shuffling cards.',
    'Your gap measure is unusual (a median, a ratio), and no ready-made test exists for it.',
  ],
  assumptions: [
    { text: 'Each group has enough rows to shuffle meaningfully. As a rule of thumb, at least 10 rows per group.', check: 'min-rows-per-group' },
    { text: 'If there is no real difference, any row could equally well sit in either group (labels can be swapped).' },
    { text: 'Rows are independent: no person or order appears in both groups or more than once.' },
  ],
  fixedConstants: [],
  alternatives: [
    { id: 'mann-whitney-u-test', pickWhen: 'When you want a ready-made rank test and your question is whether one group tends to be higher.' },
    { id: 'welchs-t-test', pickWhen: 'When the groups are roughly bell-shaped and vary by different amounts.' },
  ],
  python: {
    snippet: `import numpy as np
from scipy.stats import permutation_test

rng = np.random.default_rng(42)
old = rng.normal(100, 15, 25)
new = rng.normal(108, 15, 25)

def gap(x, y, axis=0):
    return x.mean(axis=axis) - y.mean(axis=axis)

# n_resamples shuffles; the p-value is (k + 1) / (R + 1), as in the formula
res = permutation_test((new, old), gap, vectorized=True, permutation_type="independent",
                       n_resamples=9999, alternative="two-sided", random_state=rng)
print(f"gap {gap(new, old):.2f}, permutation p = {res.pvalue:.4f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Did the new checkout page raise basket size, when only 18 customers per group saw it?',
      whatTheyDid: 'An analyst pools all 36 basket values, shuffles the page labels 5,000 times, and reports how often a shuffled gap matches or beats the real one.',
    },
    {
      kind: 'typical',
      question: 'Do two sales regions differ in median deal size, when no ready-made test uses the median?',
      whatTheyDid: 'A team shuffles the region labels, recomputes the gap in medians each time, and counts how often luck alone matches the real gap.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.permutation_test' },
  ],
  sandbox: {
    prep: ['Put the numbers in one column and the group label in another.', 'Delete blank cells and rows missing a group label.', 'Decide the gap measure (difference in averages, in medians) before you look at results.'],
    kind: 'permutation-test', mode: 'illustrative', headline: 'p',
    params: [
      { key: 'diff', label: 'True gap between the groups', min: -10, max: 10, step: 0.5, default: 4, meaning: "How far apart the two groups' true averages are.", fromData: "Group A's average minus group B's average in your own file." },
      { key: 'sd', label: 'Spread within each group', min: 2, max: 20, step: 0.5, default: 10, meaning: 'How much values vary inside each group.', fromData: 'The standard deviation of the numbers column within one group.' },
      { key: 'n', label: 'Rows per group', min: 5, max: 100, step: 1, default: 20, meaning: 'How many people or items each group has.', fromData: 'The number of rows for each group label.' },
      { key: 'shuffles', label: 'Number of random shuffles', min: 200, max: 1000, step: 100, default: 1000, meaning: 'How many times the group labels are dealt out again. More shuffles give a steadier p-value.', fromData: 'Count the rows for each group label: more rows allow more possible shuffles, so more repeats are worth running.' },
    ],
    labels: { p: 'Permutation p-value', diff: 'Observed gap', k: 'Shuffles as large as the real gap' },
    compute: (p, rng) => {
      // Fixed draws up front: the two groups and every shuffle's random keys never change when a slider moves.
      const z = pools(rng, 2), u = unifPool(rng, 1000 * SLOT);
      const n = Math.round(p.n), R = Math.round(p.shuffles);
      const a = take(z[0], n, 100 + p.diff, p.sd), b = take(z[1], n, 100, p.sd), all = [...a, ...b], obs = mean(a) - mean(b);
      const gaps = Array.from({ length: R }, (_, r) => {
        const order = all.map((_v, i) => i).sort((i, j) => u[r * SLOT + i] - u[r * SLOT + j]);
        const first = order.slice(0, n).map((i) => all[i]), rest = order.slice(n).map((i) => all[i]);
        return mean(first) - mean(rest);
      });
      const k = gaps.filter((g) => Math.abs(g) >= Math.abs(obs) - 1e-12).length;
      const lo = Math.min(...gaps, obs), w = (Math.max(...gaps, obs) - lo) / 12 || 1, count = new Array(12).fill(0);
      gaps.forEach((g) => { count[Math.min(11, Math.floor((g - lo) / w))] += 1; });
      return {
        values: { p: (k + 1) / (R + 1), diff: obs, k },
        chart: barsChart(count.map((c, i): [string, number] => [(lo + i * w).toFixed(1), c])),
      };
    },
  },
};
export default detail;
