import type { MethodDetail } from '../../types';
import { counterfactualRun, gainRules, noiseSlider, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'counterfactual-explanations',
  analogy: 'A friend is told "no" for a loan. The most useful reply is not a list of scores, it is "if your savings were $2,000 higher and your debt $500 lower, the answer would be yes". A counterfactual explanation is that reply: the smallest change to the facts that would turn the answer around.',
  formula: {
    latex: '\\sym{c}{c^{*}} = \\arg\\min_{c}\\ \\Bigl[\\ \\text{loss}\\bigl(\\sym{f}{f(c)},\\ y^{\\text{want}}\\bigr) + \\lambda_1\\,\\text{dist}(c, \\sym{x}{x}) - \\lambda_2\\,\\text{diversity}(c_1,\\dots,c_k)\\ \\Bigr]',
    symbols: {
      c: 'A what-if row: a changed version of the case that the model would answer differently',
      f: 'The model\'s prediction for the what-if row',
      x: 'The original case, such as the declined applicant',
    },
    substituted: (o) => `\\text{one change flips } ${tex(o.values.baseline, 0)}\\%\\text{ of refusals; a search about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A trained classifier and the data it was trained on', 'The case to explain and the answer you want instead, such as "approved"', 'Which inputs a person can really change, and by how much (income can rise, age cannot fall)'],
    steps: [
      'Mark each input as changeable, fixed or limited to a range. Never let the search change age, gender or other fixed facts.',
      'Ask the library for several what-if rows (3 to 5), so the person gets real choices and not one answer.',
      'Check that each what-if row is realistic and that the model really flips the answer on it.',
      'Show the person the changes in plain words, ordered from the easiest to the hardest.',
    ],
  },
  keyMetrics: [
    { name: 'Validity', range: '0 to 100%', meaning: 'The share of what-if rows that really change the answer. It should be close to 100%.' },
    { name: 'Proximity', range: 'distance', meaning: 'How far the what-if row is from the original case. Smaller means less to change.' },
    { name: 'Diversity', range: '0 or more', meaning: 'How different the what-if rows are from each other. More variety gives the person more real options.' },
  ],
  benefits: [
    'It tells a person what to do, which a score or a list of weights does not.',
    'It supports "right to explanation" rules: it explains a decision with a concrete alternative.',
    'It works on any model, because it only asks the model for predictions.',
    'Several options respect the fact that people have different constraints.',
  ],
  interpretingResults: {
    rules: gainRules('a search over several inputs finds a way to flip far more refusals than changing one input', 'changing a single input already flips most refusals, so a simple rule would do'),
    answerTheQuestion: 'A counterfactual shows the smallest realistic change that would turn the answer around. It describes the model\'s rule, so acting on it does not guarantee the real outcome.',
    nextAction: 'Review the what-if rows with an expert before you show them to customers, and remove any that ask for a change that is unrealistic or unfair.',
  },
  fitsWhen: [
    'You must tell a person what to do to change the decision.',
    'Your model can be any type, because only its predictions are needed.',
    'People face different limits and need several options.',
  ],
  assumptions: [
    { text: 'Use at least about 200 rows of training data, so what-if rows look like real people.' },
    { text: 'You mark which inputs a person can change, and by how much.' },
    { text: 'The model\'s rule is not the world\'s rule: a flip in the model may not change real risk.' },
  ],
  alternatives: [
    { id: 'shap', pickWhen: 'When you want to know which inputs drove the answer, not what to change.' },
    { id: 'lime', pickWhen: 'When you want a short local explanation of one answer.' },
  ],
  watchOutFor: [
    'The model\'s rule is not the world\'s rule. Raising income may flip the model, but it may not make the person a better borrower.',
    'The easiest change in the model can be an input that is unfair or impossible to move. Fix the limits first.',
    'What-if rows can sit in odd corners the model has not seen. Check that they look like real people.',
    'Models change. A what-if that works today may not work after the next retrain.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
import dice_ml
from sklearn.ensemble import RandomForestClassifier

rng = np.random.default_rng(42)
df = pd.DataFrame({"income": rng.normal(50, 15, 400), "debt": rng.normal(20, 8, 400)})
df["approved"] = (df["income"] - 1.5 * df["debt"] + rng.normal(0, 5, 400) > 22).astype(int)

model = RandomForestClassifier(random_state=42).fit(df[["income", "debt"]], df["approved"])

data = dice_ml.Data(dataframe=df, continuous_features=["income", "debt"], outcome_name="approved")
wrapped = dice_ml.Model(model=model, backend="sklearn")
explainer = dice_ml.Dice(data, wrapped, method="random")

refused = df[df["approved"] == 0].drop(columns="approved").head(1)
result = explainer.generate_counterfactuals(refused, total_CFs=3, desired_class="opposite")
result.visualize_as_dataframe(show_only_changes=True)
`,
    packages: ['numpy', 'pandas', 'dice-ml', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Accenture Labs', year: 2018,
      question: 'What is the smallest change that would turn a rejected loan application into an approved one?',
      whatTheyDid: 'Accenture Labs predicted credit applications with interchangeable black-box classifiers and explained single predictions with counterfactuals, testing on the HELOC loan applications dataset.',
      sourceTitle: 'Interpretable Credit Application Predictions With Counterfactual Explanations (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1811.05245',
    },
    {
      kind: 'typical',
      question: 'A loan applicant was declined. What would they need to change to be approved?',
      whatTheyDid: 'A lender runs a counterfactual search on the declined case, allowing changes only to savings, debt and loan amount. The tool returns three options, such as "cut the loan by $3,000" or "lower credit-card debt by $1,200". An agent reviews them and shares the realistic ones with the applicant.',
    },
  ],
  repos: [
    { fullName: 'interpretml/DiCE', role: 'implements', module: 'dice_ml.Dice' },
  ],
  keyPaper: {
    title: 'Explaining Machine Learning Classifiers through Diverse Counterfactual Explanations',
    authors: 'Ramaravind Kommiya Mothilal et al.',
    year: 2019,
    url: 'https://arxiv.org/abs/1905.07697',
  },
  sandbox: {
    prep: ['Mark each input as changeable, fixed or limited to a range.', 'Remove duplicate rows and fix missing inputs.', 'Keep what-if values inside the range seen in your data.'],
    sliderHelp: {
      rows: { meaning: 'How many applicants the model was run on.', fromData: 'Count the rows in your table after removing duplicates.' },
      strict: { meaning: 'How high the bar is for a favourable answer.', fromData: 'Count the refused rows and divide by all rows: a higher refusal share means a stricter rule.' },
      range: { meaning: 'The largest change one input may make, in typical steps of that input.', fromData: 'Take the typical spread of the input column and decide how many steps a person can move.' },
    },
    kind: 'counterfactual-explanations', mode: 'illustrative', headline: 'gain',
    params: [
      slider('rows', 'Applicants in the sample', 100, 400, 100, 200),
      slider('strict', 'How strict the approval rule is', 0, 2, 0.25, 1),
      slider('range', 'How far one input may move (in standard deviations)', 0, 3, 0.5, 1),
      noiseSlider(0.5),
    ],
    labels: { gain: 'Extra refusals flipped vs one change (points)', baseline: 'Refusals flipped by one change (%)', methodScore: 'Refusals flipped by a counterfactual search (%)' },
    // Illustrative: the share of refusals that one best single change would flip is counted on the simulated applicants. How many more a multi-input search flips is a made-up weight.
    compute: counterfactualRun,
  },
};
export default detail;
