import type { MethodDetail } from '../../types';
import { aleRun, gainRules, noiseSlider, rowsSlider, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'ale-plots',
  analogy: 'To see what height does to a basketball player\'s score, you could pretend every player is 2.1 metres tall and then 1.6 metres tall. But a 1.6 metre centre does not exist, and the model has never seen one. ALE instead compares real players who are close in height and adds up the small differences. It only asks the model about people who could be real.',
  formula: {
    latex: '\\hat f_{j}(\\sym{x}{x}) = \\sum_{k=1}^{k(x)} \\frac{1}{\\sym{n}{n_j(k)}} \\sum_{i:\\,x_{i,j} \\in N_j(k)} \\Bigl[ f(\\sym{z}{z_{k,j}}, x_{i,\\setminus j}) - f(z_{k-1,j}, x_{i,\\setminus j}) \\Bigr]',
    symbols: {
      x: 'The value of the input you plot, on the horizontal axis',
      n: 'The number of real rows in slice k of the input\'s range',
      z: 'The edges of the slices. For each real row in a slice, the model is asked about the two edges and the differences are averaged',
    },
    substituted: (o) => `\\text{naive slope scores } ${tex(o.values.baseline, 0)}\\%\\text{ for accuracy; ALE about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A trained model and the data it was trained on', 'The input you want to study', 'A number of slices for the input, usually 10 to 40'],
    steps: [
      'Split the range of the input into slices that hold equal numbers of real rows.',
      'For each slice, take its real rows, move each one to the slice\'s lower and upper edge, and record the change in the model\'s answer.',
      'Average those changes in each slice and add them up from left to right to draw the curve, then centre it so that the average effect is zero.',
      'Read the curve: a rising line means higher values raise the prediction, and a flat line means the input has no effect.',
    ],
  },
  keyMetrics: [
    { name: 'ALE value', range: 'in the units of the prediction, centred on 0', meaning: 'The effect of the input at that value, compared with the average. Above 0 raises the prediction.' },
    { name: 'Rows per slice', range: '1 or more', meaning: 'The number of real rows behind each point. Slices with very few rows are noisy.' },
    { name: 'Range of the curve', range: 'max minus min', meaning: 'How much the input can move the prediction. A small range means a minor input.' },
  ],
  benefits: [
    'It stays reliable when inputs are linked, where partial dependence plots can show effects for rows that cannot exist.',
    'It is faster than partial dependence plots, as it only asks the model about nearby values.',
    'The chart is easy for managers to read: one line per input.',
  ],
  interpretingResults: {
    rules: gainRules('ALE finds the true effect far better than the naive slope', 'the naive slope is already close to the true effect, so the inputs are barely linked'),
    answerTheQuestion: 'The curve shows how the model\'s answer changes as this one input goes up, among rows that look real. It shows the model\'s behaviour, not a cause in the world.',
    nextAction: 'Plot the curves for the top inputs and check each against what you know. A curve that looks wrong often shows a data problem.',
  },
  fitsWhen: [
    'Your inputs are linked to each other.',
    'You want a chart managers can read: one line per input.',
    'You need something faster than partial dependence plots.',
  ],
  assumptions: [
    { text: 'Give each slice at least about 20 real rows, so 10 slices need about 200 rows.' },
    { text: 'It shows an average effect: some people may be pushed up and others down.' },
    { text: 'It covers one input at a time; interactions need a two-input plot.' },
  ],
  alternatives: [
    { id: 'shap', pickWhen: 'When you want to explain a single prediction, not the overall effect of one input.' },
    { id: 'counterfactual-explanations', pickWhen: 'When you want to know what change would flip one answer.' },
  ],
  watchOutFor: [
    'Slices with few rows give a jumpy curve. Use fewer slices, or show how many rows each slice has.',
    'It shows an average. An input can push some people up and others down, and the average hides this.',
    'It is a main effect of one input. Interactions need a two-input ALE plot.',
    'Very strongly linked inputs still make the curve hard to interpret.',
  ],
  python: {
    snippet: `import numpy as np
from alibi.explainers import ALE
from sklearn.ensemble import GradientBoostingRegressor

rng = np.random.default_rng(42)
x1 = rng.normal(size=500)
x2 = 0.8 * x1 + 0.6 * rng.normal(size=500)           # input 2 is linked to input 1
X = np.column_stack([x1, x2])
y = 1.0 * x1 + 1.0 * x2 + rng.normal(0, 0.3, 500)
model = GradientBoostingRegressor(random_state=42).fit(X, y)

ale = ALE(model.predict, feature_names=["input 1", "input 2"], target_names=["prediction"])
explanation = ale.explain(X)

curve = explanation.ale_values[0].ravel()             # the ALE curve for input 1
grid = explanation.feature_values[0]
print("effect of input 1 across its range:", round(float(curve.max() - curve.min()), 2))
print("lowest slice:", round(float(grid[0]), 2), "->", round(float(curve[0]), 2))
print("highest slice:", round(float(grid[-1]), 2), "->", round(float(curve[-1]), 2))
`,
    packages: ['numpy', 'alibi', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Northwestern University', year: 2016,
      question: 'How do weather and time of day affect hourly bike rentals in a model too complex to read directly?',
      whatTheyDid: 'Apley and Zhu fitted a black-box model to two years of hourly Capital Bikeshare rental counts with weather and seasonal data, and used ALE plots to show each predictor effect.',
      sourceTitle: 'Visualizing the Effects of Predictor Variables in Black Box Supervised Learning Models (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1612.08468',
    },
    {
      kind: 'typical',
      question: 'How does our price model change its answer as house size goes up, when size and number of rooms move together?',
      whatTheyDid: 'An analyst draws an ALE curve for house size. Because size and rooms are linked, a plain partial dependence plot would ask about huge one-room houses. The ALE curve only compares real houses of similar size and shows a steady rise that levels off for very large houses.',
    },
  ],
  repos: [
    { fullName: 'SeldonIO/alibi', role: 'implements', module: 'alibi.explainers.ALE' },
    { fullName: 'blent-ai/ALEPython', role: 'implements', module: 'alepython.ale_plot' },
  ],
  keyPaper: {
    title: 'Visualizing the Effects of Predictor Variables in Black Box Supervised Learning Models',
    authors: 'Daniel W. Apley et al.',
    year: 2016,
    url: 'https://arxiv.org/abs/1612.08468',
  },
  sandbox: {
    prep: ['Remove duplicate rows and fix missing inputs.', 'Count the rows that fall in each slice of the input.', 'Use the same data the model was trained on.'],
    sliderHelp: {
      corr: { meaning: 'How closely the two inputs move together in your rows.', fromData: 'Work out the correlation between the two input columns in your table.' },
      effect2: { meaning: 'How strongly the second input changes the answer.', fromData: 'Compare the average answer across low and high values of the second input column.' },
    },
    kind: 'ale-plots', mode: 'illustrative', headline: 'gain',
    params: [
      slider('corr', 'How linked the two inputs are', 0, 0.9, 0.1, 0.6),
      slider('effect2', 'Effect of the second input on the answer', 0, 2, 0.25, 1),
      noiseSlider(0.5),
      rowsSlider(150),
    ],
    labels: { gain: 'Accuracy gain over the naive slope (points)', baseline: 'Naive slope: accuracy of the effect (%)', methodScore: 'ALE: accuracy of the effect (%)' },
    // Illustrative: the naive slope and its distance from the true effect of 1 are exact on the simulated rows. How accurate ALE gets is a made-up weight.
    compute: aleRun,
  },
};
export default detail;
