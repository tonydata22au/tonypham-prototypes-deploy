import type { MethodDetail } from '../../types';
import { closerSurvRules, lostSlider, nSlider, rankIllustrate } from '../sim';

const detail: MethodDetail = {
  id: 'xgboost-aft',
  analogy: 'Think of a panel of hundreds of small rule-of-thumb advisers, each correcting the mistakes of the ones before. Together they predict "how many months will this customer last?". Customers still here when you stop watching are not thrown away: the advisers are told "at least this long", and use that clue.',
  formula: {
    latex: '\\ln \\sym{T}{T} = \\sym{f}{F(x)} + \\sym{s}{\\sigma}\\,\\varepsilon',
    symbols: {
      T: 'How long the person lasts before leaving',
      f: 'The prediction from many boosted trees added together. It can bend and combine factors freely',
      s: 'How spread out the waits are around the prediction. The shape of ε (normal, logistic or extreme) is chosen up front',
    },
  },
  howToUse: {
    inputs: ['For each person, a lower bound and an upper bound on the wait. If they left, both equal the time. If still here, the upper bound is infinite', 'Many factor columns, with gaps allowed', 'A held-back set of people for checking'],
    steps: [
      'Set the lower and upper bounds for each person, with an infinite upper bound for those still here.',
      'Choose the objective "survival:aft", a shape for the spread (normal is a common start), and a scale.',
      'Train with early stopping on held-back people, and tune depth and learning rate a little.',
      'Check ordering and calibration on rows kept back, and compare with a Cox model.',
    ],
  },
  keyMetrics: [
    { name: 'AFT negative log-likelihood', range: 'lower is better', meaning: 'The training score for this model. Use it to compare settings and to stop early.' },
    { name: 'Concordance on held-back people', range: '0.5 to 1', meaning: 'How well predicted waits put people in order. Compare with a plain Cox model.' },
    { name: 'Predicted wait vs seen wait', range: 'months', meaning: 'For people who left, how close the predicted months are to the actual months.' },
  ],
  benefits: [
    'The accuracy and speed teams already trust from XGBoost, applied to waiting times.',
    'Uses people you have not seen finish yet.',
    'Handles gaps, many columns and tangled effects.',
    'Gives a predicted wait in months, not just a risk score.',
  ],
  interpretingResults: {
    rules: closerSurvRules(
      'the boosted-tree model orders people clearly better than a straight-line Cox model, because the true effects bend',
      'the straight-line Cox model orders people better, so the trees are overfitting this table',
      'both order people about equally well, so the simpler Cox model is enough'),
    answerTheQuestion: 'Yes, use it when you have a big table of mixed columns and want the best predicted wait. For a clear "which factor matters and by how much", a Cox model is easier to defend.',
    nextAction: 'Compare it with a Cox model on rows kept back. If it wins, check calibration and explain the drivers with SHAP before using the scores to decide who gets a retention offer.',
  },
  watchOutFor: [
    'You must pick the shape of the spread. A poor choice gives poor predicted waits, even if the ordering is fine.',
    'The scale setting matters. Tune it, rather than leaving the default.',
    'Predictions are single numbers, so by themselves they carry no uncertainty range.',
    'Without early stopping on held-back rows, the trees will overfit.',
  ],
  python: {
    snippet: `import numpy as np
import xgboost as xgb

rng = np.random.default_rng(42)
n = 600
X = rng.normal(size=(n, 3))
leave = np.exp(3 + 0.5 * X[:, 0] - 0.3 * X[:, 1] ** 2 + 0.5 * rng.normal(size=n))
watched = rng.uniform(10, 60, n)
lower = np.minimum(leave, watched)
upper = np.where(leave <= watched, lower, np.inf)   # infinity = still here when we stopped watching

dtrain = xgb.DMatrix(X[:450])
dtrain.set_float_info("label_lower_bound", lower[:450])
dtrain.set_float_info("label_upper_bound", upper[:450])
params = {"objective": "survival:aft", "eval_metric": "aft-nloglik", "aft_loss_distribution": "normal",
          "aft_loss_distribution_scale": 1.2, "tree_method": "hist", "learning_rate": 0.05, "max_depth": 3}
model = xgb.train(params, dtrain, num_boost_round=100)

pred = model.predict(xgb.DMatrix(X[450:]))
r = np.corrcoef(np.log(pred), np.log(leave[450:]))[0, 1]
print(f"correlation of predicted and true log-waits on new rows = {r:.2f}")
`,
    packages: ['numpy', 'xgboost'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Klaviyo', year: 2024,
      question: 'Which customer accounts are likely to churn, upgrade or downgrade, and when?',
      whatTheyDid: 'Klaviyo\'s engineers describe using XGBSE (XGBoost Survival Embeddings) to predict churn, upgrades and downgrades. They chose the XGBSEKaplanTree variant because it was computationally efficient across millions of accounts.',
      outcome: 'Each account gets a chance of the event for every time window (the next 30 days in their example), which the team uses to rank accounts for prioritisation.',
      sourceTitle: 'Hang On, What\'s Survival Analysis? (Klaviyo Engineering)',
      sourceUrl: 'https://klaviyo.tech/hang-on-whats-survival-analysis-d56c2b39a593',
    },
  ],
  repos: [
    { fullName: 'dmlc/xgboost', role: 'implements', module: 'objective "survival:aft" (xgboost.train)' },
    { fullName: 'loft-br/xgboost-survival-embeddings', role: 'implements', module: 'xgbse.XGBSEDebiasedBCE (takes XGBoost AFT parameters)' },
  ],
  keyPaper: { title: 'Survival regression with accelerated failure time model in XGBoost', authors: 'Avinash Barnwal et al.', year: 2020, url: 'https://arxiv.org/abs/2006.04920' },
  fitsWhen: [
    'You have a large table with many columns and gaps.',
    'You want a predicted wait in months, not only a risk score.',
    'You want the speed and accuracy of tree models.',
  ],
  assumptions: [
      { text: 'You have enough rows, in the hundreds or more.' },
      { text: 'You choose the spread shape and scale setting by testing, not by default.' },
      { text: 'You hold back rows for early stopping so the trees do not overfit.' },
  ],
  alternatives: [
      { id: 'cox-ph', pickWhen: 'When you have few rows or need a readable ratio for each factor.' },
      { id: 'deepsurv', pickWhen: 'When you have thousands of rows and want a neural network ranking.' },
      { id: 'conformal-survival', pickWhen: 'When you need a safe bound on each person\'s wait, not a single number.' },
  ],
  sandbox: {
    kind: 'xgboost-aft', mode: 'illustrative', headline: 'closer',
    prep: [
      'Give each person a lower and an upper bound on the wait, with infinity for people still here.',
      'Hold back rows for early stopping and a final check.',
      'Leave gaps as blanks, since trees handle them.',
    ],
    sliderHelp: {
      bend: { meaning: 'How curved or interacting the effects are. 0 means a straight line is enough.', fromData: 'Plot leaving rate against a key factor. The more it bends, the higher this value.' },
      cols: { meaning: 'How many other columns the model gets.', fromData: 'Count the columns in your table that could plausibly affect the wait.' },
    },
    params: [nSlider(60, 300, 200), { key: 'bend', label: 'How tangled the effects are', min: 0, max: 3, step: 0.1, default: 1.5 }, lostSlider(0.2), { key: 'cols', label: 'Number of other columns', min: 1, max: 100, step: 1, default: 10 }],
    labels: { closer: 'Ranking gain over a straight-line Cox (points)', plain: 'Straight-line Cox ordering right (%)', method: 'XGBoost AFT ordering right (%)', best: 'Best possible ordering (%)' },
    // Illustrative: the boosted trees' ordering is a made-up blend toward the best possible, helped by more people and barely hurt by many columns. The straight-line Cox score and the best possible ordering are exact.
    compute: (p, rng) => rankIllustrate(p, rng, (q) => 0.9 * (1 - Math.exp(-q.n / 60)) * (1 - 0.4 * q.lost) * (1 - 0.1 * (q.cols / 100))),
  },
};
export default detail;
