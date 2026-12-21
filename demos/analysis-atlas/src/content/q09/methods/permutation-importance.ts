import type { MethodDetail, Outputs, Params, Rng, VerdictRule } from '../../types';
import { fitLinear, partialDependence, permutationImportance, predictLinear, r2Score, shuffled } from '../../../lib/stats/rb6b';
import { tex } from '../sim';

const N_SHUFFLES = 20;
const pts = (v: number) => 100 * v;

/** Simulated table: input 1, input 2 (linked to input 1), input 3 (no effect). A straight line is fitted on 60% of rows and scored on the other 40%. */
function permRun(p: Params, rng: Rng): Outputs {
  const n = Math.round(p.rows), nTrain = Math.round(0.6 * n), s = Math.sqrt(1 - p.corr * p.corr);
  const X: number[][] = [], y: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = rng.normal(), b = p.corr * a + s * rng.normal(), c = rng.normal();
    X.push([a, b, c]);
    y.push(p.effect1 * a + p.effect2 * b + p.noise * rng.normal());
  }
  const m = fitLinear(X.slice(0, nTrain), y.slice(0, nTrain));
  const Xt = X.slice(nTrain), yt = y.slice(nTrain);
  const perms = Array.from({ length: N_SHUFFLES }, () => shuffled(Xt.length, () => rng.next()));
  const f = (cols: number[]) => pts(permutationImportance(m, Xt, yt, cols, perms));
  const imp1 = f([0]), imp2 = f([1]), imp3 = f([2]), impPair = f([0, 1]);
  const pd = partialDependence(m, Xt, 0, [-1, 1]);
  return {
    values: { gap: impPair - imp1 - imp2, imp1, imp2, imp3, impPair, score: pts(r2Score(yt, predictLinear(m, Xt))), pdSlope1: (pd[1] - pd[0]) / 2 },
    chart: { type: 'bars', bars: [
      { label: 'Input 1 shuffled', value: imp1 }, { label: 'Input 2 shuffled', value: imp2 },
      { label: 'Input 3 shuffled', value: imp3 }, { label: 'Inputs 1 and 2 shuffled together', value: impPair },
    ] },
  };
}

const rules: VerdictRule[] = [
  { when: 'as a rough guide, shuffling the two linked inputs together costs at least 20 points more than the two single shuffles added up', metric: 'gap', op: 'gte', value: 20,
    means: 'The two inputs move together and push the outcome the same way. Shuffling them as a pair keeps them in step, so their errors add up. Shuffling one at a time cannot, so the pair costs more than the two singles added up. Read the two as a group, not one by one. With few rows this gap is noisy, so trust it more with a few hundred rows.' },
  { when: 'as a rough guide, the pair costs less than 20 points more than the two singles added up', metric: 'gap', op: 'lt', value: 20,
    means: 'The single-input scores already tell the story here: the pair costs about the same as the two singles added up, or less. That happens when the inputs are not linked or push the outcome in opposite directions. Rank the inputs by them, on rows the model has not seen.' },
];

