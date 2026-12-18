import { sampleSizeProps } from '../../../lib/stats/rb2';
import type { MethodDetail } from '../../types';
import { tex } from '../sim';

const detail: MethodDetail = {
  id: 'sample-size-calculation',
  analogy: 'To spot a small coin bias you must flip it many times. Ten flips cannot tell a fair coin from one that lands heads 51% of the time. A sample-size calculation says how many flips you need before the small bias would show up reliably.',
  formula: {
    latex: '\\sym{n}{n} = \\dfrac{(\\sym{za}{z_{\\alpha/2}} + \\sym{zb}{z_{\\beta}})^2\\,(\\sym{va}{V_A} + V_B)}{\\sym{d}{\\Delta}^2},\\quad V = \\fixed{pq}{p\\,(1 - p)}\\qquad \\text{for an average: } n \\approx \\dfrac{\\fixed{lehr}{16}\\,\\sym{s}{\\sigma}^2}{\\Delta^2}',
    symbols: {
      n: 'The number of people needed in each group',
      za: 'A number set by the false-alarm chance you accept (5% is a common choice)',
      zb: 'A number set by the chance you want of finding a real gap, called power (80% is a common choice)',
      va: 'How much a yes/no answer varies in group A. Group B has its own, V_B',
      d: 'The smallest gap between the groups that you care to find',
      s: 'How much the numbers vary from person to person, such as spend per visitor',
    },
    substituted: (o) => `n = ${tex(o.values.n, 0)}\\ \\text{per group},\\ 16\\text{-rule} = ${tex(o.values.rule16, 0)}`,
  },
  howToUse: {
    inputs: [
      'Today\'s conversion rate, or the spread of the number you measure',
      'The smallest gain that would change your decision',
      'The false-alarm chance and the power you choose, set before the test',
      'Visitors per day, if you want the test length',
    ],
    steps: [
      'Pick the smallest gain worth finding. This is a business choice, not something the data tells you.',
      'Choose the false-alarm chance and the power, and write them down.',
      'Put today\'s rate and the target rate into the formula to get the people needed per group.',
      'Divide the total people by your daily traffic to get the number of days.',
    ],
  },
  keyMetrics: [
    { name: 'People per group', range: '1 or more, no upper limit', meaning: 'How many people each version needs for the test to find a gap of the size you chose.' },
    { name: 'Test length in days', range: '1 or more', meaning: 'Both groups\' people divided by daily visitors. A long test may not be practical.' },
    { name: 'Quick-rule answer', range: 'about the same as the full answer', meaning: 'The shortcut with 16 in it. It matches the full formula only at 80% power and a 5% false-alarm chance.' },
  ],
  benefits: [
    'Tells you before you start whether the test can answer your question at all.',
    'Stops you from calling a small test a tie when it could never have seen the gap.',
    'Turns a vague "run it for a while" into a number of people and days.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the test needs 28 days or fewer at your traffic (a rough guide for "short enough to run")', metric: 'days', op: 'lte', value: 28, means: 'the plan looks workable: you can reach the sample size in a reasonable time' },
      { when: 'the test needs more than 28 days at your traffic', metric: 'days', op: 'gt', value: 28, means: 'the test is long: raise the smallest gain you want to find, add traffic, or test a bolder change' },
    ],
    answerTheQuestion: 'The answer is the number of people per group. Smaller gains, rarer outcomes and higher power all push it up fast: halving the gain roughly quadruples the people needed.',
    nextAction: 'Write the sample size, the smallest gain, the false-alarm chance and the power into the test plan, then run to that size. Do not stop early because the result looks good.',
  },
  watchOutFor: [
    'The result depends on the smallest gain you choose. Pick it from what would change the decision, not from what is easy to reach.',
    'A wrong guess for today\'s rate or spread gives a wrong sample size. Check it on recent data.',
    'The 16 shortcut only holds for 80% power and a 5% two-sided false-alarm chance.',
    'Peeking at the result and stopping early breaks the false-alarm promise the calculation relies on.',
  ],
  fitsWhen: [
    'You are planning a test and want to know how many people it needs.',
    'You want to know the smallest gain your traffic could find in a set time.',
    'You have a rough idea of today\'s rate, or of the spread of your number.',
  ],
  assumptions: [
    { text: 'Today\'s rate or spread, as you enter it, is close to the real one.' },
    { text: 'You chose the smallest gain, the false-alarm chance and the power before looking at any results.' },
    { text: 'Both groups are the same size, and people are placed in them at random.' },
    { text: 'You run the test to the planned size before reading the result.' },
  ],
  alternatives: [
    { id: 'group-sequential-design', pickWhen: 'When you want to check results along the way and be allowed to stop early.' },
    { id: 'sprt', pickWhen: 'When people arrive one at a time and you want to stop as soon as the evidence is clear.' },
  ],
  cues: { tool: 'In a spreadsheet: =2*(NORM.S.INV(0.975)+NORM.S.INV(0.8))^2*sd^2/delta^2 for an average, with your own sd and delta.' },
  fixedConstants: [
    {
      key: 'pq',
      value: 'p(1 − p)',
      kind: 'math',
      promise: 'Tell the formula how much a yes/no answer varies in each group.',
      whatItIs: 'A yes/no answer wobbles most when about half say yes, and hardly at all when nearly everyone says the same thing. The expression p(1 − p) captures that exactly. You work it out once for each group, then add the two.',
      appliesWhen: ['Is your outcome a yes or no for each person, such as converted or not?', 'Do you know today\'s rate roughly?', 'Do you want a sample size for a gap between two rates?'],
      example: 'Today\'s rate is 5% and your target is 6%. The terms are 0.05 × 0.95 = 0.0475 and 0.06 × 0.94 = 0.0564. Their sum, 0.1039, goes into the formula.',
      takeaway: 'This is arithmetic, not a choice. Rates near half carry the most variation, so the same gap there needs the most people.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Sample_size_determination',
    },
    {
      key: 'lehr',
      value: '16',
      kind: 'convention',
      promise: 'Give a quick sample-size estimate for an average, without a calculator.',
      whatItIs: 'The full formula for an average has 2 × (z_alpha/2 + z_beta)² in front. With 80% power and a 5% two-sided false-alarm chance, that comes to about 15.7, which rounds to 16. Change either choice and 16 no longer holds.',
      appliesWhen: ['Is your outcome an average, such as spend per visitor?', 'Are you happy with 80% power and a 5% two-sided false-alarm chance?', 'Do you want a rough answer before the full calculation?'],
      example: 'Spend per visitor varies with a standard deviation of 20 dollars, and you want to find a 2 dollar lift. n is about 16 × 400 ÷ 4 = 1,600 people per group.',
      takeaway: 'Use 16 for a rough first look only. For other power or false-alarm choices, or for rates, use the full formula.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Power_(statistics)',
    },
  ],
  python: {
    snippet: `import numpy as np
from scipy.stats import norm

p1, p2, alpha, power = 0.05, 0.06, 0.05, 0.80
z = norm.ppf(1 - alpha / 2) + norm.ppf(power)
n = int(np.ceil(z**2 * (p1 * (1 - p1) + p2 * (1 - p2)) / (p1 - p2) ** 2))
print(f"people per group: {n}")

# Check by simulation: run the test 5,000 times and count how often it finds the gap.
rng = np.random.default_rng(42)
a = rng.binomial(n, p1, 5000)
b = rng.binomial(n, p2, 5000)
pool = (a + b) / (2 * n)
zs = (b / n - a / n) / np.sqrt(pool * (1 - pool) * 2 / n)
print(f"share of runs that found the gap: {np.mean(np.abs(zs) > norm.ppf(1 - alpha / 2)):.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How long must we run a test on the pricing page to see a one-point lift in sign-ups?',
      whatTheyDid: 'The team takes today\'s sign-up rate from last month, sets one point as the smallest lift that pays for the change, and works out the people per group. Dividing by daily visitors gives the number of weeks to book.',
    },
    {
      kind: 'typical',
      question: 'Is our email list big enough to test a new subject line?',
      whatTheyDid: 'A marketer enters the usual open rate and the smallest lift she would act on. The calculation shows the list is too small for that lift, so she tests a bolder subject line, where a bigger gap needs fewer people.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.proportion.samplesize_proportions_2indep_onetail', note: 'Uses a slightly different spread term, so its answer differs from this page by a few people. The snippet uses this page\'s formula directly.' },
  ],
  sandbox: {
    kind: 'sample-size-calculation',
    mode: 'real',
    headline: 'n',
    prep: [
      'Find today\'s conversion rate: converted rows divided by all rows over a recent period.',
      'Count the visitors per day on the page you will test.',
      'Decide the smallest gain that would change your decision, before you plan the test.',
    ],
    params: [
      { key: 'base', label: 'Conversion rate today (%)', min: 1, max: 40, step: 0.5, default: 5, meaning: 'The share of visitors who convert before any change.', fromData: 'The number of converted rows divided by the number of all rows over a recent period.' },
      { key: 'lift', label: 'Smallest gain worth finding (points)', min: 0.1, max: 5, step: 0.1, default: 1, meaning: 'The smallest rise in the rate that would change your decision.', fromData: 'Today\'s conversion rate from your file, then the smallest extra points that would pay for the change.' },
      { key: 'power', label: 'Chance of finding a real gap (%)', min: 60, max: 95, step: 5, default: 80, meaning: 'How often the test should find the gap if it is real. Your choice.', fromData: 'The number of rows you can afford to collect for each group: more rows give a better chance of finding a real gap.' },
      { key: 'alpha', label: 'False-alarm chance you accept (%)', min: 1, max: 10, step: 1, default: 5, meaning: 'How often the test may flag a gap that is not real. Your choice.', fromData: 'The number of separate tests you plan to run on the same data: more tests may call for a stricter level.' },
      { key: 'traffic', label: 'Visitors per day, both versions together', min: 200, max: 100000, step: 200, default: 4000, meaning: 'How many people reach the test each day.', fromData: 'The number of distinct visitors per day to the page, counted from your visit log.' },
    ],
    labels: { n: 'People needed per group', days: 'Days to run', rule16: 'Quick 16-rule answer (per group)' },
    compute: (p) => {
      const p1 = p.base / 100, p2 = Math.min(0.995, p1 + p.lift / 100);
      const n = (lift: number) => Math.ceil(sampleSizeProps(p1, Math.min(0.995, p1 + lift / 100), p.alpha / 100, p.power / 100));
      const mid = (p1 + p2) / 2;
      const points = [0.5, 0.75, 1, 1.5, 2, 3].map((m) => [m * p.lift, n(m * p.lift)] as [number, number]);
      return {
        values: { n: n(p.lift), days: Math.ceil((2 * n(p.lift)) / p.traffic), rule16: Math.ceil((16 * mid * (1 - mid)) / ((p2 - p1) * (p2 - p1))) },
        chart: { type: 'line', marker: p.lift, series: [{ label: 'People needed per group, by smallest gain (points)', points }] },
      };
    },
  },
};
export default detail;
