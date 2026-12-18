import type { MethodDetail } from '../../types';
import { followSlider, lostSlider, naRun, nSlider, rateSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'nelson-aalen',
  analogy: 'Think of a fuel gauge for risk. Each time someone leaves, the needle moves up by "one leaver out of everyone still here". A steep stretch means a risky time. A flat stretch means a safe time. The Nelson-Aalen line is that gauge, drawn over the whole life of the customers.',
  formula: {
    latex: '\\sym{H}{\\hat H(t)} = \\sum_{t_i \\le t}\\frac{\\sym{d}{d_i}}{\\sym{n}{n_i}}',
    symbols: {
      H: 'The running total of risk up to time t (the cumulative hazard)',
      d: 'How many people left at event time i',
      n: 'How many people were still being followed just before time i',
    },
    substituted: (o, p) => `\\hat H(${p.followUp}) = ${tex(o.values.h)}`,
  },
  howToUse: {
    inputs: ['One row per person or account', 'How long each was watched', 'A 1/0 flag: 1 = left or failed, 0 = still here or lost track of'],
    steps: [
      'List the times when someone left, earliest first.',
      'At each time, divide the number who left by the number still being followed.',
      'Keep a running total of those fractions. That total is the line.',
      'Look at the slope: steep means many leave per month, flat means few. A line that bends up means risk is growing.',
    ],
  },
  keyMetrics: [
    { name: 'Slope of the line', range: 'above 0', meaning: 'The leaving rate at that moment. A steeper line means a riskier time.' },
    { name: 'Late slope compared with early slope', range: 'below, near or above steady', meaning: 'Shows whether risk is falling (early churn), steady, or rising (wear-out).' },
    { name: 'Total at the end', range: 'above 0', meaning: 'The cumulative risk so far. A total of 1 means about one leaving event expected per person.' },
  ],
  benefits: [
    'Shows when risk is highest, which a survival curve hides.',
    'Needs no assumed shape for the risk.',
    'Handles people you lost track of, like the Kaplan-Meier curve.',
    'Gives a good first look before choosing a model with a built-in shape.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the second half of the watch period adds more than 30% extra risk compared with a steady rate', metric: 'trend', op: 'gt', value: 0.3, means: 'risk per month rises as time passes, so people are more likely to leave the longer they stay' },
      { when: 'the second half adds more than 30% less risk than a steady rate', metric: 'trend', op: 'lt', value: -0.3, means: 'risk per month falls as time passes, so the early weeks are the dangerous ones' },
      { when: 'risk per month is within 30% of steady', metric: 'trend', op: 'abs-lt', value: 0.3, means: 'risk per month is roughly steady over time' },
    ],
    answerTheQuestion: 'Yes, it tells you when in a customer\'s life the risk is highest. A line that bends down means early drop-off. A line that bends up means wear-out.',
    nextAction: 'Aim retention effort at the steep stretch. If risk falls with time, fix onboarding. If it rises, look at renewal points and ageing products.',
  },
  watchOutFor: [
    'The line is a running total, so it never goes down. Look at its slope, not its height.',
    'With few people left late on, the end of the line wobbles.',
    'A single line mixes groups with different risk. Draw one line per group when they differ.',
    'When several leave at the same time, tools add them one by one. Small differences in method can change the third decimal.',
  ],
  python: {
    snippet: `import numpy as np
from lifelines import NelsonAalenFitter

rng = np.random.default_rng(42)
n = 200
leave = rng.weibull(1.5, n) * 20        # risk rises with time (shape above 1)
watched = rng.uniform(5, 30, n)
months = np.minimum(leave, watched)
left = (leave <= watched).astype(int)

naf = NelsonAalenFitter().fit(months, left)
at = naf.cumulative_hazard_at_times([6, 12, 18]).round(3)
print("cumulative hazard at months 6, 12, 18:", at.tolist())
`,
    packages: ['numpy', 'lifelines'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'When in a subscriber\'s life are they most likely to cancel?',
      whatTheyDid: 'A subscription business draws the Nelson-Aalen line for each plan. The line is steep in months 1 to 3 and again at month 12, when the annual plan renews. The team schedules onboarding help for the first stretch and a renewal offer before month 12.',
    },
  ],
  repos: [
    { fullName: 'CamDavidsonPilon/lifelines', role: 'implements', module: 'lifelines.NelsonAalenFitter' },
    { fullName: 'sebp/scikit-survival', role: 'implements', module: 'sksurv.nonparametric.nelson_aalen_estimator' },
  ],
  fitsWhen: [
    'You want to see when risk peaks, not only how many are left.',
    'Some people have not left yet or dropped out of view.',
    'You want a first look before choosing a model with a set shape.',
  ],
  assumptions: [
      { text: 'People you lose track of leave at the same rate as people you keep.' },
      { text: 'One line fits everyone, so groups with different risk need their own line.' },
      { text: 'Enough people remain late on, or the end of the line wobbles.' },
  ],
  alternatives: [
      { id: 'kaplan-meier-estimator', pickWhen: 'When you want the share still around at a given month, which is easier to explain.' },
      { id: 'aft-model', pickWhen: 'When you want to describe the rising or falling risk with a smooth curve and predict waits.' },
      { id: 'log-rank-test', pickWhen: 'When you need to know whether two groups face different risk over time.' },
  ],
  cues: { sql: 'SELECT customer_id, plan, COALESCE(cancel_date, CURRENT_DATE) - signup_date AS days, CASE WHEN cancel_date IS NULL THEN 0 ELSE 1 END AS left_flag FROM customers;' },
  sandbox: {
    kind: 'nelson-aalen', mode: 'real', headline: 'trend',
    prep: [
      'Count time from the same start event for everyone.',
      'Set the end flag to 1 if the event happened and 0 if the person is still here.',
      'Split by group if you expect different risk, for example plan type.',
    ],
    sliderHelp: {
      shape: { meaning: 'Whether risk grows or shrinks as time passes. 1 means the same every month.', fromData: 'Compare early and late churn in your file. If it keeps rising, pick a value above 1.' },
    },
    params: [nSlider(10, 300, 150), rateSlider(), { key: 'shape', label: 'How risk changes with time (1 = steady)', min: 0.5, max: 2, step: 0.1, default: 1.5 }, followSlider(24), lostSlider(0.2)],
    labels: { trend: 'Late risk vs steady (0 = steady)', trueTrend: 'True late risk vs steady', h: 'Risk added up to the end', trueH: 'True risk added up to the end' },
    compute: (p, rng) => naRun(p, rng),
  },
};
export default detail;
