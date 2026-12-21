import { alwaysValid } from '../../../lib/stats/multiple';
import { normalCdf } from '../../../lib/distributions';
import type { MethodDetail } from '../../types';
import { normPool, pRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'always-valid-p-values',
  analogy: 'An ordinary p-value is like a photo finish that is only fair if everyone looks at the camera once, at the end. If you check the result every morning and stop when it looks good, you will often see a "win" that is only luck. An always-valid p-value is a running score that was built for peeking. It only ever goes down as evidence builds, and it stays honest whenever you choose to look, or to stop.',
  formula: {
    latex: '\\begin{aligned} \\sym{lam}{\\Lambda_n} &= \\sqrt{\\dfrac{\\sigma^2}{\\sigma^2 + n\\,\\sym{tau}{\\tau^2}}}\\ \\exp\\left(\\dfrac{n^2\\tau^2\\,\\bar x_n^{2}}{2\\sigma^2(\\sigma^2 + n\\tau^2)}\\right) \\\\ \\sym{p}{p_n} &= \\min\\left(1,\\ \\dfrac{1}{\\max_{m \\le n} \\Lambda_m}\\right) \\end{aligned}',
    symbols: {
      lam: 'The evidence ratio after n people, averaged over many possible effect sizes. Large means strong evidence',
      tau: 'How spread out you expect the true effect to be. A wider guess suits larger possible effects',
      p: 'The always-valid p-value. It never goes back up, and is safe to read at any time',
    },
    substituted: (o) => `p = ${tex(o.values.p, 4)},\\ \\ \\text{ordinary } p \\text{ at the end} = ${tex(o.values.plainP, 4)}`,
  },
  howToUse: {
    inputs: ['A stream of results, with the difference between the groups for each new person or day', 'The known (or well-estimated) variance of one difference', 'A guess for how large effects might plausibly be (the mixing spread)'],
    steps: [
      'Pick the mixing spread once, before the test starts.',
      'After each new observation, update the evidence ratio from the running average and the count so far.',
      'The p-value is one over the largest evidence ratio seen so far (at most 1). Stop whenever it falls below 0.05, or when you run out of time.',
    ],
  },
  keyMetrics: [
    { name: 'Always-valid p-value', range: '0 to 1', meaning: 'Below 0.05 at any moment means a real effect, with false alarms kept to about 5% however often you looked.' },
    { name: 'Ordinary p-value', range: '0 to 1', meaning: 'Shown for comparison. It is only valid if you look once, at the planned end.' },
    { name: 'Stopping point', range: 'a person count', meaning: 'The first moment the always-valid p-value fell below 0.05. It is usually later than the ordinary one.' },
  ],
  benefits: [
    'Lets you check the result every day and stop when it is clear, without inflating false alarms.',
    'No fixed sample size or schedule of looks is needed in advance.',
    'Fits how teams actually work: people look at dashboards all the time.',
  ],
  interpretingResults: {
    rules: pRules(
      'evidence of a real effect, and it holds up whenever you looked',
      'no clear effect yet: the evidence has not built up enough to stop, however often you looked',
    ),
    answerTheQuestion: 'Yes, there is a real effect when the always-valid p-value is below 0.05, whenever you looked.',
    nextAction: 'Stop and ship when it falls below your level. If it stays high up to your time limit, report no clear effect and the size of effect you could rule out.',
  },
  watchOutFor: [
    'It pays for the freedom to peek: it needs somewhat more data than a single planned test to reach the same answer.',
    'The mixing spread matters. A guess far from the true effect size makes the test slow.',
    'The basic form assumes a known variance and independent, equal-sized steps. Heavy skew or small samples need more care.',
    'Do not mix it with ordinary p-values in the same decision: only the always-valid one is protected against peeking.',
  ],
  fitsWhen: [
    "You want to check results every day and stop when it is clear.",
    "You cannot fix a sample size or a schedule of looks in advance.",
    "Your team watches a live dashboard.",
  ],
  assumptions: [
    { text: "The spread of one difference is known or well estimated." },
    { text: "You make a sensible guess of how large effects might be. A guess far from the truth makes the test slow." },
    { text: "Each new step is independent and about the same size. Heavy skew or small samples need more care." },
  ],
  alternatives: [
    { id: "group-sequential-design", pickWhen: "When you can plan a few looks in advance and want a faster stop." },
    { id: "sprt", pickWhen: "When you test one old rate against one new rate on a yes-or-no stream." },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
sigma2, tau2, n = 1.0, 0.25, 500
x = rng.normal(0.15, np.sqrt(sigma2), n)          # difference per day; the true lift is 0.15

k = np.arange(1, n + 1)
xbar = np.cumsum(x) / k
log_lam = 0.5 * np.log(sigma2 / (sigma2 + k * tau2)) + k**2 * tau2 * xbar**2 / (2 * sigma2 * (sigma2 + k * tau2))
p_av = np.minimum(1.0, np.exp(-np.maximum.accumulate(log_lam)))   # always-valid p-value, never goes up
p_plain = 2 * stats.norm.sf(np.abs(xbar) * np.sqrt(k) / np.sqrt(sigma2))
print(f"always-valid p after {n} days = {p_av[-1]:.4f}")
print(f"ordinary p after {n} days = {p_plain[-1]:.4f}; lowest ordinary p at any day = {p_plain.min():.4f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Optimizely', year: 2015,
      question: 'How can customers check A/B test results at any time without inflating the false positive rate?',
      whatTheyDid: 'Optimizely, working with Stanford statisticians, replaced classical fixed-sample statistics with a framework that combines sequential testing and false discovery rate control. The research behind it defines always valid p-values.',
      sourceTitle: 'The story behind our Stats Engine (Optimizely)',
      sourceUrl: 'https://optimizely.com/insights/blog/statistics-for-the-internet-age-the-story-behind-optimizelys-new-stats-engine',
    },
    {
      kind: 'typical',
      question: 'A product team looks at its A/B test dashboard every morning and wants to ship as soon as the result is clear, without fooling itself.',
      whatTheyDid: 'They used an always-valid p-value instead of a normal one. Each morning they read the current value, and shipped on the first day it fell below 0.05.',
    },
  ],
  repos: [
    { fullName: 'ovidijusku/msprt', role: 'implements', module: 'msprt.msprt' },
  ],
  keyPaper: {
    title: 'Always Valid Inference: Bringing Sequential Analysis to A/B Testing',
    authors: 'Ramesh Johari, Leo Pekelis, David J. Walsh',
    year: 2015,
    url: 'https://arxiv.org/abs/1512.04922',
  },
  sandbox: {
    prep: ["Keep each new person's or day's result in the order it arrived.", "Estimate the spread of one result from past data.", "Write down your guess of how large effects might be before you start."],
    kind: 'always-valid-p-values', mode: 'real', headline: 'p',
    params: [
      { key: 'shift', label: 'True difference between versions', min: 0, max: 1.5, step: 0.1, default: 0.4, meaning: "How much better the new version truly is.", fromData: "Average of the new version minus the old version so far." },
      { key: 'sd', label: 'Noise in each observation', min: 0.5, max: 3, step: 0.5, default: 1, meaning: "How much a single result varies from person to person.", fromData: "The standard deviation of one result in your past data." },
      { key: 'mix', label: 'Guess for how big the effect is', min: 0.1, max: 2, step: 0.1, default: 0.5, meaning: "Your guess for how big effects might plausibly be.", fromData: 'Use the column that holds the result: pick the lift you hope to find, from past tests.' },
      { key: 'n', label: 'Observations so far', min: 50, max: 500, step: 50, default: 300, meaning: "How many results you have seen so far.", fromData: "Count the rows received to date." },
    ],
    labels: { p: 'Always-valid p-value', plainP: 'Ordinary p-value at the end', plainMin: 'Lowest ordinary p at any peek', stopAt: 'First stop below 0.05 (0 = never)' },
    compute: (p, rng) => {
      const z = normPool(rng, 500), n = Math.round(p.n), xs = z.slice(0, n).map((v) => p.shift + p.sd * v);
      const r = alwaysValid(xs, p.sd ** 2, p.mix ** 2);
      let acc = 0;
      const plain = xs.map((x, i) => { acc += x; return Math.min(1, 2 * normalCdf(-Math.abs(acc / (i + 1)) * Math.sqrt(i + 1) / p.sd)); });
      const step = Math.max(1, Math.floor(n / 60)), at = (v: number[]) => v.map((y, i): [number, number] => [i + 1, y]).filter((_, i) => i % step === 0 || i === n - 1);
      const stopAt = r.p.findIndex((v) => v < 0.05) + 1;
      return {
        values: { p: r.p[n - 1], plainP: plain[n - 1], plainMin: Math.min(...plain), stopAt },
        chart: { type: 'line', marker: stopAt || undefined, series: [{ label: 'Always-valid p', points: at(r.p) }, { label: 'Ordinary p', points: at(plain) }] },
      };
    },
  },
};
export default detail;
