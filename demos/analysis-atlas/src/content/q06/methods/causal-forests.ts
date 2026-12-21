import type { MethodDetail } from '../../types';
import { barsOf, mean, zOf } from '../sim';

const detail: MethodDetail = {
  id: 'causal-forests',
  analogy: 'An offer helps some shoppers a lot and does nothing for others. Instead of one average, you split shoppers into many small groups of lookalikes and measure the offer\'s effect inside each group, so you can see who it works for.',
  formula: {
    latex: '\\hat{\\tau}(\\sym{x}{x}) = \\dfrac{\\sum_i \\sym{a}{\\alpha_i(x)}\\,(T_i-\\bar T)(Y_i-\\bar Y)}{\\sum_i \\alpha_i(x)\\,(T_i-\\bar T)^2}',
    symbols: {
      x: 'The kind of person you want the effect for',
      a: 'How much the forest treats person i as a lookalike of that kind of person',
    },
  },
  howToUse: {
    inputs: ['A result column and a yes/no change column, ideally from a randomised test', 'Columns describing each person that might change how well the change works', 'At least a few thousand people'],
    steps: [
      'Grow many trees that split people into groups where the effect differs, using separate samples to choose splits and to measure effects.',
      'For each person, average the effect over the groups the trees put them in.',
      'Look at the spread of effects across people and which columns drive it, and check the groups on held-out data.',
    ],
  },
  keyMetrics: [
    { name: 'Average effect', range: 'any number, in the units of your result', meaning: 'The effect across everyone.' },
    { name: 'Effect for each person or group', range: 'any number', meaning: 'The estimated effect for a kind of person. Wide differences mean a one-size policy leaves value on the table.' },
    { name: 'Heterogeneity test', range: 'yes or no, with an error range', meaning: 'Whether the differences between groups are bigger than chance.' },
  ],
  benefits: [
    'Finds who the change works for without you guessing the groups.',
    'Gives error ranges for each person\'s effect.',
    'Handles many columns without you picking which ones matter.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the best and worst groups differ by more than 3 standard errors', metric: 'spreadT', op: 'gte', value: 3, means: 'the effect clearly differs between groups: it pays to target' },
      { when: 'the best and worst groups differ by less than 3 standard errors', metric: 'spreadT', op: 'abs-lt', value: 3, means: 'no clear difference between groups: one average effect is enough' },
    ],
    answerTheQuestion: 'Yes, the effect differs by group if the gap between the best and worst groups is large compared with its error range, and holds on data the forest did not see.',
    nextAction: 'Name the groups with the highest and lowest effect in plain words, and test a targeting rule on fresh data before rolling it out.',
  },
  watchOutFor: [
    'Picking the best and worst of many groups always shows a gap, even with no real differences. Check on held-out data.',
    'Needs plenty of people. With a few hundred, the groups are noise.',
    'On observational data it still needs every factor that drives both the change and the result to be measured.',
    'Results are hard to explain in one sentence. Pair them with a simple summary tree.',
  ],
  fitsWhen: ["You want to know who the change works for, without picking groups first.","You have many columns describing each person.","You have thousands of people and ideally a randomised test."],
  assumptions: [
    {text: "On ordinary data, every factor that drove both the change and the result is measured."},
    {text: "You will check the best and worst groups on held-out people."},
    {text: "Both groups have thousands of people, or the groups are noise.", check: "min-rows-per-group"},
    {text: "The result is a number you can average.", check: "interval-scale"},
  ],
  alternatives: [
    { id: "uplift-meta-learners", pickWhen: "When you want a ranked send-or-skip list and a simpler model is enough." },
    { id: "double-ml", pickWhen: "When you want one average effect with machine learning adjusting for many columns." },
  ],
  python: {
    snippet: `import numpy as np
from sklearn.ensemble import RandomForestRegressor

rng = np.random.default_rng(42)
n = 4000
x = rng.uniform(-1, 1, (n, 1))
t = rng.integers(0, 2, n)
tau = 1 + 2 * x[:, 0]                                  # the true effect rises with x
y = tau * t + x[:, 0] + rng.normal(0, 1, n)

# A simple forest-based stand-in (two forests, one per arm); a real causal forest adds honest splitting.
f1 = RandomForestRegressor(n_estimators=100, min_samples_leaf=40, random_state=42).fit(x[t == 1], y[t == 1])
f0 = RandomForestRegressor(n_estimators=100, min_samples_leaf=40, random_state=42).fit(x[t == 0], y[t == 0])
grid = np.array([[-0.8], [0.0], [0.8]])
for g, est in zip(grid[:, 0], f1.predict(grid) - f0.predict(grid)):
    print(f"x = {g:+.1f}: estimated effect {est:.2f} (truth {1 + 2 * g:.2f})")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Stanford University (Athey and Wager)', year: 2019,
      question: 'Does a growth-mindset programme help some students more than others?',
      whatTheyDid: 'Athey and Wager applied causal forests to data from the National Study of Learning Mindsets. They discuss how forests use estimated propensity scores to resist confounding and how they handle clustered errors.',
      sourceTitle: 'Estimating Treatment Effects with Causal Forests: An Application (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1902.07409',
    },
    {
      kind: 'typical',
      question: 'Which customers respond to a 15% coupon, and which would have bought anyway?',
      whatTheyDid: 'After a randomised coupon test with 50,000 customers, an analyst fits a causal forest on past spend, tenure and region, ranks customers by their estimated effect, and checks the top fifth on a held-out week.',
    },
  ],
  repos: [
    { fullName: 'grf-labs/grf', role: 'implements', module: 'grf::causal_forest (R)' },
    { fullName: 'py-why/EconML', role: 'implements', module: 'econml.dml.CausalForestDML' },
  ],
  sandbox: {
    kind: 'causal-forest', mode: 'illustrative', headline: 'spread',
    prep: ["Mark who got the change as a yes-no column.","Keep columns that describe people before the change.","Hold back a share of people to test the groups on."],
    params: [
      { key: 'effect', label: 'Average effect', min: -3, max: 6, step: 0.5, default: 1, meaning: "The average effect of the change across all people.", fromData: 'Use the result column: compare its average for changed and unchanged rows, across everyone.' },
      { key: 'hetero', label: 'How much the effect differs by person', min: 0, max: 4, step: 0.25, default: 2, meaning: "How much the effect differs from person to person.", fromData: "Gap in the lift between two groups you can name, such as new and old customers." },
      { key: 'noise', label: "Person-to-person swings", min: 0, max: 4, step: 0.25, default: 1, meaning: "Unexplained swings in the result from person to person", fromData: "Spread of the result column among people with similar before-columns." },
      { key: 'n', label: 'Number of people', min: 100, max: 3000, step: 100, default: 1200, meaning: "How many people you have.", fromData: "Row count of your file." },
      { key: 'cuts', label: 'Number of groups', min: 2, max: 8, step: 1, default: 4, meaning: "How many groups the people are split into.", fromData: "The number of segments you plan to report, such as 4 quartiles." },
    ],
    labels: { spread: 'Gap between best and worst group', best: 'Best group effect', worst: 'Worst group effect', overall: 'Average effect', spreadT: 'Gap ÷ error' },
    compute: (p, rng) => {
      // Illustrative: equal-width groups on one column stand in for forest leaves.
      const k = Math.round(p.cuts), g = Array.from({ length: k }, () => ({ y1: [] as number[], y0: [] as number[] }));
      const all1: number[] = [], all0: number[] = [];
      for (let i = 0; i < Math.round(p.n); i++) {
        const x = rng.next() * 2 - 1, t = rng.next() < 0.5 ? 1 : 0;
        const y = (p.effect + p.hetero * x) * t + x + p.noise * rng.normal();
        g[Math.min(k - 1, Math.floor(((x + 1) / 2) * k))][t ? 'y1' : 'y0'].push(y);
        (t ? all1 : all0).push(y);
      }
      const v = (a: number[]) => { const m = mean(a); return a.reduce((s, q) => s + (q - m) ** 2, 0) / (a.length - 1); };
      const ok = g.filter((c) => c.y1.length >= 2 && c.y0.length >= 2)
        .map((c) => ({ d: mean(c.y1) - mean(c.y0), v: v(c.y1) / c.y1.length + v(c.y0) / c.y0.length }));
      if (ok.length < 2) return { values: { spread: NaN, best: NaN, worst: NaN, overall: NaN, spreadT: NaN } };
      const hi = ok.reduce((a, b) => (b.d > a.d ? b : a)), lo = ok.reduce((a, b) => (b.d < a.d ? b : a));
      const spread = hi.d - lo.d;
      return {
        values: { spread, best: hi.d, worst: lo.d, overall: mean(all1) - mean(all0), spreadT: zOf(spread, Math.sqrt(hi.v + lo.v)) },
        chart: barsOf(ok.map((c, i) => [`Group ${i + 1}`, c.d] as [string, number])),
      };
    },
  },
};
export default detail;
