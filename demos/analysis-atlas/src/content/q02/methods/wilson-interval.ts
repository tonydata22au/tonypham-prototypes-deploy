import { normalQuantile } from '../../../lib/stats/multiple';
import { wilson } from '../../../lib/stats/rb2';
import type { MethodDetail } from '../../types';
import { tableChart, tex, unifs, yesCount } from '../sim';

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

const detail: MethodDetail = {
  id: 'wilson-interval',
  analogy: 'You taste one spoonful of soup and say it is "about right". The Wilson interval is the honest way to say how far off that taste could be: "between a little under and a little over what I tasted". The smaller the spoon, the wider the range. It also never says the soup is more than 100% salty or less than 0%, which the simple formula can do.',
  formula: {
    latex: '\\sym{range}{\\text{range}} = \\dfrac{\\sym{p}{\\hat{p}} + \\dfrac{\\sym{z}{z}^2}{2\\sym{n}{n}} \\pm z\\sqrt{\\dfrac{\\hat{p}\\,(1 - \\hat{p})}{n} + \\dfrac{z^2}{4n^2}}}{1 + \\dfrac{z^2}{n}}, \\qquad z = \\fixed{z196}{1.96}',
    symbols: {
      range: 'The low and high end of the Wilson range for the true yes-rate. The plus gives the high end and the minus gives the low end',
      p: 'The share of yes answers you saw in your sample, as a number from 0 to 1',
      z: 'The cut-off that sets how sure you want to be. 1.96 gives a 95% range',
      n: 'How many people answered',
    },
    substituted: (o) => `\\text{range} = [${tex(o.values.lo * 100, 1)}\\%,\\ ${tex(o.values.hi * 100, 1)}\\%] \\quad (\\hat{p} = ${tex(o.values.p * 100, 1)}\\%,\\ n = ${tex(o.values.n, 0)},\\ z = ${tex(o.values.z, 2)})`,
  },
  howToUse: {
    inputs: ['A yes/no column, one row per person', 'How sure you want to be about the range (95% is the usual choice)'],
    steps: [
      'Count the yes answers and the total number of people who answered. Leave out blanks.',
      'Divide yes by total to get the share you saw, then plug both counts into the formula.',
      'Report the share with the range around it, such as "12% (8% to 18%)".',
      'If the range is too wide to act on, collect more answers: the range narrows as the sample grows.',
    ],
  },
  keyMetrics: [
    { name: 'Share you saw', range: '0% to 100%', meaning: 'The yes-rate in your own sample. It is your best single guess, but it is not the whole story.' },
    { name: 'Wilson range', range: 'always inside 0% to 100%', meaning: 'The span that holds the true yes-rate in about 95 of 100 samples like yours. A narrower span means a firmer answer.' },
    { name: 'Width of the range', range: '0 to 1 (0.1 means 10 points)', meaning: 'How wide the range is. It shrinks as you ask more people, and it is widest when the share is near 50%.' },
  ],
  benefits: [
    'Stays honest with small samples, where the simple "plus or minus" formula is too narrow.',
    'Never goes below 0% or above 100%, even when almost everyone says yes or no.',
    'Needs only two numbers: how many said yes and how many answered.',
    'Stays inside 0% to 100%, which the simple formula can break.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, the range is narrower than 10 percentage points', metric: 'width', op: 'lt', value: 0.1, means: 'the yes-rate is pinned down to about 5 points either side, which is enough to quote and compare' },
      { when: 'as a rough guide, the range is 10 percentage points wide or more', metric: 'width', op: 'gte', value: 0.1, means: 'the range is wide: the true yes-rate could sit well away from what you saw, so ask more people before you decide' },
    ],
    answerTheQuestion: 'The true yes-rate for everyone you could have asked probably lies inside this range. The share you saw is only the middle guess.',
    nextAction: 'Quote the share with its range. To compare two rates, such as a control and a variant, use a two-proportion test instead of checking whether the two ranges overlap.',
  },
  watchOutFor: [
    'A range describes the people you could have asked. If your sample is a biased slice, such as only people who reply to emails, the range does not fix that.',
    'Each person must count once. If one customer can appear in several rows, the range comes out too narrow.',
    'Do not use the plain "p plus or minus 1.96 times the standard error" formula for small samples or rates near 0% and 100%. It can go below 0%.',
    'A rate that looks high or low is not by itself a finding. Compare it with a target or a second group.',
  ],
  fitsWhen: [
    'You have a yes/no answer for each person and want a margin of error on the percentage.',
    'Your sample is small, or your rate is close to 0% or 100%.',
    'You report one rate, such as an opt-in rate or a satisfaction share.',
  ],
  assumptions: [
    { text: 'You have at least 10 answers in the file. The range works for small samples, but with fewer than 10 it is too wide to use.', check: 'min-rows' },
    { text: 'Each person appears once and answers independently of the others.' },
    { text: 'The people you asked are a fair random sample of the people you want to describe.' },
  ],
  alternatives: [
    { id: 'two-proportion-z-test', pickWhen: 'When you compare two rates, such as a control and a variant, and want to know whether they differ.' },
    { id: 'bootstrap-ci', pickWhen: 'When your number is not a simple yes-rate, such as a median or a revenue per user.' },
    { id: 'bayesian-ab-test', pickWhen: 'When you want the chance that one version is better, not a range.' },
  ],
  fixedConstants: [
    {
      key: 'z196',
      value: '1.96',
      kind: 'convention',
      promise: 'Explain where 1.96 comes from and when to change it.',
      whatItIs: 'The bell curve puts 95% of its area within 1.96 steps of its centre. The 95% level is the usual choice, not a law of nature. Using 1.96 means the range holds the true rate in about 95 of 100 similar samples.',
      appliesWhen: ['Do you want a 95% range, the usual level for reports?', 'Is your sample big enough for the bell-curve approximation, as the Wilson formula needs? A handful of people is not.', 'Do you want a two-sided range, with a low end and a high end?'],
      example: 'For 12 yes answers out of 100 people, z = 1.96 gives a range of about 7% to 20%.',
      takeaway: 'Keep 1.96 for a 95% range. For a 90% range use 1.645, and for a 99% range use 2.576. A higher level gives a wider range.',
      sourceUrl: 'https://en.wikipedia.org/wiki/97.5th_percentile_point',
    },
  ],
  cues: { tool: 'Python: statsmodels.stats.proportion.proportion_confint(x, n, method="wilson"). Excel has no built-in Wilson interval; the formula above fits in a few cells.' },
  python: {
    snippet: `import numpy as np
from statsmodels.stats.proportion import proportion_confint

rng = np.random.default_rng(42)
answers = rng.random(40) < 0.10          # 40 people, a true yes-rate of 10%
x, n = int(answers.sum()), len(answers)

lo, hi = proportion_confint(x, n, alpha=0.05, method="wilson")
wlo, whi = proportion_confint(x, n, alpha=0.05, method="normal")   # the simple formula
print(f"yes {x} of {n} = {x / n:.1%}")
print(f"Wilson range: {lo:.1%} to {hi:.1%}")
print(f"Simple range: {wlo:.1%} to {whi:.1%}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A product team asked 40 trial users whether they would pay for a new feature. Four said yes. What share of all trial users would say yes?',
      whatTheyDid: 'They used the Wilson range instead of "10% plus or minus a margin". It gave a range from about 4% to 23%, which told them 40 answers were too few to plan a price.',
    },
    {
      kind: 'typical',
      question: 'A support team checks whether 2 in 150 refunds are wrongly approved. Is the true rate near zero?',
      whatTheyDid: 'Because the rate sits close to 0%, they used the Wilson range. It stayed above 0% and showed that the true rate could be nearly 5%, a figure the simple formula would have hidden.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.proportion.proportion_confint (method="wilson")' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.binomtest(...).proportion_ci (method="wilson")' },
  ],
  sandbox: {
    prep: ['Put one yes/no answer per person in a single column.', 'Count the yes answers and the people who answered, and leave blanks out.', 'Pick the confidence level before you look at the range, usually 95%.'],
    kind: 'wilson-interval', mode: 'real', headline: 'width',
    params: [
      { key: 'n', label: 'People you asked', min: 10, max: 300, step: 5, default: 40, meaning: 'How many people you asked the yes/no question.', fromData: 'The number of rows in your file.' },
      { key: 'rate', label: 'True share who would say yes', min: 0.02, max: 0.98, step: 0.01, default: 0.1, meaning: 'The yes-rate among everyone you could have asked. In the sandbox you set it so you can watch the range react.', fromData: 'The number of yes rows divided by the number of rows in your yes/no column.' },
      { key: 'level', label: 'How sure you want to be', min: 0.8, max: 0.99, step: 0.01, default: 0.95, meaning: 'How often the range should hold the true yes-rate. A higher level gives a wider range.', fromData: 'Count the rows in your yes/no column: with few rows the range stays wide at any level you pick.' },
      { key: 'skipped', label: 'People who skipped the question', min: 0, max: 50, step: 5, default: 0, meaning: 'People in your sample who left the answer blank. They do not count as answers.', fromData: 'The number of blank cells in the yes/no column.' },
    ],
    labels: { width: 'Width of the Wilson range (0.1 = 10 points)', p: 'Share you saw', lo: 'Wilson low end', hi: 'Wilson high end', waldLo: 'Simple-formula low end', waldHi: 'Simple-formula high end', n: 'People who answered', x: 'Yes answers', z: 'Cut-off z' },
    compute: (p, rng) => {
      const n = Math.max(1, Math.round(p.n) - Math.round(p.skipped)), x = yesCount(unifs(rng, 1)[0], n, p.rate);
      const w = wilson(x, n, p.level), z = normalQuantile(1 - (1 - p.level) / 2);
      return {
        values: { width: w.hi - w.lo, p: w.p, lo: w.lo, hi: w.hi, waldLo: w.waldLo, waldHi: w.waldHi, n, x, z },
        chart: tableChart(['Method', 'Low end', 'High end', 'Stays inside 0% to 100%'], [
          ['Wilson', pct(w.lo), pct(w.hi), w.lo >= 0 && w.hi <= 1 ? 'yes' : 'no'],
          ['Simple formula', pct(w.waldLo), pct(w.waldHi), w.waldLo >= 0 && w.waldHi <= 1 ? 'yes' : 'no'],
        ]),
      };
    },
  },
};
export default detail;
