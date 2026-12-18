import type { MethodDetail } from '../../types';
import { gainRules, limeRun, noiseSlider, rowsSlider, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'lime',
  analogy: 'A model is a winding mountain road. Over the whole road no straight line fits. But on a short stretch around your car, a straight line is a good picture of the road. LIME looks at lookalike cases close to yours and draws that short straight line, so you can read which way each input pushes.',
  formula: {
    latex: '\\sym{g}{g^{*}} = \\arg\\min_{g \\in G}\\ \\sum_{z} \\sym{pi}{\\pi_x(z)}\\,\\bigl(f(z) - g(z)\\bigr)^2 + \\Omega(g)',
    symbols: {
      g: 'The simple model (a short linear model) that LIME fits around one row',
      pi: 'A weight that is large for lookalike rows close to the row you explain and small for far ones',
    },
    substituted: (o) => `\\text{one global slope explains } ${tex(o.values.baseline, 0)}\\%\\text{; LIME about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A trained model that gives a prediction for any row', 'The training data, so LIME knows what typical values look like', 'The one row (or text, or image) you want explained'],
    steps: [
      'Pick the row to explain and the number of inputs to show, usually 3 to 10.',
      'LIME makes many lookalike rows by changing the inputs a little, and asks the model what it predicts for each.',
      'It fits a simple weighted model to those answers, giving more weight to rows close to yours.',
      'Read the weights of the simple model as the pushes on this one prediction, and run LIME twice to check that the answer is stable.',
    ],
  },
  keyMetrics: [
    { name: 'Weight of an input', range: 'in the units of the prediction', meaning: 'How much the simple model says the input pushes this prediction. It holds only near this row.' },
    { name: 'Local fit (R-squared)', range: '0 to 1', meaning: 'How well the simple model matches the real model near the row. A low value means the explanation is not reliable.' },
    { name: 'Stability across runs', range: '0 to 100%', meaning: 'Whether repeated runs give the same top inputs. Random lookalike rows can change the answer.' },
  ],
  benefits: [
    'It works on any model, including text and image models.',
    'The explanation is a short list of inputs and weights that anyone can read.',
    'It is easy to start with, as it needs only the model\'s predict function.',
  ],
  interpretingResults: {
    rules: gainRules('LIME explains far more of the local behaviour than one global slope', 'one global slope already explains most of the model, so a local explanation adds little'),
    answerTheQuestion: 'LIME says what pushes this one prediction in this small neighbourhood. It does not say what the model does everywhere.',
    nextAction: 'Run it three times on the same row. If the top inputs change, widen the sample or use SHAP, which is more stable.',
  },
  fitsWhen: [
    'Your model is text or image based, or has no special explainer.',
    'You want a short list of inputs and weights anyone can read.',
    'You only have the model\'s predict function.',
  ],
  assumptions: [
    { text: 'Use at least about 100 rows of training data, so LIME knows typical values.' },
    { text: 'Fix the random seed and run it twice: results change from run to run.' },
    { text: 'The explanation holds only near the one row you picked.' },
  ],
  alternatives: [
    { id: 'shap', pickWhen: 'When you need weights that add up exactly to the prediction.' },
    { id: 'counterfactual-explanations', pickWhen: 'When you want to know what to change, not which inputs mattered.' },
  ],
  watchOutFor: [
    'Results change from run to run, because the lookalike rows are random. Fix the random seed and check stability.',
    'The explanation holds only near the row. A wide neighbourhood stretches a straight line over a curve.',
    'Lookalike rows can be unrealistic, such as a person aged 5 with 20 years of work history.',
    'It does not guarantee that weights add up to the prediction, unlike SHAP.',
  ],
  python: {
    snippet: `import numpy as np
from lime.lime_tabular import LimeTabularExplainer
from sklearn.ensemble import GradientBoostingRegressor

rng = np.random.default_rng(42)
X = rng.normal(size=(300, 3))
y = 2 * X[:, 0] + X[:, 1] * X[:, 2] + rng.normal(0, 0.3, 300)
model = GradientBoostingRegressor(random_state=42).fit(X, y)

explainer = LimeTabularExplainer(X, feature_names=["input 0", "input 1", "input 2"], mode="regression", random_state=42)
explanation = explainer.explain_instance(X[0], model.predict, num_features=3)

for name, weight in explanation.as_list():
    print(f"{name}: {weight:+.2f}")
print("prediction:", round(float(model.predict(X[:1])[0]), 2))
`,
    packages: ['numpy', 'lime', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Washington', year: 2016,
      question: 'Should a user trust the prediction of a text or image classifier?',
      whatTheyDid: 'Ribeiro, Singh and Guestrin introduced LIME, which fits a simple model locally around one prediction. They tested it with simulated and human subjects on deciding whether to trust a prediction, choosing between models and improving a classifier.',
      sourceTitle: '"Why Should I Trust You?": Explaining the Predictions of Any Classifier (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1602.04938',
    },
    {
      kind: 'typical',
      question: 'Why did the model flag this one customer as likely to leave, so that an account manager can act?',
      whatTheyDid: 'An analyst runs LIME on the flagged customer. It shows that "no login in 40 days" and "two support tickets this month" push the score up, while "annual plan" pushes it down. The account manager calls about the tickets and checks whether the explanation matches what they know.',
    },
  ],
  repos: [
    { fullName: 'marcotcr/lime', role: 'implements', module: 'lime.lime_tabular.LimeTabularExplainer' },
  ],
  sandbox: {
    prep: ['Remove duplicate rows and fix missing inputs.', 'Fix the random seed so results repeat.', 'Choose the one row to explain.'],
    sliderHelp: {
      width: { meaning: 'How far from your row the lookalike rows may stray.', fromData: 'Pick it as a share of each input column\'s typical range; smaller keeps the explanation local.' },
      inter: { meaning: 'How much one input\'s effect depends on the value of another.', fromData: 'Check whether the effect of one input column changes across the values of another.' },
    },
    kind: 'lime', mode: 'illustrative', headline: 'gain',
    params: [
      slider('width', 'How wide the neighbourhood is (0 = tight)', 0.1, 1, 0.1, 0.3),
      slider('inter', 'How much the inputs interact', 0, 1, 0.1, 0.5),
      noiseSlider(0.5),
      rowsSlider(150),
    ],
    labels: { gain: 'Extra model behaviour explained vs one global slope (points)', baseline: 'One global slope explains (%)', methodScore: 'LIME explains (%)' },
    // Illustrative: what one global slope explains is exact on the simulated rows. How much more LIME explains is a made-up weight that falls as the neighbourhood widens.
    compute: limeRun,
  },
};
export default detail;
