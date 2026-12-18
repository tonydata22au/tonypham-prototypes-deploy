import type { MethodDetail } from '../../types';
import { zOf, zRules } from '../sim';

const detail: MethodDetail = {
  id: 'bsts',
  analogy: 'Use the weather in nearby towns to predict what your own town would have been like today. If your town ends up well above that prediction, something special happened to it.',
  formula: {
    latex: '\\sym{y}{y_t} = \\sym{mu}{\\mu_t} + \\sym{b}{\\beta}^{\\top} \\sym{x}{\\mathbf{x}_t} + \\varepsilon_t, \\qquad \\mu_{t+1} = \\mu_t + \\eta_t',
    symbols: {
      y: 'The result you track, such as daily visits',
      mu: 'A slowly drifting baseline level',
      b: 'How strongly the related series move your result',
      x: 'Related series that were not touched by the change',
    },
  },
  howToUse: {
    inputs: ['One result series, with a clear date where the change began', 'One or more related series the change did not touch, such as other markets', 'A good stretch of data before the change, ideally 30 periods or more'],
    steps: [
      'Fit the model on the "before" periods only, using the related series as helpers.',
      'Use it to predict what the result would have been after the change, with a range of uncertainty.',
      'Compare the real numbers with the predicted ones. The gap, with its range, is the estimated effect.',
    ],
  },
  keyMetrics: [
    { name: 'Average lift', range: 'any number, in the units of your series', meaning: 'The average gap between what happened and what the model predicted without the change.' },
    { name: 'Credible interval', range: 'a range around the lift', meaning: 'The range the true lift probably sits in. If it includes 0, there is no clear effect.' },
    { name: 'Probability of an effect', range: '0 to 1', meaning: 'How likely it is that the change had any effect at all, given the model.' },
  ],
  benefits: [
    'Gives a range, not just one number, and shows how the effect builds over time.',
    'Uses many related series as helpers, so no single perfect twin is needed.',
    'Works for one market or one campaign with no untouched twin and no A/B test.',
  ],
  interpretingResults: {
    rules: zRules('z',
      'the series ran clearly above what the model predicted without the change',
      'the series ran clearly below what the model predicted without the change',
      'the series stayed within the predicted range: no clear effect'),
    answerTheQuestion: 'Yes, the change likely lifted the series when the gap is clearly away from 0 and the related series were truly untouched by the change.',
    nextAction: 'Test the setup by pretending the change happened earlier (a placebo date). If a fake date also shows a "lift", trust the real one less.',
  },
  watchOutFor: [
    'If a related series was also affected by the change, the prediction is wrong and the lift is understated.',
    'The model assumes the link between your series and the helpers stays the same after the change.',
    'A short "before" period gives wide ranges and an unstable prediction.',
    'A wide interval around 0 means "cannot tell", not "no effect".',
  ],
  fitsWhen: ["One market or campaign changed and no untouched twin or A/B test exists.","You have related series that the change did not touch.","You want a range for the lift and how it builds over time."],
  assumptions: [
    {text: "The related series were not affected by the change."},
    {text: "The link between your series and the helpers stays the same after the change."},
    {text: "You have a long stretch before the change, ideally 30 periods or more."},
    {text: "Each period appears once, in time order.", check: "no-duplicates"},
  ],
  alternatives: [
    { id: "interrupted-time-series", pickWhen: "When you have only one series and a simple trend is a fair guess for what would have happened." },
    { id: "synthetic-control", pickWhen: "When untouched places can be blended into a stand-in and you want to see the weights." },
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.statespace.structural import UnobservedComponents

rng = np.random.default_rng(42)
x = np.cumsum(rng.normal(0, 1, 60))              # a related series, untouched by the change
y = 10 + 1.2 * x + rng.normal(0, 0.5, 60)
y[40:] += 4                                       # the planted lift from day 40

model = UnobservedComponents(y[:40], level="local level", exog=x[:40]).fit(disp=False)
forecast = model.get_forecast(steps=20, exog=x[40:])
lift = (y[40:] - forecast.predicted_mean).mean()
print(f"average lift = {lift:.2f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Google', year: 2015,
      question: 'How many extra site visits did an online advertising campaign produce when no randomised test was available?',
      whatTheyDid: 'Google researchers proposed fitting a Bayesian structural time-series model that predicts what would have happened with no campaign, then used it to evaluate the effect of an online advertising campaign on search-related site visits.',
      sourceTitle: 'Inferring causal impact using Bayesian structural time-series models (Google Research)',
      sourceUrl: 'https://research.google/pubs/inferring-causal-impact-using-bayesian-structural-time-series-models/',
    },
  ],
  repos: [
    { fullName: 'google/CausalImpact', role: 'implements', module: 'CausalImpact::CausalImpact (R)' },
    { fullName: 'WillianFuks/tfcausalimpact', role: 'implements', module: 'causalimpact.CausalImpact (Python)' },
  ],
  keyPaper: {
    title: 'Inferring causal impact using Bayesian structural time-series models',
    authors: 'Kay H. Brodersen et al.',
    year: 2015,
    url: 'https://research.google/pubs/inferring-causal-impact-using-bayesian-structural-time-series-models/',
  },
  sandbox: {
    kind: 'bsts', mode: 'illustrative', headline: 'lift',
    prep: ["Line up your series and the helper series on the same dates.","Mark the exact date the change began.","Fill or flag missing days so every series is complete."],
    params: [
      { key: 'lift', label: 'Real lift from the change', min: -10, max: 10, step: 0.5, default: 5, meaning: "The real lift the change causes.", fromData: 'Use the result column: compare its after-period average with the prediction built from the before period.' },
      { key: 'noise', label: "Day-to-day swings", min: 0, max: 4, step: 0.25, default: 1, meaning: "Day-to-day swings in the series", fromData: "Spread of your result column around its recent average." },
      { key: 'related', label: 'How closely related series track yours', min: 0, max: 1, step: 0.05, default: 0.8, meaning: "How closely the helper series move with yours.", fromData: "Correlation between your series and each helper series in the before period." },
      { key: 'pre', label: 'Days before the change', min: 10, max: 60, step: 1, default: 30, meaning: "How many days of history come before the change.", fromData: "Count of dates before the change date in your series." },
      { key: 'post', label: 'Days after the change', min: 5, max: 30, step: 1, default: 14, meaning: "How many days you watch after the change.", fromData: "Count of dates from the change date to the end of your series." },
    ],
    labels: { lift: 'average lift', z: 'Lift ÷ error' },
    compute: (p, rng) => {
      const pre = Math.round(p.pre), post = Math.round(p.post), T = pre + post;
      const x: number[] = [], y: number[] = []; let walk = 0;
      for (let t = 0; t < T; t++) {
        walk += rng.normal();
        const own = (1 - p.related) * 2 * rng.normal() + p.noise * rng.normal();
        x.push(walk); y.push(10 + p.related * 1.5 * walk + own + (t >= pre ? p.lift : 0));
      }
      // Illustrative stand-in for the model: straight-line prediction from the related series on the before days.
      const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
      const mx = mean(x.slice(0, pre)), my = mean(y.slice(0, pre));
      const sxx = x.slice(0, pre).reduce((s, v) => s + (v - mx) ** 2, 0);
      const b = sxx > 1e-9 ? x.slice(0, pre).reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / sxx : NaN;
      const pred = x.map((v) => my + b * (v - mx));
      const resid = y.slice(0, pre).map((v, i) => v - pred[i]);
      const sd = Math.sqrt(resid.reduce((s, v) => s + v * v, 0) / Math.max(pre - 2, 1));
      const lift = mean(y.slice(pre).map((v, i) => v - pred[pre + i]));
      return {
        values: { lift, z: zOf(lift, sd / Math.sqrt(post)) },
        chart: { type: 'line', marker: pre, series: [
          { label: 'Observed', points: y.map((v, t) => [t, v] as [number, number]) },
          { label: 'Predicted without the change', points: pred.map((v, t) => [t, v] as [number, number]) },
        ] },
      };
    },
  },
};
export default detail;
