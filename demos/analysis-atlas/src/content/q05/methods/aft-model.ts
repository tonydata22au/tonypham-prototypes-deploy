import type { MethodDetail } from '../../types';
import { closerSurvRules, followSlider, lostSlider, medianIllustrate, nSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'aft-model',
  analogy: 'Think of a clock that can run fast or slow. A factor such as a plan upgrade does not change how likely someone is to leave at each moment. It changes how fast their clock runs. A clock running half as fast means the whole wait takes twice as long. An AFT model finds the speed of the clock for each group.',
  formula: {
    latex: '\\ln \\sym{T}{T} = \\sym{a}{\\mu} + \\sym{b}{\\beta}\\, x + \\sym{s}{\\sigma}\\,\\varepsilon',
    symbols: {
      T: 'How long the person lasts before leaving',
      a: 'The typical log-wait for someone with x = 0',
      b: 'How much the log-wait moves per unit of x. Raise e to this power to get the stretch factor',
      s: 'How spread out the waits are around the typical one. The shape of the random part ε (Weibull, log-normal and so on) is chosen up front',
    },
    substituted: (o) => `\\text{typical waits: } ${tex(o.values.med0, 1)} \\to ${tex(o.values.med1, 1)}`,
  },
  howToUse: {
    inputs: ['A time for each person and a 1/0 flag for leaving (0 = still here or lost track of)', 'One or more factors (plan, region, age band)', 'A choice of curve shape: Weibull, log-normal or log-logistic'],
    steps: [
      'Fit two or three shapes (Weibull, log-normal, log-logistic) and keep the one with the best fit score, such as a lower AIC.',
      'Read each weight as a stretch factor: e raised to the weight. 1.5 means waits are 50% longer.',
      'Predict the median wait, or the chance of lasting 6 months, for a given type of customer.',
      'Compare the predicted waits with what you saw on rows you held back.',
    ],
  },
  keyMetrics: [
    { name: 'Stretch factor (e to the weight)', range: 'above 0; 1 = no effect', meaning: 'How many times longer the wait is for one more unit of the factor. 1.5 means waits are 50% longer.' },
    { name: 'Median wait', range: 'months or days', meaning: 'The time by which half have left, predicted for a chosen type of customer.' },
    { name: 'Fit score (AIC)', range: 'lower is better', meaning: 'Compares shapes. Use it to choose between Weibull, log-normal and log-logistic.' },
  ],
  benefits: [
    'Gives waits in months, not just ratios of risk, which managers understand.',
    'A full curve for each customer, not only a ranking.',
    'Handles people you lost track of.',
    'Works even when the hazard changes with time in a smooth way (rising or falling).',
  ],
  interpretingResults: {
    rules: closerSurvRules(
      'the model lands clearly closer to each group\'s true typical wait than one pooled wait for everyone',
      'one pooled wait lands closer, so the model is not helping here',
      'both land about equally close, since the factor barely changes the wait'),
    answerTheQuestion: 'Yes, you can say how long a type of customer typically lasts, and by what factor a change stretches or shrinks the wait.',
    nextAction: 'Check the fit by laying the model\'s curve over the Kaplan-Meier curve. If they part ways, try another shape or use the Cox model instead.',
  },
  watchOutFor: [
    'You are betting on a shape. A wrong shape gives wrong waits, even if the weights look significant.',
    'Stretch factors and hazard ratios are different things. Do not mix them in a report.',
    'Predicting beyond the longest follow-up is a guess from the shape alone.',
    'A factor that works differently over time (strong early, gone later) breaks the "clock speed" idea.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from lifelines import WeibullAFTFitter

rng = np.random.default_rng(42)
n = 400
upgraded = rng.integers(0, 2, n)
wait = 20 * np.exp(0.5 * upgraded) * rng.weibull(1.5, n)   # an upgrade stretches the wait by e^0.5
watched = rng.uniform(5, 40, n)
df = pd.DataFrame({"months": np.minimum(wait, watched), "left": (wait <= watched).astype(int), "upgraded": upgraded})

aft = WeibullAFTFitter().fit(df, duration_col="months", event_col="left")
stretch = np.exp(aft.params_[("lambda_", "upgraded")])
print(f"waits stretch by a factor of {stretch:.2f} (true value {np.exp(0.5):.2f})")
median = aft.predict_median(pd.DataFrame({"upgraded": [1]})).iloc[0]
print(f"median wait for upgraded customers = {median:.1f} months")
`,
    packages: ['numpy', 'pandas', 'lifelines'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Canon Production Printing', year: 2025,
      question: 'How long will production printheads last, so maintenance and spare parts can be planned?',
      whatTheyDid: 'The authors modelled the lifespan of Canon Production Printing printheads with five survival techniques, including the Weibull accelerated failure time model. They summed the predicted failure probabilities into expected failure counts and checked them against real failure data over several time windows.',
      outcome: 'The abstract reports that survival analysis outperformed industry-standard baseline methods for printhead lifespan prediction.',
      sourceTitle: 'Predicting the Lifespan of Industrial Printheads with Survival Analysis (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2504.07638',
    },
    {
      kind: 'typical',
      question: 'How long until a telecom customer churns, and which waiting-time model fits best?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'CamDavidsonPilon/lifelines', role: 'implements', module: 'lifelines.WeibullAFTFitter' },
  ],
  fitsWhen: [
    'You want waits in months, not only a ratio of risk.',
    'You want a full curve for each customer.',
    'Risk rises or falls smoothly as time passes.',
  ],
  assumptions: [
      { text: 'The curve shape you pick (Weibull, log-normal or log-logistic) matches your data.' },
      { text: 'A factor stretches or shrinks the clock the same way at all times.' },
      { text: 'You do not predict beyond the longest follow-up.' },
  ],
  alternatives: [
      { id: 'cox-ph', pickWhen: 'When you do not want to pick a curve shape and a risk ratio is enough.' },
      { id: 'kaplan-meier-estimator', pickWhen: 'When you only need the share still here, with no factors.' },
      { id: 'xgboost-aft', pickWhen: 'When you have many columns and tangled effects and accuracy matters most.' },
  ],
  sandbox: {
    kind: 'aft', mode: 'illustrative', headline: 'closer',
    prep: [
      'Count time from the same start event and set the end flag to 1 for events.',
      'Turn categories into 0/1 columns.',
      'Plot the survival curve and pick the shape that follows it most closely.',
    ],
    sliderHelp: {
      effect: { meaning: 'How much the factor stretches the wait. 0 means no change.', fromData: 'Compare median waits of the two groups in your file. The log of that ratio is this value.' },
      shape: { meaning: 'Whether risk grows or shrinks over time. 1 means a steady risk each month.', fromData: 'Check if your churn rises or falls with age of the account. Above 1 means it rises.' },
    },
    params: [nSlider(20, 300, 150), { key: 'effect', label: 'How much the factor stretches the wait (log scale)', min: 0, max: 1.5, step: 0.1, default: 0.8 }, { key: 'shape', label: 'How risk changes with time (1 = steady)', min: 0.5, max: 3, step: 0.1, default: 1.5 }, followSlider(24), lostSlider(0.2)],
    labels: { closer: 'Miss cut by the AFT model (% of a typical wait)', miss: 'Miss of one pooled wait (%)', left: 'Miss left with the AFT model (%)', med0: 'True median wait, group A', med1: 'True median wait, group B' },
    // Illustrative: how much of the pooled-wait miss the AFT model removes is a made-up weight (more people and longer follow-up help). The true medians and the pooled median are exact.
    compute: (p, rng) => medianIllustrate(p, rng, (q) => 0.95 * (1 - Math.exp(-q.n / 60)) * (1 - 0.5 * q.lost)),
  },
};
export default detail;
