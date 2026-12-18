import type { MethodDetail } from '../../types';
import { gainLabels, gainRules, opeRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'off-policy-evaluation',
  analogy: 'A shop owner has a year of records of which customers got a coupon under the old rule. A new rule would give coupons to different people. Instead of running a new trial, the owner looks only at the past customers whose coupon choice happens to match the new rule, and counts them more where the old rule rarely chose that way. That is off-policy evaluation: judging a rule you have not run from the records of one you did.',
  formula: {
    latex: '\\sym{V}{\\hat{V}(\\pi_{\\text{new}})} = \\frac{1}{\\sym{n}{n}} \\sum_{i=1}^{n} \\frac{\\pi_{\\text{new}}(a_i \\mid x_i)}{\\sym{q}{\\pi_{\\text{old}}(a_i \\mid x_i)}}\\ \\sym{r}{r_i}',
    symbols: {
      V: 'The estimated average result if the new rule had been used all along',
      n: 'The number of logged decisions',
      q: 'The chance the old rule had of choosing the action it did, which must be logged',
      r: 'The result observed for that decision',
    },
    substituted: (o) => `\\text{average of old logs} = ${tex(o.values.baseline, 0)}\\%\\ \\text{of the new rule's true value}`,
  },
  howToUse: {
    inputs: ['A log of past decisions: the situation, the action taken and the result', 'The chance the old rule had of picking each action it took, recorded at the time', 'The new rule you want to judge, written as the chance it would pick each action'],
    steps: [
      'Check that the old rule sometimes tried every action the new rule might choose. If it never did, the logs say nothing about that action.',
      'For each logged decision, weight its result by how much more (or less) likely the new rule is to choose that action than the old rule was.',
      'Average the weighted results. Add a model of results to cut the noise, and repeat on subsets to get a range.',
      'Use the estimate to screen rules, and run a live test on the few that look best.',
    ],
  },
  keyMetrics: [
    { name: 'Estimated value of the new rule', range: 'any number', meaning: 'The average result the new rule would have had on the logged situations.' },
    { name: 'Confidence range', range: 'a low and a high number', meaning: 'How far the estimate may be from the truth. A wide range means the logs are too thin.' },
    { name: 'Effective sample size', range: '1 to n', meaning: 'How many logged decisions really count after weighting. A small number warns that a few records dominate.' },
  ],
  benefits: [
    'It screens new rules without exposing customers to them.',
    'It reuses logs you already have, so it is quick and cheap.',
    'It cuts the number of live tests, so only the best rules need real traffic.',
  ],
  interpretingResults: {
    rules: gainRules('re-weighting the logs gives a much closer estimate of the new rule than averaging the old logs', 'the new rule is close enough to the old one that the old average is already a fair guide', 10),
    answerTheQuestion: 'If the estimated value of the new rule is clearly above the old rule\'s, and the confidence range is narrow, the rule is worth a live test.',
    nextAction: 'Check the weights for a few records with huge weight, then run a small live test on the best rule before rolling it out.',
  },
  fitsWhen: [
    'You want to screen new rules without exposing customers to them.',
    'You already hold logs of past decisions, so it is quick and cheap.',
    'You need to cut live tests down to only the best rules.',
  ],
  assumptions: [
    { text: 'Every row records the old rule\'s chance of each action. Guessing it afterwards adds error.', check: 'few-missing' },
    { text: 'The old rule tried the actions the new rule wants. No weights can fix an absent record.' },
    { text: 'The new rule is close to the old one. Otherwise a few records get huge weights and the estimate is very noisy.' },
  ],
  alternatives: [
    { id: 'policy-learning', pickWhen: 'When you want to learn a new rule from the records, not only score one.' },
    { id: 'multi-armed-bandits', pickWhen: 'When you can run a live test and learn as visitors arrive.' },
  ],
  cues: { sql: 'SELECT action, COUNT(*) AS times_taken, AVG(result) AS avg_result FROM decision_log GROUP BY action' },
  watchOutFor: [
    'It fails if the old rule never tried the actions the new rule wants. No weights can fix an absent record.',
    'The old rule\'s chance of each action must be logged. Guessing it afterwards adds error.',
    'When the new rule differs a lot from the old, a few records get huge weights and the estimate is very noisy.',
    'It judges only the situations in the logs. If customers change, the estimate may not hold.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n = 20000
old_p = 0.3                                   # old rule shows offer A to 30% of people
new_p = 0.7                                   # new rule would show it to 70%
reward_a, reward_b = 0.14, 0.10               # true success rates (unknown in real life)

shown_a = rng.random(n) < old_p
reward = np.where(shown_a, rng.random(n) < reward_a, rng.random(n) < reward_b).astype(float)

naive = reward.mean()                                           # average of the old logs
weight = np.where(shown_a, new_p / old_p, (1 - new_p) / (1 - old_p))
ips = (weight * reward).mean()                                  # inverse propensity weighting
truth = new_p * reward_a + (1 - new_p) * reward_b

print("average of old logs:", round(float(naive), 4))
print("re-weighted estimate:", round(float(ips), 4))
print("true value of the new rule:", round(truth, 4))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Netflix',
      question: 'How can Netflix judge a new artwork-picking algorithm before showing it to members?',
      whatTheyDid: 'Netflix\'s engineers logged which image was randomly shown to each member and whether the member played the title. To test a new contextual bandit offline, they used a technique called replay. They matched the logged records where the random choice agreed with the new algorithm\'s choice. They then computed the play rate over that subset. This answered "what would have happened" questions from logged exploration data.',
      outcome: 'They tested only the most promising models in an A/B test, and found a reasonable correlation between the offline replay results and the online results.',
      sourceTitle: 'Artwork Personalization at Netflix',
      sourceUrl: 'https://netflixtechblog.com/artwork-personalization-c589f074ad76',
      year: 2017,
    },
  ],
  repos: [
    { fullName: 'st-tech/zr-obp', role: 'implements', module: 'obp.ope' },
    { fullName: 'facebookresearch/ReAgent', role: 'implements', module: 'off-policy evaluation (see its README)' },
  ],
  keyPaper: { title: 'Open Bandit Dataset and Pipeline: Towards Realistic and Reproducible Off-Policy Evaluation', authors: 'Yuta Saito et al.', year: 2020, url: 'https://arxiv.org/abs/2008.07146' },
  sandbox: {
    prep: ['Keep one row per decision with the situation, action and result.', 'Check that the logged chance of each action is filled in and above zero.', 'Remove rows where the result is missing.'],
    kind: 'off-policy-evaluation', mode: 'illustrative', headline: 'gain',
    params: [
      slider('logs', 'Logged decisions', 200, 5000, 200, 2000, 'How many past decisions the records hold.', 'Count the rows in your decision log after removing duplicates.'),
      slider('old', 'How often the old rule showed offer A', 0.1, 0.8, 0.1, 0.3, 'How often the old rule showed offer A.', 'Divide the rows where the action is A by all rows in the decision log.'),
      slider('shift', 'How much more often the new rule shows offer A', 0, 0.6, 0.1, 0.4, 'How many points more often the new rule would show offer A.', 'Subtract the share of rows with offer A in your action column from the share the new rule would give it.'),
      slider('gap', 'How much better offer A works', 0.01, 0.2, 0.01, 0.08, 'How many points more often offer A succeeds than the other offer.', 'Subtract the other offer\'s success rate from offer A\'s, using the result column.'),
      slider('base', 'Success rate of the other offer', 0.05, 0.3, 0.05, 0.1, 'The success rate of the other offer.', 'Divide the successes by the rows for the other offer in the result column.'),
    ],
    labels: gainLabels('Average of the old logs', 'Re-weighted logs'),
    // Illustrative: the error of the old-logs average is exact; the re-weighted score is a made-up weight, not an estimate computed from logs.
    compute: opeRun,
  },
};
export default detail;
