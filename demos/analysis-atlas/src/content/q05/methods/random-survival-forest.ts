import type { MethodDetail } from '../../types';
import { closerSurvRules, lostSlider, nSlider, rankIllustrate, tex } from '../sim';

const detail: MethodDetail = {
  id: 'random-survival-forest',
  analogy: 'Ask a hundred customer-success managers, each shown a slightly different slice of your files, to predict when a customer will leave. Each one learns their own rules of thumb. No single manager is reliable, but the average of all hundred is steady. A survival forest does this with trees. Each tree sorts people into similar groups, and the forest averages the groups\' leaving patterns.',
  formula: {
    latex: '\\sym{H}{\\hat H(t \\mid x)} = \\frac{1}{\\sym{B}{B}} \\sum_{b=1}^{B} \\sym{Hb}{\\hat H_b(t \\mid x)}',
    symbols: {
      H: 'The forest\'s total risk of leaving by time t for a person with details x. Higher means leaves sooner',
      B: 'How many trees are in the forest',
      Hb: 'The same total risk read from the group tree b puts the person in, counting leavers and people still here',
    },
    substituted: (o) => `\\text{ordering right} = ${tex(o.values.method, 1)}\\%`,
  },
  howToUse: {
    inputs: ['A time for each person and a 1/0 flag for leaving (0 = still here or lost track of)', 'Several columns known at the start, such as plan, age, region and early usage', 'At least 300 people, and more when you have many columns'],
    steps: [
      'Turn categories into numbers and fill or remove gaps in the columns.',
      'Hold back part of the people, fit the forest on the rest, and score the held-back people.',
      'Compare how well it orders who leaves first against a plain Cox model on the same held-back people.',
      'Use the risk scores to rank who to contact first, and read which columns matter most.',
    ],
  },
  keyMetrics: [
    { name: 'Concordance on held-back people', range: '0 to 1', meaning: 'How well the forest puts people in order of who leaves first. Below 0.5 is worse than a coin toss. 0.5 is a coin toss, and a rough guide is that 0.7 is decent.' },
    { name: 'Risk score', range: '0 or more', meaning: 'The forest\'s total risk of leaving by a chosen time. Use it to rank people, not as an exact chance.' },
    { name: 'Gain over a plain Cox model', range: 'negative to positive, in points', meaning: 'How much better the forest orders people. Near zero means the effects are close to a straight line.' },
  ],
  benefits: [
    'Finds curved effects and interactions without you naming them.',
    'Handles people you lost track of.',
    'Needs little tuning and rarely breaks the way one big tree does.',
    'Does not assume the risk keeps the same ratio over time.',
  ],
  interpretingResults: {
    rules: closerSurvRules(
      'the forest orders people clearly better than a straight-line Cox model, so the effects are curved or tangled',
      'the straight-line Cox model orders people clearly better, so the forest is overfitting or has too few people',
      'both order people about equally, so use the Cox model, which you can read',
    ),
    answerTheQuestion: 'Use the forest when it orders held-back people better than a plain Cox model by a clear margin. Otherwise the simpler model does as well and is easier to explain.',
    nextAction: 'Always test on people the forest has not seen. Check that predicted risks are not far from what happened. If you need a ratio per factor for a report, keep the Cox model next to it.',
  },
  watchOutFor: [
    'It gives you a ranking and a risk curve, not a "how much" for each factor. It is hard to explain to a non-expert.',
    'It can look great on the people it trained on and poor on new ones. Always score held-back people.',
    'It cannot predict beyond the longest time in your data. Beyond that it repeats the last pattern it saw.',
    'Columns with many categories or many distinct values can crowd out columns that matter.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from lifelines import CoxPHFitter
from lifelines.utils import concordance_index
from sklearn.tree import DecisionTreeRegressor

rng = np.random.default_rng(42)
n = 1200
X = rng.normal(size=(n, 3))
risk = 0.3 * X[:, 0] + 1.0 * (X[:, 1] ** 2 - 1)           # a bent effect a straight line misses
life = rng.exponential(1 / (0.08 * np.exp(risk)))
watch = rng.uniform(6, 30, n)
t, d = np.minimum(life, watch), (life <= watch).astype(int)
tr, te = np.arange(n) < 800, np.arange(n) >= 800

grid = np.linspace(1, 24, 24)
def leaf_hazard(times, events):                           # Nelson-Aalen on the people in one leaf
    h = np.zeros(len(grid))
    for k, g in enumerate(grid):
        at_risk = (times >= g - 1).sum()
        h[k] = (events[(times >= g - 1) & (times < g)].sum() / at_risk) if at_risk else 0
    return np.cumsum(h)

# Simplified: trees split on the squared error of time (scikit-survival splits on the log-rank test); the averaging step is the same.
trees = []
for b in range(60):                                       # B trees, each on a bootstrap sample
    idx = rng.choice(np.flatnonzero(tr), tr.sum())
    tree = DecisionTreeRegressor(min_samples_leaf=15, max_features=2, random_state=b).fit(X[idx], t[idx])
    leaves = tree.apply(X[idx])
    trees.append((tree, {l: leaf_hazard(t[idx][leaves == l], d[idx][leaves == l]) for l in np.unique(leaves)}))

def cum_hazard(Xnew):                                     # average of the trees' cumulative hazards
    return np.mean([[tab[l] for l in tree.apply(Xnew)] for tree, tab in trees], axis=0)
score = cum_hazard(X[te])[:, -1]                          # higher = leaves sooner

df = pd.DataFrame(X, columns=["a", "b", "c"]).assign(t=t, d=d)
cox = CoxPHFitter().fit(df[tr], "t", "d")
print(f"forest: {concordance_index(t[te], -score, d[te]):.3f}")
print(f"Cox   : {concordance_index(t[te], -cox.predict_partial_hazard(df[te]), d[te]):.3f}")
`,
    packages: ['numpy', 'pandas', 'lifelines', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which subscribers are most likely to leave in the next 90 days, given plan, age and early usage?',
      whatTheyDid: 'An analyst fits the forest on last year\'s subscribers, scores this year\'s, and gives the retention team a ranked list. They check that the top tenth of the list loses far more people than the rest.',
    },
    {
      kind: 'typical',
      question: 'When will each machine in a fleet need servicing?',
      whatTheyDid: 'The team fits the forest on past service records, with sensor readings as columns, and schedules visits in the order of predicted risk.',
    },
  ],
  keyPaper: { title: 'Random survival forests', authors: 'Hemant Ishwaran, Udaya B. Kogalur, Eugene H. Blackstone and Michael S. Lauer', year: 2008, url: 'https://arxiv.org/abs/0811.1645' },
  repos: [
    { fullName: 'sebp/scikit-survival', role: 'implements', module: 'sksurv.ensemble.RandomSurvivalForest' },
  ],
  fitsWhen: [
    'The factors behind leaving look curved or interact, and a straight-line model misses them.',
    'You have hundreds of people and several columns.',
    'Some people have not left yet or dropped out of view, and you care more about ranking than about a ratio per factor.',
  ],
  assumptions: [
    { text: 'You have at least 300 people.', check: 'min-rows' },
    { text: 'Few values are missing in the columns you use.', check: 'few-missing' },
    { text: 'Your held-back people look like the people you will score later.' },
  ],
  alternatives: [
    { id: 'cox-ph', pickWhen: 'When you want a readable ratio for each factor, or you have only a few hundred people.' },
    { id: 'deepsurv', pickWhen: 'When you have thousands of rows and want a neural model for tangled effects.' },
    { id: 'xgboost-aft', pickWhen: 'When you want a predicted wait in months from a tuned boosted-tree model.' },
  ],
  cues: { tool: 'scikit-survival: sksurv.ensemble.RandomSurvivalForest, with an event flag and a time column.' },
  sandbox: {
    kind: 'random-survival-forest', mode: 'illustrative', headline: 'closer',
    prep: [
      'Turn categories into numbers and fill or remove gaps.',
      'Hold back part of the people to test the forest on rows it has not seen.',
      'Fit a plain Cox model on the same people so you have something to compare against.',
    ],
    params: [
      nSlider(60, 300, 200),
      { key: 'bend', label: 'How tangled the effects are', min: 0, max: 3, step: 0.1, default: 1.5,
        meaning: 'How curved or interacting the effects are. 0 means a straight line is enough.', fromData: 'Plot leaving rate against a key factor. The more it bends, the higher this value.' },
      lostSlider(0.2),
      { key: 'cols', label: 'Number of other columns', min: 1, max: 100, step: 1, default: 10,
        meaning: 'How many other columns the forest gets.', fromData: 'Count the columns in your table that could plausibly affect leaving.' },
      { key: 'trees', label: 'Number of trees', min: 10, max: 500, step: 10, default: 100,
        meaning: 'How many trees you average.', fromData: 'You choose this. More trees give steadier results, with little gain past a few hundred.' },
    ],
    labels: { closer: 'Ordering gain over a straight-line Cox (points)', plain: 'Straight-line Cox ordering right (%)', method: 'Forest ordering right (%)', best: 'Best possible ordering (%)' },
    // Illustrative: the forest's ordering is a made-up blend toward the best possible, helped by more people and more trees,
    // hurt by lost people and many columns. The straight-line Cox score and the best possible ordering are exact.
    compute: (p, rng) => rankIllustrate(p, rng, (q) => 0.9 * (1 - Math.exp(-q.n / 90)) * (1 - Math.exp(-q.trees / 40)) * (1 - 0.35 * q.lost) * (1 - 0.2 * (q.cols / 100))),
  },
};
export default detail;
