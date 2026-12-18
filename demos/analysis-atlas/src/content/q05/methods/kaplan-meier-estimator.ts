import type { MethodDetail } from '../../types';
import { followSlider, kmRun, lostSlider, nSlider, rateSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'kaplan-meier-estimator',
  analogy: 'Picture a class roll call that happens every week. Each week you count who is still in the room and who walked out. A few people leave early and you do not know what happened to them, so you stop counting them from that week, but you keep what they told you up to then. Multiply the "stayed" shares week by week and you get the curve.',
  formula: {
    latex: '\\sym{S}{\\hat S(t)} = \\prod_{t_i \\le t}\\left(1 - \\frac{\\sym{d}{d_i}}{\\sym{n}{n_i}}\\right)',
    symbols: {
      S: 'The estimated chance of still being here at time t',
      d: 'How many people left at event time i',
      n: 'How many people were still being followed just before time i',
    },
    substituted: (o, p) => `\\hat S(${p.at}) = ${tex(o.values.s / 100)}`,
  },
  howToUse: {
    inputs: ['One row per person or account', 'How long each one was watched, in days or months', 'A 1/0 flag: 1 = left or failed, 0 = still here or lost track of (censored)'],
    steps: [
      'Line up the times when someone left, from earliest to latest.',
      'At each of those times, divide the number who left by the number still being followed, and take that away from 1.',
      'Multiply the results as you go. Each step down is one person or a few people leaving.',
      'Read off the share still here at the month you care about, or the month the curve crosses 50% (the median).',
    ],
  },
  keyMetrics: [
    { name: 'Share still here at a chosen month', range: '0% to 100%', meaning: 'The headline retention figure, such as "61% are still subscribed at month 12".' },
    { name: 'Median time', range: 'months or days; may not exist', meaning: 'The time by which half have left. If the curve never falls to 50%, the median is unknown, and that is itself good news.' },
    { name: 'Range around the curve (95%)', range: 'a band above and below', meaning: 'How sure you can be. Few people at risk late on makes the band wide.' },
  ],
  benefits: [
    'Keeps people you lost track of in the maths for as long as you saw them, instead of throwing them away.',
    'Needs no assumption about the shape of the curve.',
    'Easy to read: one line, one step per leaver.',
    'Two or more groups can be drawn side by side and compared with a log-rank test.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the curve is within 5 points of the true value', metric: 'err', op: 'abs-lt', value: 5, means: 'the curve tracks the true share still here, even with people lost along the way' },
      { when: 'the curve is more than 5 points above the true value', metric: 'err', op: 'gt', value: 5, means: 'the curve is too hopeful, which a small sample can cause by chance' },
      { when: 'the curve is more than 5 points below the true value', metric: 'err', op: 'lt', value: -5, means: 'the curve is too gloomy, which a small sample can cause by chance' },
    ],
    answerTheQuestion: 'Yes, you can say how many are still here after a given time, including people you could not follow to the end. Use the median or the share at a month that matters.',
    nextAction: 'Draw one curve per group (plan, source, region) and run a log-rank test to see if the gaps are real. Then ask which factors drive the gap, which is a job for a Cox model.',
  },
  watchOutFor: [
    'It assumes people you lose track of are no more or less likely to leave than those you keep. If unhappy customers go quiet, the curve is too hopeful.',
    'Late in the curve few people are left, so one leaver moves the line a lot. Do not read much into the tail.',
    'It shows who is gone, not why. Two groups can differ because of who they are, not what you did.',
    'Start the clock at the same moment for everyone (sign-up, not a mix of sign-up and first order).',
  ],
  python: {
    snippet: `import numpy as np
from lifelines import KaplanMeierFitter

rng = np.random.default_rng(42)
n = 200
leave = rng.exponential(1 / 0.05, n)    # true months until leaving
watched = rng.uniform(3, 24, n)         # how long each person was followed
months = np.minimum(leave, watched)
left = (leave <= watched).astype(int)   # 1 = left, 0 = still here when we stopped watching

km = KaplanMeierFitter().fit(months, left)
print(f"median months before leaving = {km.median_survival_time_:.1f}")
print(f"share still here at month 12 = {float(km.predict(12)):.1%}")
`,
    packages: ['numpy', 'lifelines'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Databricks', year: 2020,
      question: 'When do subscribers cancel, and how do groups of subscriptions compare?',
      whatTheyDid: 'Databricks ran a workshop on predicting subscription churn. It used survival analysis to see when customers abandon a subscription service, drew Kaplan-Meier curves with 95% ranges for groups of subscriptions, and went on to a Cox model.',
      outcome: 'Its Q&A says a team with the data ready can deploy the notebook in a couple of days, and that its proofs of concept with customers never take longer than 2 weeks.',
      sourceTitle: 'How to Improve Customer Retention with Precise Churn Prediction Models (Databricks blog)',
      sourceUrl: 'https://www.databricks.com/blog/2020/08/07/on-demand-virtual-workshop-predicting-churn-to-improve-customer-retention.html',
    },
  ],
  repos: [
    { fullName: 'CamDavidsonPilon/lifelines', role: 'implements', module: 'lifelines.KaplanMeierFitter' },
    { fullName: 'sebp/scikit-survival', role: 'implements', module: 'sksurv.nonparametric.kaplan_meier_estimator' },
  ],
  fitsWhen: [
    'You want the share still around at a given month, such as month 6.',
    'Some people have not left yet or dropped out of view.',
    'You do not want to assume a curve shape.',
  ],
  assumptions: [
      { text: 'People you lose track of leave at the same rate as people you keep.' },
      { text: 'Everyone starts the clock at the same moment, such as sign-up.' },
      { text: 'Enough people remain late on, or the tail of the curve wobbles.' },
  ],
  alternatives: [
      { id: 'nelson-aalen', pickWhen: 'When you want to see which months carry the most risk, not the share left.' },
      { id: 'log-rank-test', pickWhen: 'When you need to know whether two groups really last for different lengths of time.' },
      { id: 'cox-ph', pickWhen: 'When you want to measure how much factors such as plan or age change the wait.' },
  ],
  cues: { sql: 'SELECT customer_id, COALESCE(cancel_date, CURRENT_DATE) - signup_date AS days, CASE WHEN cancel_date IS NULL THEN 0 ELSE 1 END AS left_flag FROM customers;' },
  sandbox: {
    kind: 'kaplan-meier', mode: 'real', headline: 's',
    prep: [
      'Count time from the same start event for everyone, such as sign-up date.',
      'Set the end flag to 1 if the event happened and 0 if the person is still here.',
      'Drop rows with a missing start date or an end date before the start.',
    ],
    sliderHelp: {
      at: { meaning: 'The month where you read the share still here.', fromData: 'Use the column that holds time until the event; pick the month that matters, such as 12.' },
    },
    params: [nSlider(10, 300, 120), rateSlider(), followSlider(18), lostSlider(0.3), { key: 'at', label: 'Month to read the curve at', min: 1, max: 36, step: 1, default: 12 }],
    labels: { s: 'Share still here (%)', truth: 'True share still here (%)', err: 'Curve vs truth (points)', naive: 'Share if you drop people you lost (%)', naiveErr: 'Dropping them vs truth (points)' },
    compute: (p, rng) => kmRun(p, rng),
  },
};
export default detail;
