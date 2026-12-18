import type { MethodDetail } from '../../types';
import { barsOf, closerRules, confounded } from '../sim';

const detail: MethodDetail = {
  id: 'iptw',
  analogy: 'Your survey over-sampled keen customers. To fix it, you count each rare, unkeen customer who did take part as several people, and each over-represented keen one as less than one. Now the two groups look like the same crowd.',
  formula: {
    latex: '\\hat{\\tau} = \\dfrac{\\sum \\sym{w}{w_i}\\,\\sym{t}{T_i}\\,\\sym{y}{Y_i}}{\\sum w_i T_i} - \\dfrac{\\sum w_i (1-T_i)\\,Y_i}{\\sum w_i (1-T_i)}, \\qquad w_i = \\dfrac{1}{P(T_i \\mid \\sym{x}{X_i})}',
    symbols: {
      w: 'The weight for a person: one over the chance they got the group they are in',
      t: 'Whether the person got the change (1) or not (0)',
      y: 'The result you care about',
      x: 'What you know about the person before the change',
    },
  },
  howToUse: {
    inputs: ['A yes/no column for who got the change', 'A result column', 'Before-columns that drove both who got the change and the result'],
    steps: [
      'Predict each person\'s chance of getting the change from the before-columns.',
      'Give each person a weight of one over the chance of the group they are actually in, and cap very large weights.',
      'Take the weighted average result for each group and subtract. Check the weighted groups look alike on the before-columns.',
    ],
  },
  keyMetrics: [
    { name: 'Weighted effect', range: 'any number, in the units of your result', meaning: 'The average effect if everyone in your data had been compared on equal footing.' },
    { name: 'Largest weight', range: '1 upwards', meaning: 'If one person counts for dozens of others, the answer rests on very few people.' },
    { name: 'Balance after weighting', range: 'ideally under 0.1 (standardised gap)', meaning: 'Whether the weighted groups look alike on each before-column.' },
  ],
  benefits: [
    'Keeps every person in the data, unlike matching which drops people without a twin.',
    'Gives an average effect for the whole crowd, not only for the treated.',
    'The weights are easy to inspect and cap.',
  ],
  interpretingResults: {
    rules: closerRules(
      'weighting lands closer to the true value than the plain gap: the groups differed and the weights fixed most of it',
      'the plain gap lands closer on this draw: the weights, capped or noisy, did not help',
      'both agree: little mixing-up here, so the plain gap is fine'),
    answerTheQuestion: 'Yes, the change likely moved the result if the weighted effect is clearly away from 0, the weighted groups look alike, and no weights are huge.',
    nextAction: 'Report the weighted effect with the largest weight and the balance table. If a few people carry most of the weight, cap the weights or restrict to people who could have gone either way.',
  },
  watchOutFor: [
    'People who almost always (or almost never) got the change get huge weights and make the answer jumpy.',
    'It fixes only what you measured. A hidden factor still biases the answer.',
    'If the chance model is wrong, the weights are wrong and the answer is too.',
    'Standard errors must allow for the estimated weights, or the error range is off.',
  ],
  fitsWhen: ["You want to keep every person in the data instead of dropping those without a twin.","You want an average effect for the whole crowd.","You want weights you can inspect and cap."],
  assumptions: [
    {text: "You measured every factor that drove both who got the change and the result."},
    {text: "Nobody has a chance of exactly 0 or 1 of getting the change."},
    {text: "Both groups have enough people for stable weights.", check: "min-rows-per-group"},
    {text: "The result is a number you can average.", check: "interval-scale"},
  ],
  alternatives: [
    { id: "aipw", pickWhen: "When you want a second model as a safety net, so one good model is enough." },
    { id: "propensity-score-matching", pickWhen: "When you prefer a simple story: each person is paired with a lookalike." },
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import LogisticRegression

rng = np.random.default_rng(42)
n = 2000
x = rng.normal(0, 1, (n, 1))
t = (rng.random(n) < 1 / (1 + np.exp(-1.5 * x[:, 0]))).astype(int)
y = 3 * t + 2 * x[:, 0] + rng.normal(0, 1, n)       # true effect is 3

e = LogisticRegression().fit(x, t).predict_proba(x)[:, 1]
w = np.where(t == 1, 1 / e, 1 / (1 - e))
w = np.minimum(w, 10)                               # cap huge weights
ate = np.average(y[t == 1], weights=w[t == 1]) - np.average(y[t == 0], weights=w[t == 0])
print(f"plain gap = {y[t == 1].mean() - y[t == 0].mean():.2f}, weighted effect = {ate:.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'LinkedIn', year: 2019,
      question: 'Does a member\'s contribution (a post, comment, like or message) make them visit LinkedIn more often, without running an A/B test?',
      whatTheyDid: 'The authors used historical data for several million LinkedIn members. They compared inverse propensity weighting with correlation, regression and fixed-effects models to estimate the effect of contributing on later visits.',
      sourceTitle: 'Causal inference from observational data: Estimating the effect of contributions on visitation frequency at LinkedIn (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1903.07755',
    },
    {
      kind: 'typical',
      question: 'Did a retention call reduce churn, when the team mostly called people already at risk?',
      whatTheyDid: 'An analyst predicts each customer\'s chance of being called from their usage and tenure, weights everyone by one over that chance, caps the weights, and compares weighted churn between called and not-called customers.',
    },
  ],
  repos: [
    { fullName: 'py-why/dowhy', role: 'implements', module: 'backdoor.propensity_score_weighting' },
    { fullName: 'uber/causalml', role: 'implements', module: 'causalml.propensity' },
  ],
  sandbox: {
    kind: 'iptw', mode: 'illustrative', headline: 'weighted',
    prep: ["Mark who got the change as a yes-no column.","Keep only columns measured before the change.","Check that nobody is almost always or almost never in the change group."],
    params: [
      { key: 'effect', label: 'True effect of the change', min: -5, max: 8, step: 0.5, default: 3, meaning: "The real effect of the change on the result.", fromData: 'Use the result column: compare its weighted average for changed rows against unchanged rows.' },
      { key: 'confounding', label: 'How much keen people opt in', min: 0, max: 4, step: 0.25, default: 2, meaning: "How much keen people are more likely to opt in and to do well.", fromData: "Gap in a before-column, such as past spend, between people with and without the change." },
      { key: 'noise', label: "Person-to-person swings", min: 0, max: 4, step: 0.25, default: 1, meaning: "Unexplained swings in the result from person to person", fromData: "Spread of the result column among people with similar before-columns." },
      { key: 'n', label: 'Number of people', min: 100, max: 1000, step: 50, default: 600, meaning: "How many people you have.", fromData: "Row count of your file." },
      { key: 'clip', label: 'Largest weight allowed', min: 2, max: 50, step: 1, default: 10, meaning: "The cap on how much one person can count.", fromData: "The largest weight you allow, often 10 or so, to stop a few people dominating." },
    ],
    labels: { weighted: 'Weighted effect', naive: 'Plain gap', maxWeight: 'Largest weight', closer: 'Closer to truth than plain gap' },
    compute: (p, rng) => {
      const d = confounded(p, rng);
      const w = d.t.map((t, i) => Math.min(p.clip, t ? 1 / d.e[i] : 1 / (1 - d.e[i])));
      const avg = (arm: number) => {
        let sw = 0, sy = 0;
        d.t.forEach((t, i) => { if (t === arm) { sw += w[i]; sy += w[i] * d.y[i]; } });
        return sw > 0 ? sy / sw : NaN;
      };
      const plain = (arm: number) => { const ys = d.y.filter((_, i) => d.t[i] === arm); return ys.reduce((s, v) => s + v, 0) / ys.length; };
      const weighted = avg(1) - avg(0), naive = plain(1) - plain(0);
      return {
        values: { weighted, naive, maxWeight: Math.max(...w), closer: Math.abs(naive - p.effect) - Math.abs(weighted - p.effect) },
        chart: barsOf([['True effect', p.effect], ['Plain gap', naive], ['Weighted', weighted]]),
      };
    },
  },
};
export default detail;
