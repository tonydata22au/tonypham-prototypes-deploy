import { rdd } from '../../../lib/stats/causal';
import type { MethodDetail } from '../../types';
import { tex, zOf, zRules } from '../sim';

const detail: MethodDetail = {
  id: 'regression-discontinuity',
  analogy: 'A scholarship goes to everyone who scores 70 or more. A student on 69 and a student on 70 are almost the same, yet only one got the money. Comparing people just either side of the line shows what the scholarship did.',
  formula: {
    latex: '\\sym{y}{y_i} = \\sym{a}{\\alpha} + \\sym{b}{\\beta}\\,(x_i - c) + \\sym{tau}{\\tau}\\, D_i + \\sym{g}{\\gamma}\\, D_i\\,(x_i - c) + \\varepsilon_i, \\quad D_i = \\mathbf{1}[x_i \\ge c], \; |x_i - c| \\le h',
    symbols: {
      y: 'The result for person i',
      a: 'The result right at the cutoff, from below',
      b: 'The slope of the result against the score, below the cutoff',
      tau: 'The jump at the cutoff: the effect of the change',
      g: 'How much the slope differs above the cutoff',
    },
    substituted: (o) => `\\tau = ${tex(o.values.jump)}`,
  },
  howToUse: {
    inputs: ['A score or number that decides who gets the change, and the exact cutoff', 'The result for each person, after the change', 'Enough people close to the cutoff, ideally a few hundred'],
    steps: [
      'Plot the result against the score. Look for a visible jump at the cutoff.',
      'Keep only people within a window of the cutoff and fit a line on each side.',
      'Read the jump between the two lines at the cutoff, then repeat with a wider and a narrower window to check it holds.',
    ],
  },
  keyMetrics: [
    { name: 'Jump at the cutoff', range: 'any number, in the units of your result', meaning: 'How much the result steps up or down exactly at the cutoff.' },
    { name: 'Window (bandwidth)', range: 'the score range on each side of the cutoff', meaning: 'A narrow window is fairer but has fewer people. A wide one has more people but bends more.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often chance alone would give a jump this big.' },
  ],
  benefits: [
    'A believable cause-and-effect answer from observational data when a sharp rule decides who gets the change.',
    'The comparison is fair by design: people either side of the line are nearly the same.',
    'Easy to show in one picture.',
  ],
  interpretingResults: {
    rules: zRules('tstat',
      'a clear step up at the cutoff: the change raised the result for people just over the line',
      'a clear step down at the cutoff: the change lowered the result for people just over the line',
      'no clear step at the cutoff: no evidence the change made a difference there'),
    answerTheQuestion: 'Yes for people near the cutoff, when the jump is clearly away from 0 and holds across window sizes. It says little about people far from the line.',
    nextAction: 'Check that people did not manipulate their scores to land above the line, and repeat with other window sizes. Try a robust package such as rdrobust for the final numbers.',
  },
  watchOutFor: [
    'If people can nudge their score to get over the line, those just above are not like those just below.',
    'The answer applies only near the cutoff, not to everyone.',
    'A curve in the data can look like a jump. Compare several windows and shapes.',
    'Too few people near the cutoff gives a wide, unstable answer.',
  ],
  fitsWhen: ["A sharp rule, such as a score above 70, decided who got the change.","You want a fair comparison from data you did not randomise.","You want a result you can show in one picture."],
  assumptions: [
    {text: "People cannot nudge their score to get over the line."},
    {text: "Enough people sit close to the cutoff on both sides."},
    {text: "The result is a number you can average on each side.", check: "interval-scale"},
    {text: "A few extreme scores do not drag the line on either side.", check: "no-extreme-outliers"},
  ],
  alternatives: [
    { id: "instrumental-variables", pickWhen: "When a random nudge moved people toward the change but did not decide it." },
    { id: "propensity-score-matching", pickWhen: "When no sharp rule exists and you can match people on many measured columns." },
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
x = rng.uniform(-1, 1, 300)                      # score minus the cutoff
y = 10 + 2 * x + 4 * (x >= 0) + rng.normal(0, 1, 300)

h = 0.5                                          # window either side of the cutoff
keep = np.abs(x) <= h
above = (x >= 0).astype(float)
X = sm.add_constant(np.column_stack([x[keep], above[keep], above[keep] * x[keep]]))
fit = sm.OLS(y[keep], X).fit()
print(f"jump = {fit.params[2]:.2f}, p = {fit.pvalues[2]:.4g}, people = {keep.sum()}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Cattaneo, Keele, Titiunik and Vazquez-Bare (academic study)', year: 2018,
      question: 'Did a subsidised loan programme in Colombia change who attends post-secondary education, for students whose test scores were not close to the eligibility cutoff?',
      whatTheyDid: 'The authors applied regression discontinuity to a Colombian subsidised loan programme where an exam-score cutoff set eligibility. They used a new method that exploits multiple cutoffs to extend the estimate to students away from the cutoff.',
      sourceTitle: 'Extrapolating Treatment Effects in Multi-Cutoff Regression Discontinuity Designs (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1808.04416',
    },
    {
      kind: 'typical',
      question: 'Did the loyalty perk for customers who spent at least 500 raise their spend the next quarter?',
      whatTheyDid: 'An analyst compares next-quarter spend for customers who spent 480 to 499 with those who spent 500 to 520, fits a line on each side, and reads the step at 500.',
    },
  ],
  repos: [
    { fullName: 'rdpackages/rdrobust', role: 'implements', module: 'rdrobust (Python, R and Stata)' },
    { fullName: 'evan-magnusson/rdd', role: 'implements', module: 'rdd.optimal_bandwidth, rdd.rdd' },
  ],
  sandbox: {
    kind: 'rdd', mode: 'real', headline: 'jump',
    prep: ["Subtract the cutoff from the score so zero is the line.","Keep only people within a window around the cutoff.","Check for a pile-up of scores just above the line."],
    params: [
      { key: 'jump', label: 'True jump at the cutoff', min: -10, max: 10, step: 0.5, default: 5, meaning: "The real jump at the cutoff caused by the change.", fromData: 'Use the result column: fit a line each side of the cutoff value and read the gap there.' },
      { key: 'noise', label: "Scatter around the trend", min: 0, max: 6, step: 0.25, default: 2, meaning: "Scatter of results around the trend line", fromData: "Spread of the result column around a smooth line on each side of the cutoff." },
      { key: 'n', label: 'Number of people', min: 20, max: 400, step: 10, default: 120, meaning: "How many people you have in total.", fromData: "Row count in your file, or in the window around the cutoff." },
      { key: 'bandwidth', label: 'Window around the cutoff', min: 0.1, max: 1, step: 0.05, default: 0.5, meaning: "How far from the cutoff you still count people.", fromData: "Distance from the cutoff in your score column that you keep, such as 10 points." },
      { key: 'slope', label: 'Underlying slope', min: -5, max: 5, step: 0.5, default: 2, meaning: "How steeply the result rises with the score, apart from the jump.", fromData: "Slope of the result against the score on one side of the cutoff." },
    ],
    labels: { jump: 'jump', se: 'Standard error', p: 'p-value', n: 'People in window', tstat: 'Jump ÷ error' },
    compute: (p, rng) => {
      const n = Math.round(p.n), x: number[] = [], y: number[] = [];
      for (let i = 0; i < n; i++) {
        const s = -1 + 2 * rng.next(), z = rng.normal();
        x.push(s); y.push(10 + p.slope * s + (s >= 0 ? p.jump : 0) + p.noise * z);
      }
      const r = rdd(x, y, 0, p.bandwidth);
      const fit = Number.isFinite(r.jump) ? [...r.left, ...r.right] as [number, number][] : [];
      return { values: { jump: r.jump, se: r.se, p: r.p, n: r.n, tstat: zOf(r.jump, r.se) }, chart: { type: 'scatter', points: x.map((v, i) => [v, y[i]] as [number, number]), fit } };
    },
  },
};
export default detail;
