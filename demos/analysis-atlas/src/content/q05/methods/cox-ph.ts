import type { MethodDetail } from '../../types';
import { coxRun, followSlider, lostSlider, nSlider, rateSlider, tex, zRules } from '../sim';

const detail: MethodDetail = {
  id: 'cox-ph',
  analogy: 'Think of a set of dials, one per factor. Each dial multiplies the chance of leaving in any given month. Turn "monthly plan" and the chance doubles. Turn "heavy user" and it halves. Cox finds how far to turn each dial from your data, and it never has to guess what the chance looked like for a typical customer.',
  formula: {
    latex: '\\sym{h}{h(t \\mid x)} = \\sym{h0}{h_0(t)}\\, e^{\\sym{b}{\\beta}\\, x}',
    symbols: {
      h: 'The chance of leaving right now (the hazard) for someone with factor value x',
      h0: 'The chance of leaving for a baseline person. It can take any shape over time and is never written out',
      b: 'How much the log of the chance moves per unit of x. Raise e to this power to get the hazard ratio',
    },
    substituted: (o) => `\\text{hazard ratio} = e^{\\beta} = ${tex(o.values.hr)}`,
  },
  howToUse: {
    inputs: ['A time for each person and a 1/0 flag for leaving (0 = still here or lost track of)', 'One or more factors known at the start (plan, age, region), with categories turned into 0/1 columns', 'At least 10 leavers for each factor you include'],
    steps: [
      'Pick factors that are fixed at the start, such as plan, age or sign-up source.',
      'Fit the model, and read each factor as a hazard ratio: 2 means twice the chance of leaving at any moment, 0.5 means half.',
      'Check the p-values and the range around each ratio, and run the proportional-hazards check.',
      'Report the ratios that matter, and say how sure you are.',
    ],
  },
  keyMetrics: [
    { name: 'Hazard ratio (e to the weight)', range: 'above 0; 1 = no effect', meaning: 'How many times larger the chance of leaving is for one more unit of the factor. 2 means double at every moment.' },
    { name: 'p-value of the weight', range: '0 to 1', meaning: 'How surprising the weight would be if the factor did nothing. Small means unlikely to be chance.' },
    { name: 'Concordance', range: '0 to 1', meaning: 'How well the model puts people in order of who leaves first. 0.5 is a coin toss. As a rough guide, 0.7 is decent.' },
  ],
  benefits: [
    'Handles people you lost track of.',
    'Needs no assumed shape for the baseline risk.',
    'Each factor comes with a clear "how much" and "how sure".',
    'Adjusts for several factors at once, so overlapping effects are separated.',
  ],
  interpretingResults: {
    rules: zRules('z', 'the factor makes leaving more likely at every moment, by more than chance', 'the factor makes leaving less likely at every moment, by more than chance', 'no clear link between the factor and leaving at this sample size'),
    answerTheQuestion: 'Yes, the factor speeds up or slows down leaving when its hazard ratio is far from 1 and its weight is more than two standard errors from 0. How far from 1 decides whether it matters.',
    nextAction: 'Report the ratios with their ranges. Check the proportional-hazards assumption. If a factor changes during the wait, use a time-varying Cox model. If effects interact in tangled ways, try a boosted-tree or neural survival model.',
  },
  watchOutFor: [
    'It assumes each factor multiplies the risk by the same amount at all times. If the effect fades or grows, the single ratio misleads.',
    'A hazard ratio is not a ratio of waiting times. A ratio of 2 does not mean half as long.',
    'It cannot handle factors that change during the wait (an upgrade) unless you use the time-varying version.',
    'Factors measured after the wait began (such as "used feature X in month 2") can bias the result.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from lifelines import CoxPHFitter

rng = np.random.default_rng(42)
n = 300
x = rng.normal(size=n)                                   # one factor, known at the start
leave = rng.exponential(1 / (0.05 * np.exp(0.7 * x)))
watched = rng.uniform(5, 24, n)
df = pd.DataFrame({"months": np.minimum(leave, watched), "left": (leave <= watched).astype(int), "x": x})

cph = CoxPHFitter().fit(df, duration_col="months", event_col="left")
print(f"hazard ratio per unit of x = {np.exp(cph.params_['x']):.2f} (true value {np.exp(0.7):.2f})")
print(f"p-value = {cph.summary.loc['x', 'p']:.4f}")
`,
    packages: ['numpy', 'pandas', 'lifelines'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Databricks (using KKBox subscription data)', year: 2020,
      question: 'Which sign-up channel, payment method and payment term make a streaming subscriber more likely to cancel?',
      whatTheyDid: 'Databricks analysed two-plus years of anonymised KKBox subscription data. They drew Kaplan-Meier survival curves by registration channel and payment method, then fitted a Cox proportional hazards model to turn each factor into a hazard multiplier on a baseline churn risk.',
      sourceTitle: 'Analyzing Customer Attrition (Databricks Blog)',
      sourceUrl: 'https://www.databricks.com/blog/2020/07/15/analyzing-customer-attrition-in-subscription-models.html',
    },
    {
      kind: 'typical',
      question: 'Which customer groups in a telecom company are likely to leave, and when?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'CamDavidsonPilon/lifelines', role: 'implements', module: 'lifelines.CoxPHFitter' },
    { fullName: 'sebp/scikit-survival', role: 'implements', module: 'sksurv.linear_model.CoxPHSurvivalAnalysis' },
  ],
  fitsWhen: [
    'You want a how-much figure for each factor, adjusted for the others.',
    'The factors are known at the start and stay fixed.',
    'Some people have not left yet or dropped out of view.',
  ],
  assumptions: [
      { text: 'Each factor multiplies the risk by the same amount at all times.' },
      { text: 'Factors are known at the start, not measured after the wait began.' },
      { text: 'You have at least 10 leavers for each factor you include.' },
  ],
  alternatives: [
      { id: 'aft-model', pickWhen: 'When you want the effect in months of wait rather than a ratio of risk.' },
      { id: 'time-varying-cox', pickWhen: 'When a factor changes during the wait, such as a plan upgrade.' },
      { id: 'deepsurv', pickWhen: 'When you have thousands of rows and tangled effects, and accuracy matters more than reading each factor.' },
  ],
  cues: { sql: 'SELECT customer_id, plan, age_band, COALESCE(cancel_date, CURRENT_DATE) - signup_date AS days, CASE WHEN cancel_date IS NULL THEN 0 ELSE 1 END AS left_flag FROM customers;' },
  sandbox: {
    kind: 'cox-ph', mode: 'real', headline: 'hr',
    prep: [
      'Turn each category into 0/1 columns and keep one fewer column than categories.',
      'Drop factors measured after the wait started.',
      'Count leavers and remove factors until you have at least 10 leavers per factor.',
    ],
    sliderHelp: {
      effect: { meaning: 'How far the factor speeds up leaving. 0 means none, 0.7 about doubles the risk.', fromData: 'Compare leaving rates with and without the factor. The log of that ratio is this value.' },
    },
    params: [nSlider(20, 300, 150), { key: 'effect', label: 'How strongly the factor speeds up leaving (log scale)', min: -1, max: 1, step: 0.1, default: 0.7 }, rateSlider(), followSlider(18), lostSlider(0.2)],
    labels: { hr: 'Hazard ratio per unit of the factor', z: 'Weight ÷ error', p: 'p-value', trueHr: 'True hazard ratio' },
    compute: (p, rng) => coxRun(p, rng),
  },
};
export default detail;
