import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, rowsSlider, shapRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'shap',
  analogy: 'A model says this customer has a 72% chance to leave, and the average customer has 30%. Where does the extra 42 points come from? SHAP shares those points out among the inputs, like splitting a restaurant bill fairly by what each person ordered.',
  formula: {
    latex: '\\sym{f}{f(x)} = \\sym{base}{\\phi_0} + \\sum_{j=1}^{M} \\sym{phi}{\\phi_j}, \\qquad \\phi_j = \\sum_{S \\subseteq F \\setminus \\{j\\}} \\frac{|S|!\\,(M-|S|-1)!}{M!}\\,\\bigl[f_{S \\cup \\{j\\}} - f_S\\bigr]',
    symbols: {
      f: 'The model\'s prediction for one row',
      base: 'The average prediction over your data: where every explanation starts',
      phi: 'The push that input j gave to this prediction, up or down from the average',
    },
    substituted: (o) => `\\text{one global slope explains } ${tex(o.values.baseline, 0)}\\%\\text{; SHAP about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A trained model that predicts a number or a probability', 'A sample of rows to explain, and a background sample of typical rows', 'Inputs in a form people can name, such as "months since last order"'],
    steps: [
      'Train and check your model first. SHAP explains the model, whether or not it is right.',
      'Choose an explainer: the tree explainer for tree models, or the general one for any model.',
      'Compute SHAP values for the rows you want explained, and check that base value plus the values equals the prediction.',
      'Show one row as a waterfall of pushes up and down, and many rows as a summary chart of which inputs matter most.',
    ],
  },
  keyMetrics: [
    { name: 'SHAP value of an input for a row', range: 'in the units of the prediction', meaning: 'How far that input pushed this prediction above or below the average. Positive pushes it up.' },
    { name: 'Mean absolute SHAP value', range: '0 or more', meaning: 'The average size of an input\'s push across rows. Use it to rank which inputs matter most overall.' },
    { name: 'Base value', range: 'the average prediction', meaning: 'Where every explanation starts. SHAP values add up from here to the final prediction.' },
  ],
  benefits: [
    'The pushes add up exactly to the prediction, which makes each explanation easy to check.',
    'It explains one row and, by averaging, the whole model with the same method.',
    'It works with almost any model and is fast for tree models.',
    'The mathematics is the fair-share rule from game theory, so the result is easy to defend.',
  ],
  interpretingResults: {
    rules: gainRules('SHAP explains far more of what the model does than one global slope', 'one global slope already explains most of the model, so a simple coefficient may be enough'),
    answerTheQuestion: 'SHAP says which inputs pushed this prediction up or down and by how much. It describes how the model behaves, not how the world works.',
    nextAction: 'Look at the three largest pushes for a few surprising rows. If they make business sense, the model is likely sound. If not, check your data for leaks.',
  },
  fitsWhen: [
    'You need each explanation to add up exactly to the prediction.',
    'You want one method for single rows and for the whole model.',
    'Your model is a tree model or another type SHAP supports.',
  ],
  assumptions: [
    { text: 'Use at least about 100 rows, plus a background sample of typical rows.' },
    { text: 'Inputs have names people recognise, such as months since last order.' },
    { text: 'The model is trained and checked first: SHAP explains it whether or not it is right.' },
  ],
  alternatives: [
    { id: 'lime', pickWhen: 'When your model has no fast explainer and you only need a rough local view.' },
    { id: 'ale-plots', pickWhen: 'When you want the overall effect of one input, not a single prediction.' },
    { id: 'counterfactual-explanations', pickWhen: 'When you want to know what to change, not what drove the answer.' },
  ],
  watchOutFor: [
    'It explains the model, not reality. A strong push from an input does not mean changing that input would change the outcome.',
    'Linked inputs share credit in ways that are hard to read. Group closely related inputs.',
    'The result depends on the background sample you choose. Use rows that look like real data.',
    'Explanations from the general explainer can be slow for large data. Use the tree explainer when you can.',
  ],
  python: {
    snippet: `import numpy as np
import shap
from sklearn.ensemble import GradientBoostingRegressor

rng = np.random.default_rng(42)
X = rng.normal(size=(300, 3))
y = 2 * X[:, 0] + X[:, 1] * X[:, 2] + rng.normal(0, 0.3, 300)   # input 1 and 2 interact

model = GradientBoostingRegressor(random_state=42).fit(X, y)
explainer = shap.Explainer(model)
values = explainer(X[:1])                                       # explain the first row

print("average prediction:", round(float(values.base_values[0]), 2))
for name, v in zip(["input 0", "input 1", "input 2"], values.values[0]):
    print(f"{name}: pushes the prediction by {v:+.2f}")
print("prediction:", round(float(model.predict(X[:1])[0]), 2))
`,
    packages: ['numpy', 'shap', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Washington', year: 2018,
      question: 'Which patient and surgery factors drive the predicted risk of low blood oxygen during anaesthesia?',
      whatTheyDid: 'Lundberg and colleagues built a model predicting near-term hypoxaemia during surgery and used Shapley values to show how much each feature pushed an individual risk estimate up or down.',
      sourceTitle: 'Explainable machine-learning predictions for the prevention of hypoxaemia during surgery (Nature BME, PMC)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6467492/',
    },
    {
      kind: 'typical',
      question: 'Why did a payment-routing model send less traffic down one route every Tuesday?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'shap/shap', role: 'implements', module: 'shap.Explainer' },
  ],
  sandbox: {
    prep: ['Remove duplicate rows and fix missing inputs.', 'Pick a background sample of typical rows.', 'Give each input a name people recognise.'],
    sliderHelp: {
      inter: { meaning: 'How much one input\'s effect depends on the value of another.', fromData: 'Check whether the effect of one input column changes across the values of another.' },
      corr: { meaning: 'How closely the two inputs move together in your rows.', fromData: 'Work out the correlation between the two input columns in your table.' },
    },
    kind: 'shap', mode: 'illustrative', headline: 'gain',
    params: [
      slider('inter', 'How much the inputs interact', 0, 1, 0.1, 0.5),
      slider('corr', 'How linked the two inputs are', 0, 0.9, 0.1, 0.3),
      noiseSlider(0.5),
      rowsSlider(150),
    ],
    labels: { gain: 'Extra model behaviour explained vs one global slope (points)', baseline: 'One global slope explains (%)', methodScore: 'SHAP explains (%)' },
    // Illustrative: what one global slope explains is exact on the simulated rows. How much more SHAP explains is a made-up weight that grows with interaction.
    compute: shapRun,
  },
};
export default detail;
