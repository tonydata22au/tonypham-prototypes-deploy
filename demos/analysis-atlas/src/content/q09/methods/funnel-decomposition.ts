import type { MethodDetail } from '../../types';
import { FUNNEL_STEPS, funnelRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'funnel-decomposition',
  analogy: 'A funnel is a row of doors. Only the people who get through door one can try door two, and so on. Your overall conversion is the share who make it through every door, which is the door rates multiplied together. When the total moves, you can say how much of the move each door caused.',
  formula: {
    latex: '\\sym{C}{C} = \\prod_{i=1}^{k} \\sym{r}{r_i}, \\qquad \\ln\\frac{C_{\\text{after}}}{C_{\\text{before}}} = \\sum_{i=1}^{k} \\ln\\frac{r_{i,\\text{after}}}{r_{i,\\text{before}}}',
    symbols: {
      C: 'The overall conversion rate: the share of people who start the funnel and reach the end',
      r: 'The rate at step i: of the people who reached step i, the share who go on to the next step',
    },
    substituted: (o) => `${tex(o.values.before, 1)}\\% \\to ${tex(o.values.after, 1)}\\%,\\ \\text{step 1 share} = ${tex(o.values.share1, 0)}\\%`,
  },
  howToUse: {
    inputs: ['The count of people at each step of the funnel, for two periods you want to compare', 'Steps in a fixed order, where each person can only move forward', 'The same definition of each step in both periods'],
    steps: [
      'Turn the counts into step rates: people at step i + 1 divided by people at step i. Do it for both periods.',
      'Multiply the step rates for each period to get the overall rate, and check it matches the end count divided by the start count.',
      'Take the log of each step\'s after rate divided by its before rate. These logs add up to the log of the overall change.',
      'Divide each log by the total to get the share of the change each step explains, and fix the steps with the largest shares first.',
    ],
  },
  keyMetrics: [
    { name: 'Overall conversion rate', range: '0 to 1', meaning: 'The share of people who start the funnel and finish it. It is the product of the step rates.' },
    { name: 'Share of the change per step', range: 'adds up to 100%', meaning: 'How much of the total move each step caused. A share above 100% or below 0% means that step moved against the total.' },
    { name: 'Step rate', range: '0 to 1', meaning: 'The share of people who pass one step. The step with the lowest rate is not always the step that changed.' },
  ],
  benefits: [
    'The pieces add up exactly: no leftover "other" bucket, because the logs of a product add up.',
    'It needs only counts per step, so you can run it in a spreadsheet.',
    'It points to the one step that explains a change, instead of a vague "conversion fell".',
  ],
  interpretingResults: {
    rules: [
      { when: 'the overall rate rose by more than 2%', metric: 'change', op: 'gt', value: 2, means: 'the funnel converts better: read the step shares to see which step earned it' },
      { when: 'the overall rate fell by more than 2%', metric: 'change', op: 'lt', value: -2, means: 'the funnel converts worse: the step with the largest share is the first one to inspect' },
      { when: 'the overall rate moved by less than 2%', metric: 'change', op: 'abs-lt', value: 2, means: 'the overall rate is flat, though single steps may still have moved in opposite directions' },
    ],
    answerTheQuestion: 'The overall change is the sum of the step changes. The step with the largest share is where the funnel gained or lost the most, so start your investigation there.',
    nextAction: 'Take the step with the biggest share and split it by device, channel or country to find who changed. Then check that nothing else changed at that step, such as a new tracking event.',
  },
  fitsWhen: [
    'You have counts of people at each step of the funnel, for two periods.',
    'You want the pieces to add up exactly, with no leftover "other" bucket.',
    'You need a result that a spreadsheet can produce.',
  ],
  assumptions: [
    { text: 'Count each person once per step, with steps in a fixed order.', check: 'no-duplicates' },
    { text: 'Have at least 100 people entering the funnel in each period.', check: 'min-rows-per-group' },
    { text: 'Use the same definition of each step in both periods.' },
    { text: 'Every step needs at least one person passing it, or its log is undefined.' },
  ],
  alternatives: [
    { id: 'prefixspan', pickWhen: 'When you want the common routes people take, not only the drop-off at each step.' },
    { id: 'process-mining', pickWhen: 'When people can skip steps or return, and you want the real flow from event logs.' },
  ],
  cues: { sql: `SELECT period,
  COUNT(DISTINCT CASE WHEN step = 'visit' THEN user_id END) AS visits,
  COUNT(DISTINCT CASE WHEN step = 'form_sent' THEN user_id END) AS forms_sent,
  COUNT(DISTINCT CASE WHEN step = 'first_order' THEN user_id END) AS first_orders
FROM funnel_events GROUP BY period;` },
  watchOutFor: [
    'It describes what moved, not why. A step that explains the whole drop may have changed because of a release, a campaign or the mix of visitors.',
    'It needs every rate above zero. A step with no one passing it has no log.',
    'When some steps rise and others fall, shares can be above 100% or below 0%. Read them as direction, not as a pie chart.',
    'Funnels where people can skip steps or return need a different set-up. Define the steps so that each person passes them once, in order.',
  ],
  python: {
    snippet: `import numpy as np

before = np.array([0.62, 0.41, 0.33, 0.74])   # step rates before
after = np.array([0.62, 0.47, 0.36, 0.74])    # step rates after

print("overall before:", round(before.prod(), 4), " after:", round(after.prod(), 4))
log_change = np.log(after / before)           # one term per step; they add up to the overall log change
share = log_change / log_change.sum()
for i, s in enumerate(share, start=1):
    print(f"step {i}: {100 * s:5.1f}% of the change")
print("check:", round(share.sum(), 6))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Sign-ups fell 8% last month. Which step of the sign-up flow lost the people?',
      whatTheyDid: 'An analyst counts people at four steps for both months: visit, form opened, form sent, account made. They turn each count into a step rate, take the log of the change in each rate, and find that one step explains 80% of the fall. The team then looks at what shipped at that step.',
    },
  ],
  repos: [
    { fullName: 'yahoo/hive-funnel-udf', role: 'business-example', module: 'funnel_conversion, funnel_fallout (Hive UDFs)', note: 'Counts people and drop-off per funnel step. The log split above is a few lines on top of its output.' },
  ],
  sandbox: {
    prep: ['Count each person once per step, in each period.', 'Use the same step definitions in both periods.', 'Remove test accounts and bot traffic.'],
    sliderHelp: {
      d1: { meaning: 'How much this step\'s pass rate changed between the two periods.', fromData: 'Divide the count at the next step by the count at this step, in each period.' },
      d2: { meaning: 'How much this step\'s pass rate changed between the two periods.', fromData: 'Divide the count at the next step by the count at this step, in each period.' },
      d3: { meaning: 'How much this step\'s pass rate changed between the two periods.', fromData: 'Divide the count at the next step by the count at this step, in each period.' },
      d4: { meaning: 'How much this step\'s pass rate changed between the two periods.', fromData: 'Divide the count at the next step by the count at this step, in each period.' },
    },
    kind: 'funnel-decomposition', mode: 'real', headline: 'change',
    params: [
      slider('d1', `Change in rate: ${FUNNEL_STEPS[0]} (%)`, -30, 30, 5, 0),
      slider('d2', `Change in rate: ${FUNNEL_STEPS[1]} (%)`, -30, 30, 5, 15),
      slider('d3', `Change in rate: ${FUNNEL_STEPS[2]} (%)`, -30, 30, 5, 5),
      slider('d4', `Change in rate: ${FUNNEL_STEPS[3]} (%)`, -30, 30, 5, 0),
    ],
    labels: { change: 'Change in the overall rate (%)', before: 'Overall rate before (%)', after: 'Overall rate after (%)', share1: 'Share of change: step 1 (%)', share2: 'Share of change: step 2 (%)', share3: 'Share of change: step 3 (%)', share4: 'Share of change: step 4 (%)' },
    compute: funnelRun,
  },
};
export default detail;
