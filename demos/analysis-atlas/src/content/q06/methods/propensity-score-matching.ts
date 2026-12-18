import type { MethodDetail } from '../../types';
import { barsOf, closerRules, confounded, mean } from '../sim';

const detail: MethodDetail = {
  id: 'propensity-score-matching',
  analogy: 'You want to know if a loyalty app makes people spend more, but keen shoppers join the app anyway. So for every app user you find a non-user who looked the same before (same visits, same basket size) and compare only those twins.',
  formula: {
    latex: '\\sym{e}{e(x)} = P(\\sym{t}{T}=1 \\mid \\sym{x}{X}), \\qquad \\hat{\\tau} = \\dfrac{1}{n_1}\\sum_{i:\\,T_i=1}\\big(\\sym{y}{Y_i} - Y_{m(i)}\\big)',
    symbols: {
      e: 'The chance a person got the change, given what you know about them (the propensity score)',
      t: 'Whether the person got the change (1) or not (0)',
      x: 'What you know about the person before the change',
      y: 'The result you care about, such as spend',
    },
  },
  howToUse: {
    inputs: ['A yes/no column for who got the change', 'A result column', 'Several columns measured before the change that drove both who got it and the result'],
    steps: [
      'Fit a model that predicts, from the before-columns, how likely each person was to get the change. That chance is the propensity score.',
      'Pair each person who got the change with the untreated person whose score is closest, and drop pairs that are too far apart.',
      'Check the pairs look alike on every before-column, then average the result gap across pairs.',
    ],
  },
  keyMetrics: [
    { name: 'Matched effect', range: 'any number, in the units of your result', meaning: 'The average gap between each treated person and their lookalike. This is the effect on the people who got the change.' },
    { name: 'Matched pairs', range: '0 up to the number of treated people', meaning: 'How many people found a close enough twin. Few pairs means the groups barely overlap.' },
    { name: 'Balance after matching', range: 'ideally under 0.1 (standardised gap)', meaning: 'Whether the twins now look alike on each before-column. If not, the match did not work.' },
  ],
  benefits: [
    'Easy to explain: "we compared each user with a similar non-user".',
    'Shows you directly how many people had no comparable twin, which flags a weak comparison.',
    'Needs no model of the result, only a model of who got the change.',
  ],
  interpretingResults: {
    rules: closerRules(
      'matching lands closer to the true value than the plain gap: the groups differed and matching fixed most of it',
      'the plain gap lands closer on this draw: matching did not help',
      'both agree: little mixing-up here, so the plain gap is fine'),
    answerTheQuestion: 'Yes, the change likely moved the result if three things hold. The matched effect is clearly away from 0, the twins look alike on every before-column, and no hidden factor drove both who got the change and the result.',
    nextAction: 'Show the balance table next to the effect. Then run a sensitivity check such as the E-value to see how strong a hidden factor would have to be.',
  },
  watchOutFor: [
    'It can only match on what you measured. A hidden factor (such as motivation) still biases the answer.',
    'People with no close twin are dropped, so the answer applies only to the people who could be matched.',
    'Matching on a poorly fitted score gives twins that look alike on the score but not on the columns.',
    'Standard errors need care: ignoring that the score was estimated can make the error range too narrow or too wide.',
  ],
  fitsWhen: ["You can only observe who got the change and cannot randomise it.","You measured the columns that drove both who got it and the result.","You want an answer that is easy to explain: each person has a lookalike."],
  assumptions: [
    {text: "You measured every factor that drove both who got the change and the result. Matching cannot fix a hidden factor."},
    {text: "Both groups overlap: each person with the change has a lookalike without it."},
    {text: "Both groups have enough people to find good lookalikes.", check: "min-rows-per-group"},
    {text: "The result is a number you can average.", check: "interval-scale"},
  ],
  alternatives: [
    { id: "iptw", pickWhen: "When you want to keep every person and weight them instead of dropping people with no twin." },
    { id: "aipw", pickWhen: "When you want a second line of defence if one of your models is wrong." },
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.neighbors import NearestNeighbors

rng = np.random.default_rng(42)
n = 2000
x = rng.normal(0, 1, (n, 1))                       # what we know before the change
t = rng.random(n) < 1 / (1 + np.exp(-2 * x[:, 0]))  # keen people opt in more
y = 3 * t + 2 * x[:, 0] + rng.normal(0, 1, n)       # true effect is 3

score = LogisticRegression().fit(x, t).predict_proba(x)[:, 1]
nn = NearestNeighbors(n_neighbors=1).fit(score[~t].reshape(-1, 1))
_, idx = nn.kneighbors(score[t].reshape(-1, 1))
matched = y[t].mean() - y[~t][idx[:, 0]].mean()
print(f"plain gap = {y[t].mean() - y[~t].mean():.2f}, matched effect = {matched:.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Booking.com', year: 2024,
      question: 'How does a feature of the car-rental results ranking, for example a car without a picture in the top slots, change what customers do, when it cannot be tested in an A/B test?',
      whatTheyDid: 'Booking.com data scientists built a web application that automates propensity score matching: model selection, matching and sensitivity analysis. They used it on the car ranking algorithm so analysts could compare similar cases with and without a feature.',
      sourceTitle: 'Democratizing Propensity Score Matching Using Web Application (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2406.02743',
    },
    {
      kind: 'typical',
      question: 'Do customers who join a loyalty app spend more because of the app?',
      whatTheyDid: 'An analyst predicts who joins from past visits and basket size, pairs each joiner with the closest non-joiner, checks the pairs look alike, and compares their spend over the next 3 months.',
    },
  ],
  repos: [
    { fullName: 'py-why/dowhy', role: 'implements', module: 'backdoor.propensity_score_matching' },
    { fullName: 'uber/causalml', role: 'implements', module: 'causalml.match.NearestNeighborMatch' },
  ],
  sandbox: {
    kind: 'psm', mode: 'illustrative', headline: 'matched',
    prep: ["Mark who got the change as a yes-no column.","Keep only columns measured before the change.","Drop rows with missing values in those columns."],
    params: [
      { key: 'effect', label: 'True effect of the change', min: -5, max: 8, step: 0.5, default: 3, meaning: "The real effect of the change on the result.", fromData: 'Use the result column: compare matched pairs, average with the change minus average without.' },
      { key: 'confounding', label: 'How much keen people opt in', min: 0, max: 4, step: 0.25, default: 2, meaning: "How much keen people are more likely to opt in and to do well.", fromData: "Gap in a before-column, such as past spend, between people with and without the change." },
      { key: 'noise', label: "Person-to-person swings", min: 0, max: 4, step: 0.25, default: 1, meaning: "Unexplained swings in the result from person to person", fromData: "Spread of the result column among people with similar before-columns." },
      { key: 'n', label: 'Number of people', min: 100, max: 1000, step: 50, default: 400, meaning: "How many people you have.", fromData: "Row count of your file." },
      { key: 'caliper', label: 'How close a twin must be', min: 0.02, max: 0.5, step: 0.02, default: 0.1, meaning: "How close a lookalike must be to count as a match.", fromData: "The largest gap in the chance-of-change score you accept between two people." },
    ],
    labels: { matched: 'Matched effect', naive: 'Plain gap', pairs: 'Matched pairs', closer: 'Closer to truth than plain gap' },
    compute: (p, rng) => {
      const d = confounded(p, rng);
      const tr = d.t.map((t, i) => (t ? i : -1)).filter((i) => i >= 0), co = d.t.map((t, i) => (t ? -1 : i)).filter((i) => i >= 0);
      const naive = mean(tr.map((i) => d.y[i])) - mean(co.map((i) => d.y[i]));
      const diffs: number[] = [];
      for (const i of tr) {
        let best = -1, bd = Infinity;
        for (const j of co) { const dd = Math.abs(d.e[i] - d.e[j]); if (dd < bd) { bd = dd; best = j; } }
        if (best >= 0 && bd <= p.caliper) diffs.push(d.y[i] - d.y[best]);
      }
      // Illustrative: matches on the true score, not a fitted one, with replacement.
      const matched = diffs.length >= 5 ? mean(diffs) : NaN;
      return {
        values: { matched, naive, pairs: diffs.length, closer: Math.abs(naive - p.effect) - Math.abs(matched - p.effect) },
        chart: barsOf([['True effect', p.effect], ['Plain gap', naive], ['Matched', matched]]),
      };
    },
  },
};
export default detail;
