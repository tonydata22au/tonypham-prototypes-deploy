import { noisyCount, twoPropZ } from '../../../lib/stats/rb2';
import type { MethodDetail } from '../../types';
import { barsChart, pRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'two-proportion-z-test',
  analogy: 'Two shop doors each let in 5,000 visitors. At door A, 250 buy. At door B, 290 buy. Is door B really better, or did a few more buyers happen to walk through it? The test compares the gap in buying rates with the gap that pure luck would usually produce.',
  formula: {
    latex: '\\sym{z}{z} = \\dfrac{\\sym{pB}{\\hat p_B} - \\sym{pA}{\\hat p_A}}{\\sqrt{\\fixed{pq}{\\hat p\\,(1 - \\hat p)}\\left(\\dfrac{1}{\\sym{nA}{n_A}} + \\dfrac{1}{\\sym{nB}{n_B}}\\right)}}',
    symbols: {
      z: 'How many standard errors apart the two rates are. Larger in size means a gap that luck explains less well',
      pB: 'The share of group B who said yes, such as converted',
      pA: 'The share of group A who said yes',
      nA: 'The number of people in group A',
      nB: 'The number of people in group B',
    },
    substituted: (o) => `\\hat p_A = ${tex(o.values.p1 * 100, 2)}\\%,\\ \\hat p_B = ${tex(o.values.p2 * 100, 2)}\\%,\\ z = ${tex(o.values.z)}`,
  },
  howToUse: {
    inputs: [
      'One yes/no column, such as converted or not',
      'One column that says which group each person was in',
      'At least 100 people in each group',
    ],
    steps: [
      'Count the people and the yeses in each group, and work out each group\'s yes-rate.',
      'Pool both groups into one yes-rate. This is the rate you would expect in both groups if nothing changed.',
      'Divide the gap between the two rates by the amount of luck-driven wobble the pooled rate predicts.',
      'Read the p-value. Report the gap with its range too, so readers see how big it might be.',
    ],
  },
  keyMetrics: [
    { name: 'p-value', range: '0 to 1', meaning: 'How surprising a gap this big would be if both groups really had the same rate. Small means surprising.' },
    { name: 'Gap in rates', range: 'about -100 to +100 points; can be negative', meaning: 'Group B\'s rate minus group A\'s rate, in percentage points. Negative means B did worse.' },
    { name: 'z score', range: 'any number; can be negative', meaning: 'The gap measured in units of expected luck. Far from 0, in either direction, means less likely to be luck.' },
    { name: 'Range for the gap', range: 'two numbers, in percentage points', meaning: 'A range that likely holds the true gap. If it spans 0, the data cannot rule out no gap.' },
  ],
  benefits: [
    'Answers the most common A/B question: did the conversion rate really move?',
    'Needs only counts, so it runs from a summary table without the raw rows.',
    'Gives a gap and a range, not just a yes or no.',
    'Is fast and easy to check by hand, in a spreadsheet or in code.',
  ],
  interpretingResults: {
    rules: pRules(
      'the rates differ by more than luck would usually produce, so the change likely moved conversion',
      'the gap is within what luck can produce at this sample size, so you cannot say B differs from A',
    ),
    answerTheQuestion: 'Yes, B differs from A when the p-value is small. The 0.05 cut-off is a convention, not a law, and the range for the gap says how big the difference might be.',
    nextAction: 'If the gap is clear, check that it is big enough to matter for the business. If not, check the sample size before you call it a tie: a small test cannot see a small gap.',
  },
  watchOutFor: [
    'A small p-value says nothing about whether the gap is worth acting on. Look at the size of the gap too. The p-value uses one pooled rate but the range uses each group\'s own rate, so on a borderline result the range can include zero while p is under 0.05.',
    'Checking results every day and stopping when the p-value dips below 0.05 raises the false-alarm rate far above 5%.',
    'With very rare yes-rates, 100 people per group is too few. You want plenty of yeses and plenty of noes in both groups.',
    'Run a split check first. If the groups are not the size you planned, the comparison may be broken.',
  ],
  fitsWhen: [
    'You are comparing a yes/no result, such as converted or clicked, between two groups.',
    'Each group has at least 100 people and many yeses and noes.',
    'You want a p-value and a range for the gap in rates.',
  ],
  assumptions: [
    { text: 'Each group has at least 100 people, with plenty of yeses and plenty of noes. A rare yes needs far more people.', check: 'min-rows-per-group' },
    { text: 'Each person is in one group only and counts once.' },
    { text: 'People were put into the groups at random, or the groups were alike apart from the change.' },
    { text: 'You fixed the sample size and the day you would look before the test began.' },
  ],
  alternatives: [
    { id: 'chi-square', pickWhen: 'When you compare more than two groups, or a yes/no result across several categories.' },
    { id: 'fisher-exact', pickWhen: 'When counts are very small, for example fewer than about five yeses in a group.' },
  ],
  cues: { tool: 'In a spreadsheet: pool the rate with =(C2+C3)/(B2+B3), then z = (C3/B3 - C2/B2) / SQRT(pool*(1-pool)*(1/B2+1/B3)).' },
  fixedConstants: [
    {
      key: 'pq',
      value: 'p(1 − p)',
      kind: 'math',
      promise: 'Tell the test how much a yes/no answer varies, so it knows how much luck to expect.',
      whatItIs: 'A yes/no answer wobbles most when about half say yes, and hardly at all when nearly everyone says the same thing. The expression p(1 − p) captures that exactly. Here p is the pooled yes-rate, because the test assumes both groups share one true rate.',
      appliesWhen: ['Is your outcome a yes or no for each person?', 'Do you want a p-value for the gap between two rates?', 'Are you testing the idea that both groups share one true rate?'],
      example: 'If 5% of visitors buy in both groups, p(1 − p) = 0.05 × 0.95 = 0.0475. If 50% buy, it is 0.25. The same sample then carries much more luck.',
      takeaway: 'This is arithmetic, not a choice. Rates near half carry the most luck, so judging a given gap there needs the most people.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Sample_size_determination',
    },
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.stats.proportion import proportions_ztest, confint_proportions_2indep

rng = np.random.default_rng(42)
n = 5000
a = rng.binomial(n, 0.050)    # people who converted in A
b = rng.binomial(n, 0.060)    # people who converted in B
z, p = proportions_ztest([b, a], [n, n])    # pooled rate, so z is B minus A
lo, hi = confint_proportions_2indep(b, n, a, n, method="wald")   # each group\'s own rate
print(f"A {a / n:.2%}, B {b / n:.2%}, z = {z:.2f}, p = {p:.4f}")
print(f"gap in rates: {b / n - a / n:+.2%}, range {lo:+.2%} to {hi:+.2%}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Did the new checkout button lift the share of visitors who finish a purchase?',
      whatTheyDid: 'An analyst counts the visitors and the completed purchases in each version, runs the test, and reports the lift with its range. She then checks the lift against the smallest gain the business cares about.',
    },
    {
      kind: 'typical',
      question: 'Did the new subject line get more people to open the email?',
      whatTheyDid: 'A marketer sends version A to half the list and version B to the other half, at random. He compares the open rates with the test and ships the better subject line only if the range for the gap stays above zero.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.proportion.proportions_ztest' },
  ],
  sandbox: {
    kind: 'two-proportion-z-test',
    mode: 'real',
    headline: 'p',
    prep: [
      'Put the yes/no result in one column and the group name in another.',
      'Make sure each person appears once, and delete rows with no group or no result.',
      'Count the people and the yeses in each group.',
    ],
    params: [
      { key: 'rateA', label: 'Conversion rate in group A (%)', min: 2, max: 50, step: 0.5, default: 5, meaning: 'The true share of people in A who say yes.', fromData: 'The number of converted rows in group A divided by the number of rows in group A.' },
      { key: 'gap', label: 'True lift of B over A (points)', min: -2, max: 5, step: 0.1, default: 1, meaning: 'How many percentage points higher (or lower, if negative) the true rate is in B.', fromData: 'B\'s converted share minus A\'s converted share, from your group counts.' },
      { key: 'n', label: 'People in each group', min: 100, max: 50000, step: 100, default: 5000, meaning: 'How many people each group has.', fromData: 'The number of rows for each group label.' },
      { key: 'level', label: 'Confidence level for the range (%)', min: 80, max: 99, step: 1, default: 95, meaning: 'How sure you want to be that the range holds the true gap. It is your choice.', fromData: 'Count the rows in each group: with few rows the range stays wide at any level you pick.' },
    ],
    labels: { p: 'p-value', diff: 'Gap in rates (points)', z: 'z score', lo: 'Range for the gap: low end (points)', hi: 'Range for the gap: high end (points)', p1: 'Rate in A', p2: 'Rate in B' },
    compute: (p, rng) => {
      const z1 = rng.normal(), z2 = rng.normal(), n = Math.round(p.n);
      const rateA = p.rateA / 100, rateB = Math.min(0.999, Math.max(0.001, rateA + p.gap / 100));
      const x1 = noisyCount(n, rateA, z1), x2 = noisyCount(n, rateB, z2);
      const r = twoPropZ(x1, n, x2, n, p.level / 100);
      return {
        values: { p: r.p, diff: r.diff * 100, z: r.z, lo: r.lo * 100, hi: r.hi * 100, p1: r.p1, p2: r.p2 },
        chart: barsChart([['Group A (%)', r.p1 * 100], ['Group B (%)', r.p2 * 100]]),
      };
    },
  },
};
export default detail;