const detail: MethodDetail = {
  id: 'permutation-importance',
  analogy: 'A chef swears a pinch of saffron makes the dish. To test it, you swap the saffron jar for plain rice at random and let diners taste again. If the scores barely move, saffron did not matter. If they crash, it did. Permutation importance does this to each input column of a model: shuffle it, and see how much the score falls.',
  formula: {
    latex: '\\sym{I}{I_j} = \\sym{s}{s} - \\frac{1}{\\sym{K}{K}} \\sum_{k=1}^{K} s_{k,j} \\qquad \\text{partial dependence: } \\sym{pd}{\\hat f_j}(v) = \\frac{1}{n} \\sum_{i=1}^{n} f(v, x_{i,\\setminus j})',
    symbols: {
      I: 'The importance of input j: how many points of score the model loses when that input is shuffled, on average',
      s: 'The model\'s score (here R-squared) on rows held back from fitting',
      K: 'How many times you shuffle the input. Each shuffle gives a score s for that shuffle',
      pd: 'Partial dependence: the average prediction over all rows when input j is set to the value v for everyone',
    },
    substituted: (o) => `I_1 = ${tex(o.values.imp1, 1)},\\; I_2 = ${tex(o.values.imp2, 1)},\\; \\text{together } ${tex(o.values.impPair, 1)}\\text{ points}`,
  },
  howToUse: {
    inputs: ['A table with one row per case (customer, order, house), an outcome column and the input columns', 'A model already fitted on part of the rows, with the rest held back', 'A score you care about (R-squared, error, accuracy)'],
    steps: [
      'Fit the model on one part of the rows. Score it on rows it has not seen and write that score down.',
      'Shuffle one input column among the held-back rows, so it keeps its values but loses its link to the outcome. Score again.',
      'Repeat the shuffle several times, average the scores, and take the average drop from the first score. That drop is the importance of the input.',
      'Repeat for every input and rank them. For a partial dependence plot, set one input to each value on a grid for all rows and plot the average prediction.',
    ],
  },
  keyMetrics: [
    { name: 'Importance (score drop)', range: '0 or more in practice; can be slightly negative by chance', meaning: 'Points of score lost when the input is shuffled. Near 0 means the model does not use it. It can exceed 100 points of R-squared, because a model can score worse than a flat guess.' },
    { name: 'Spread across shuffles', range: '0 or more', meaning: 'How much the drop changes between shuffles. A large spread means the ranking of close inputs is not settled.' },
    { name: 'Partial dependence curve', range: 'in the units of the prediction', meaning: 'The average prediction as one input moves across its range. A flat line means the model does not respond to it.' },
  ],
  benefits: [
    'It works with any model that can make predictions, not only trees.',
    'It uses the score you already care about, so the ranking is in business terms.',
    'On held-back rows it shows what the model relies on for new cases, not what it memorised.',
    'The partial dependence curve adds the direction: does the answer go up or down as the input rises?',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'The inputs with the biggest score drop are the ones this model relies on most. That says what the model uses, not what causes the outcome in the world.',
    nextAction: 'Rank inputs on held-back rows. Where two inputs move together, shuffle them as one group before you drop either. Then plot the curve for the top inputs.',
  },
  fitsWhen: [
    'You already have a prediction model and want to know which inputs it relies on.',
    'You need a ranking in the model\'s own score, for any type of model.',
    'You have at least 200 rows, one per case, so the held-back part still has enough rows to score.',
  ],
  assumptions: [
    { text: 'The model is good enough on held-back rows. A weak model gives importances that say little about the real world.' },
    { text: 'Shuffled values should be plausible. If inputs move together, a shuffled row can describe a case that cannot exist.' },
    { text: 'One row is one case, and the held-back rows were not used to fit the model.' },
  ],
  alternatives: [
    { id: 'ale-plots', pickWhen: 'When inputs are linked and you want the shape of one input\'s effect without impossible rows.' },
    { id: 'shap', pickWhen: 'When you need the push each input gives to one single prediction.' },
    { id: 'lime', pickWhen: 'When you want a simple local explanation of one prediction.' },
  ],
  cues: {
    tool: 'In scikit-learn, call permutation_importance(model, X_held_back, y_held_back, n_repeats=10, random_state=42). In a spreadsheet, shuffle one column of held-back rows by sorting it on a random column, recompute the model\'s predictions, and compare the error.',
  },
  watchOutFor: [
    'Linked inputs make single shuffles hard to read. In this straight-line sandbox, the pair\'s drop is not the sum of the two single drops. When the inputs move together and push the outcome the same way, shuffling them as a pair keeps them in step, so their errors add up. Single shuffles pair each input with a wrong partner. With opposite effects the pair costs less. In tree models, shuffle one input and the model can lean on its twin, so both look less important than they are. The scikit-learn guide says this can make all linked inputs look unimportant.',
    'Score it on held-back rows, not on the rows used to fit. The scikit-learn guide notes that inputs important on the fitting rows but not on held-back rows can point to overfitting.',
    'Low importance for a poor model proves little. The guide warns that inputs of low importance for a bad model could be very important for a good model.',
    'Partial dependence plots assume an input is independent of the rest. For linked inputs they average over absurd rows, as the guide warns.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.inspection import permutation_importance

rng = np.random.default_rng(42)
n = 400
x1 = rng.normal(size=n)
x2 = 0.9 * x1 + np.sqrt(1 - 0.9**2) * rng.normal(size=n)   # input 2 moves with input 1
x3 = rng.normal(size=n)                                     # input 3 has no effect
X = np.column_stack([x1, x2, x3])
y = 1.5 * x1 + 1.5 * x2 + rng.normal(0, 0.5, n)
Xtr, Xte, ytr, yte = X[:240], X[240:], y[:240], y[240:]     # hold 40% of the rows back
model = LinearRegression().fit(Xtr, ytr)

base = model.score(Xte, yte)                                # R-squared on held-back rows
print("held-back R-squared:", round(base, 3))
r = permutation_importance(model, Xte, yte, n_repeats=30, random_state=42)
for name, m in zip(["input 1", "input 2", "input 3"], r.importances_mean):
    print(name, "score drop:", round(float(m), 3))

# shuffle inputs 1 and 2 together, with the same row order for both
drops = []
for _ in range(30):
    order = rng.permutation(len(yte))
    Xp = Xte.copy()
    Xp[:, :2] = Xte[order][:, :2]
    drops.append(base - model.score(Xp, yte))
print("inputs 1 and 2 together:", round(float(np.mean(drops)), 3))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which of the columns in our churn model does it really use?',
      whatTheyDid: 'An analyst holds back 30% of customers, shuffles each input column in turn, and records how much the model\'s accuracy falls. Contract length and support calls lose the most. Two usage columns that move together each look weak alone, so the analyst shuffles them as one group and finds they matter together.',
    },
    {
      kind: 'typical',
      question: 'Does our sales forecast respond to price, or only to the season?',
      whatTheyDid: 'A planner shuffles the price column and the month column on held-back weeks. The error jumps when month is shuffled and barely moves when price is. A partial dependence curve for price is almost flat, so the model ignores it.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.inspection.permutation_importance' },
    { fullName: 'SeldonIO/alibi', role: 'implements', module: 'alibi.explainers.PermutationImportance' },
  ],
  keyPaper: { title: 'All Models are Wrong, but Many are Useful: Learning a Variable\'s Importance by Studying an Entire Class of Prediction Models Simultaneously', authors: 'Aaron Fisher, Cynthia Rudin, Francesca Dominici', year: 2019, url: 'https://www.jmlr.org/papers/v20/18-760.html' },
  sandbox: {
    prep: ['Split your rows into a fitting part and a held-back part before you fit anything.', 'Fit the model on the fitting part only.', 'Shuffle each input column on the held-back part, several times, and average the drops.'],
    kind: 'permutation-importance', mode: 'real', headline: 'gap',
    params: [
      { key: 'corr', label: 'How linked input 1 and input 2 are', min: 0, max: 0.95, step: 0.05, default: 0.8,
        meaning: 'How closely the two inputs rise and fall together across the rows.',
        fromData: 'Work out the correlation between the two input columns in your table.' },
      { key: 'effect1', label: 'Effect of input 1 on the outcome', min: 0, max: 3, step: 0.25, default: 1.5,
        meaning: 'How many units the outcome moves when input 1 goes up by one typical step.',
        fromData: 'Fit a line of the outcome on both inputs together and read the slope for input 1.' },
      { key: 'effect2', label: 'Effect of input 2 on the outcome', min: 0, max: 3, step: 0.25, default: 1,
        meaning: 'How many units the outcome moves when input 2 goes up by one typical step.',
        fromData: 'Fit a line of the outcome on both inputs together and read the slope for input 2.' },
      { key: 'noise', label: 'How much the outcome varies at random', min: 0, max: 3, step: 0.25, default: 1,
        meaning: 'How much of the outcome no input explains.',
        fromData: 'Fit the model and take the typical size of the gap between actual and predicted outcomes.' },
      { key: 'rows', label: 'Rows in the table', min: 100, max: 400, step: 50, default: 200,
        meaning: 'How many cases the table holds. The sandbox fits on 60% and scores on 40%.',
        fromData: 'Count the rows in your table, after removing duplicates.' },
    ],
    labels: { gap: 'Pair shuffled together minus the two single shuffles (points)', imp1: 'Importance of input 1 (points)', imp2: 'Importance of input 2 (points)', imp3: 'Importance of input 3, which has no effect (points)', impPair: 'Inputs 1 and 2 shuffled together (points)', score: 'Held-back score, R-squared (points)', pdSlope1: 'Partial dependence: prediction change per unit of input 1' },
    compute: permRun,
  },
};
export default detail;
