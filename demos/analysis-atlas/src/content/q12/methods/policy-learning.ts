import type { MethodDetail } from '../../types';
import { gainLabels, gainRules, policyRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'policy-learning',
  analogy: 'A clinic has a free programme that helps some people a lot and slightly harms others. Giving it to everyone averages out to a small gain. Policy learning studies past records to find a short rule, such as "offer it to people who live far away and are over 40". The rule gives it to those who benefit and spares those who do not.',
  formula: {
    latex: '\\sym{p}{\\hat{\\pi}} = \\arg\\max_{\\pi \\in \\Pi}\\ \\frac{1}{\\sym{n}{n}} \\sum_{i=1}^{n} \\bigl(2\\pi(x_i) - 1\\bigr)\\ \\sym{g}{\\hat{\\Gamma}_i}',
    symbols: {
      p: 'The best simple rule found, among a set of allowed rules such as small decision trees',
      n: 'The number of people in the records',
      g: 'A doubly robust score of how much person i would gain from the treatment (positive helps, negative harms)',
    },
    substituted: (o) => `\\text{treat everyone} = ${tex(o.values.baseline, 0)}\\%,\\ \\text{learned rule} = ${tex(o.values.methodScore, 0)}\\%\\ \\text{of the best rule}`,
  },
  howToUse: {
    inputs: ['Records of who got the treatment (an offer, a programme), who did not, and what happened', 'Facts about each person that could decide who benefits, such as age or past spend', 'Records where the choice was random, or where you can model why people got the treatment'],
    steps: [
      'Estimate, for each person, how much better off the treatment would make them, using a method that corrects for how people were selected.',
      'Choose the family of rules you will allow, such as a tree no more than two questions deep, so the result is easy to explain.',
      'Search the family for the rule with the highest total gain when it treats people it says to treat.',
      'Check the rule on records held back, and compare it with treating everyone and treating no one.',
    ],
  },
  keyMetrics: [
    { name: 'Value of the rule', range: 'any number per person', meaning: 'The average benefit per person if the rule decides who is treated.' },
    { name: 'Gain over treating everyone', range: 'any number', meaning: 'How much the rule adds over a one-size-fits-all choice. This is the reason to use it.' },
    { name: 'Share treated', range: '0 to 100%', meaning: 'The part of people the rule would treat. A small share means the treatment suits few.' },
  ],
  benefits: [
    'It turns "who responds best" estimates into a rule people can read and check.',
    'It saves money and avoids harm by treating only those who benefit.',
    'Simple rules come with a known limit on how far they can fall short of the best possible rule.',
  ],
  interpretingResults: {
    rules: gainRules('a learned rule beats treating everyone by a wide margin', 'treating everyone is nearly as good as the learned rule', 10),
    answerTheQuestion: 'If the rule beats treating everyone on records held back, the people it picks are the ones to treat. If not, choose by cost or fairness.',
    nextAction: 'Run the rule as a live test, with a share of people chosen at random as a control, and check results by group before rolling it out.',
  },
  fitsWhen: [
    'You want "who responds best" estimates turned into a rule people can read and check.',
    'You want to save money and avoid harm by treating only those who benefit.',
    'You want simple rules with a known limit on how far they fall short of the best rule.',
  ],
  assumptions: [
    { text: 'Each group, treated and not treated, has at least 100 people. Small groups give noisy gains.', check: 'min-rows-per-group' },
    { text: 'Facts about each person are filled in for almost every row.', check: 'few-missing' },
    { text: 'The treatment was given at random, or you can model why people got it. Self-chosen treatment hides reasons that fool the estimates.' },
  ],
  alternatives: [
    { id: 'off-policy-evaluation', pickWhen: 'When you only need to score a rule you already have.' },
    { id: 'contextual-bandits', pickWhen: 'When you can learn live as visitors arrive.' },
  ],
  watchOutFor: [
    'If people chose the treatment themselves, hidden reasons can fool the estimates. Randomised records are far safer.',
    'A rule that looks good on the data it was built on may not hold on new people, so check on held-back records.',
    'The rule may use traits that are unfair or off-limits to use. Check them before use.',
    'Small groups give noisy gains. Keep the rule simple, or the search will chase noise.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.tree import DecisionTreeRegressor, export_text

rng = np.random.default_rng(42)
n = 6000
age = rng.uniform(20, 70, n)
far = rng.integers(0, 2, n)                          # lives far from the clinic
treated = rng.random(n) < 0.5                        # treatment given at random
effect = np.where((age > 40) & (far == 1), 4.0, -1.5)   # true benefit: helps some, harms the rest
y = 10 + 0.05 * age + treated * effect + rng.normal(0, 2, n)

# Score each person: outcome adjusted by treatment chance (a simple inverse-weighted estimate of the gain).
score = (treated / 0.5 - (1 - treated) / 0.5) * y
X = np.column_stack([age, far])
tree = DecisionTreeRegressor(max_depth=2, min_samples_leaf=300).fit(X, score)   # a small, readable rule
print(export_text(tree, feature_names=["age", "lives_far"]))

treat_rule = tree.predict(X) > 0
print("share the rule would treat:", round(float(treat_rule.mean()), 2))
print("average true benefit if we treat everyone:", round(float(effect.mean()), 2))
print("average true benefit under the learned rule:", round(float((effect * treat_rule).mean()), 2))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which customers should get a costly retention call, when it wins back some and annoys others?',
      whatTheyDid: 'A subscription firm ran a randomised pilot, calling half of 20,000 at-risk customers. They estimated each customer\'s gain from a call and searched for a rule no more than two questions deep. It said to call people who had been customers over a year and had contacted support recently. Calling only those customers kept most of the win-back and cut the number of calls by two thirds, and the rule held on customers held back from the search.',
    },
  ],
  repos: [
    { fullName: 'grf-labs/policytree', role: 'implements', module: 'policytree (policy_tree function in R)' },
    { fullName: 'py-why/EconML', role: 'implements', module: 'econml.policy.DRPolicyTree' },
  ],
  keyPaper: { title: 'Policy Learning with Observational Data', authors: 'Susan Athey et al.', year: 2017, url: 'https://arxiv.org/abs/1702.02896' },
  sandbox: {
    prep: ['Keep one row per person with the treatment, result and traits.', 'Remove rows that miss the treatment or the result.', 'Hold back a share of the records to test the rule on.'],
    kind: 'policy-learning', mode: 'illustrative', headline: 'gain',
    params: [
      slider('people', 'People in the records', 100, 3000, 100, 1000, 'How many people the records cover.', 'Count the rows in your records after removing duplicates.'),
      slider('share', 'Share of people the treatment helps', 0.1, 0.9, 0.1, 0.4, 'The share of people who gain from the treatment.', 'Divide the count of people whose result rose after treatment by all people treated.'),
      slider('benefit', 'Benefit for those it helps', 1, 10, 1, 4, 'How much the treatment adds for the people it helps.', 'Take the average result gain among those people in your result column.'),
      slider('harm', 'Harm for those it does not help', 0, 10, 1, 3, 'How much the treatment costs the people it does not help.', 'Take the average result loss among those people in your result column.'),
      slider('noise', 'How much outcomes vary by chance', 0, 1, 0.25, 0.5, 'How far results differ between similar people with the same treatment.', 'Take the standard deviation of the result column among similar people.'),
    ],
    labels: gainLabels('Treat everyone', 'Learned rule'),
    // Illustrative: the value of treating everyone is exact for these shares; the learned rule's score is a made-up weight, not a fitted tree.
    compute: policyRun,
  },
};
export default detail;
