import type { MethodDetail } from '../../types';
import { barsOf, closerRules, mean } from '../sim';

const detail: MethodDetail = {
  id: 'double-ml',
  analogy: 'To see what one ingredient does to a dish, you first remove everything else that explains the taste (the season, the cook, the oven). Then you look at what is left of the ingredient and what is left of the taste, and ask if they move together.',
  formula: {
    latex: '\\hat{\\theta} = \\dfrac{\\sum \\tilde{T}_i\\,\\tilde{Y}_i}{\\sum \\tilde{T}_i^{2}}, \\qquad \\sym{ry}{\\tilde{Y}} = Y - \\hat{g}(\\sym{x}{X}), \\quad \\sym{rt}{\\tilde{T}} = T - \\hat{h}(X)',
    symbols: {
      ry: 'What is left of the result after a flexible model has explained away the other factors',
      rt: 'What is left of the change after the same other factors are explained away',
      x: 'The other factors you want to hold fixed',
    },
  },
  howToUse: {
    inputs: ['A result column', 'A change column (a dose or a yes/no)', 'Many before-columns, possibly with curved or tangled links to the result'],
    steps: [
      'Split the data in two halves. Use a flexible model fitted on one half to predict the result and the change in the other half.',
      'Subtract the predictions to get the leftovers, then swap the halves and repeat.',
      'Fit a straight line of the result-leftover on the change-leftover. Its slope is the effect.',
    ],
  },
  keyMetrics: [
    { name: 'DML effect', range: 'any number, in the units of your result', meaning: 'The effect of one extra unit of the change, holding the other factors fixed.' },
    { name: 'Standard error', range: '0 upwards', meaning: 'How much the effect would wobble between samples. The method gives a valid one even with flexible models.' },
    { name: 'Leftover spread of the change', range: '0 upwards', meaning: 'If the change is almost fully explained by the other factors, there is little left to learn from.' },
  ],
  benefits: [
    'Lets machine-learning models handle many curved links without ruining the effect estimate.',
    'Gives an honest error range for the effect.',
    'Works for a yes/no change or a dose.',
  ],
  interpretingResults: {
    rules: closerRules(
      'DML lands closer to the true value than the plain slope: the other factors were tangled with the change and DML cleared them',
      'the plain slope lands closer on this draw: the flexible models did not help here',
      'both agree: the other factors are not tangled with the change here'),
    answerTheQuestion: 'Yes, the change likely moves the result if the DML effect is clearly away from 0 and you have measured the factors that drive both.',
    nextAction: 'Report the effect with its error range. Try two different flexible models; if the answers differ a lot, the factors are not well captured.',
  },
  watchOutFor: [
    'It handles many measured factors, not hidden ones.',
    'The change needs variation left over after explaining it with the other factors.',
    'Skipping the split into halves (cross-fitting) makes the answer too optimistic.',
    'It assumes a single effect per unit of change. Use Causal forests if the effect differs by person.',
  ],
  fitsWhen: ["You have many before-columns with curved or tangled links to the result.","The change is a dose or a yes-no.","You want an honest error range for the effect."],
  assumptions: [
    {text: "You measured every factor that drove both the change and the result."},
    {text: "The change still varies after the other factors explain it."},
    {text: "You have enough rows to split the data into halves."},
    {text: "The result is a number you can average.", check: "interval-scale"},
  ],
  alternatives: [
    { id: "aipw", pickWhen: "When the change is yes-no and you want a safety net with two models." },
    { id: "causal-forests", pickWhen: "When the effect differs by person and you want to see for whom." },
  ],
  python: {
    snippet: `import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import cross_val_predict

rng = np.random.default_rng(42)
n = 1500
x = rng.uniform(-2, 2, (n, 1))
t = np.sin(3 * x[:, 0]) + 0.5 * rng.normal(0, 1, n)        # the change depends on x, curved
y = 3 * t + 2 * np.sin(3 * x[:, 0]) + rng.normal(0, 1, n)   # true effect is 3

forest = lambda: RandomForestRegressor(n_estimators=100, min_samples_leaf=10, random_state=42)
ry = y - cross_val_predict(forest(), x, y, cv=2)
rt = t - cross_val_predict(forest(), x, t, cv=2)
print(f"plain slope = {np.polyfit(t, y, 1)[0]:.2f}, DML effect = {(rt @ ry) / (rt @ rt):.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Chernozhukov et al. (academic study)', year: 2016,
      question: 'Did 401(k) eligibility raise household savings, and did a Pennsylvania reemployment bonus shorten unemployment?',
      whatTheyDid: 'The authors used machine learning models to control for many covariates, then estimated the effect on accumulated assets of 401(k) eligibility. They also reanalysed the Pennsylvania Reemployment Bonus experiment.',
      sourceTitle: 'Double/Debiased Machine Learning for Treatment and Causal Parameters (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1608.00060',
    },
    {
      kind: 'typical',
      question: 'How much does each extra 10% discount change basket size, when discounts depend on season, region and customer history in curved ways?',
      whatTheyDid: 'An analyst uses flexible models to explain both basket size and discount from season, region and history, then relates the leftover basket size to the leftover discount.',
    },
  ],
  repos: [
    { fullName: 'py-why/EconML', role: 'implements', module: 'econml.dml.LinearDML' },
    { fullName: 'py-why/dowhy', role: 'implements', module: 'dowhy (econml.dml.DML via CausalModel)' },
  ],
  sandbox: {
    kind: 'dml', mode: 'illustrative', headline: 'dml',
    prep: ["Keep the result, the change and the before-columns in one table.","Drop or fill rows with missing values in those columns.","Split the rows into two halves for fitting and scoring."],
    params: [
      { key: 'effect', label: 'True effect of one more unit', min: -4, max: 6, step: 0.5, default: 3, meaning: "The real effect of one more unit of the change.", fromData: 'Use the result column: compare its average at higher and lower values of the change column.' },
      { key: 'curve', label: 'How curved the other factor is', min: 0, max: 4, step: 0.5, default: 3, meaning: "How curved the link is between another factor and the result.", fromData: 'Plot the result column against one before-column and see if it bends.' },
      { key: 'noise', label: "Person-to-person swings", min: 0, max: 4, step: 0.25, default: 1, meaning: "Unexplained swings in the result from person to person", fromData: "Spread of the result column among people with similar before-columns." },
      { key: 'n', label: 'Number of people', min: 100, max: 1500, step: 100, default: 800, meaning: "How many people you have.", fromData: "Row count of your file." },
      { key: 'bins', label: 'Model flexibility (bins)', min: 2, max: 20, step: 1, default: 10, meaning: "How finely the model slices the other factor.", fromData: 'Count the rows in your file; more rows allow more slices. Compare scores on rows held back.' },
    ],
    labels: { dml: 'DML effect', naive: 'Plain slope', closer: 'Closer to truth than plain slope' },
    compute: (p, rng) => {
      const n = Math.round(p.n), bins = Math.round(p.bins);
      const x: number[] = [], t: number[] = [], y: number[] = [];
      for (let i = 0; i < n; i++) {
        const xi = rng.next() * 4 - 2, g = Math.sin(p.curve * xi);
        const ti = g + 0.5 * rng.normal();
        x.push(xi); t.push(ti); y.push(p.effect * ti + 2 * g + p.noise * rng.normal());
      }
      const bin = (v: number) => Math.min(bins - 1, Math.floor(((v + 2) / 4) * bins));
      // Cross-fitting: each half is predicted by bin averages learned on the other half.
      const resid = (v: number[]) => {
        const sum = [0, 0].map(() => new Array(bins).fill(0)), cnt = [0, 0].map(() => new Array(bins).fill(0));
        v.forEach((val, i) => { sum[i % 2][bin(x[i])] += val; cnt[i % 2][bin(x[i])]++; });
        return v.map((val, i) => {
          const f = 1 - (i % 2), b = bin(x[i]);
          const total = sum[f].reduce((s: number, a: number) => s + a, 0), count = cnt[f].reduce((s: number, a: number) => s + a, 0);
          return val - (cnt[f][b] > 0 ? sum[f][b] / cnt[f][b] : count > 0 ? total / count : 0);
        });
      };
      const ry = resid(y), rt = resid(t);
      const den = rt.reduce((s, v) => s + v * v, 0);
      const dml = den > 1e-9 ? rt.reduce((s, v, i) => s + v * ry[i], 0) / den : NaN;
      const mt = mean(t), my = mean(y), vt = t.reduce((s, v) => s + (v - mt) ** 2, 0);
      const naive = vt > 1e-9 ? t.reduce((s, v, i) => s + (v - mt) * (y[i] - my), 0) / vt : NaN;
      return { values: { dml, naive, closer: Math.abs(naive - p.effect) - Math.abs(dml - p.effect) }, chart: barsOf([['True effect', p.effect], ['Plain slope', naive], ['DML', dml]]) };
    },
  },
};
export default detail;
