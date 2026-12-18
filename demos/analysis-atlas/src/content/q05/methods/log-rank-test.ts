import type { MethodDetail } from '../../types';
import { followSlider, logRankRun, lostSlider, nSlider, rateSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'log-rank-test',
  analogy: 'Imagine two queues at a shop and a stopwatch. Each time someone leaves a queue, you ask: if the two queues were really the same, how many of those leavers would you expect to come from queue A? Add up the surprises over the whole day. If queue A keeps losing more people than expected, the queues are not the same.',
  formula: {
    latex: '\\chi^2 = \\frac{(\\sym{O}{O_A} - \\sym{E}{E_A})^2}{\\sym{V}{V}}',
    symbols: {
      O: 'How many people in group A actually left',
      E: 'How many would have left from group A if both groups were alike, found at each leaving time from group A\'s share of people still at risk',
      V: 'How much that expected count wobbles by chance',
    },
    substituted: (o) => `\\chi^2 = ${tex(o.values.chi2)}`,
  },
  howToUse: {
    inputs: ['A time for each person', 'A 1/0 flag: 1 = left, 0 = still here or lost', 'A group label such as plan, source or test arm'],
    steps: [
      'At each time someone leaves, work out how many leavers you would expect from each group if the groups were alike.',
      'Add up the actual and expected leavers for one group over the whole follow-up.',
      'Turn the gap into one number, and then into a p-value.',
      'A small p-value (such as under 0.05) says the gap is unlikely to be chance. Then draw the curves to see who lasts longer.',
    ],
  },
  keyMetrics: [
    { name: 'p-value', range: '0 to 1', meaning: 'How surprising the gap would be if the groups were really alike. Small means unlikely to be chance.' },
    { name: 'Observed vs expected leavers', range: 'counts', meaning: 'More observed than expected in one group means that group leaves sooner.' },
    { name: 'Test statistic', range: '0 and up', meaning: 'The size of the gap in one number. It only says there is a gap, not how big it matters.' },
  ],
  benefits: [
    'Compares whole curves, not one chosen month, so it uses all the follow-up.',
    'Needs no assumed shape for the curves.',
    'Handles people you lost track of.',
    'Fast, with a single p-value that is easy to report.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the p-value is below 0.05', metric: 'p', op: 'lt', value: 0.05, means: 'the groups last different lengths of time, and the gap is unlikely to be chance' },
      { when: 'the p-value is 0.05 or more', metric: 'p', op: 'gte', value: 0.05, means: 'the gap could be chance at this sample size, so you cannot call it a real difference yet' },
    ],
    answerTheQuestion: 'Yes if the p-value is small: the groups really differ in how long they last. It does not say by how much or why.',
    nextAction: 'Plot the two curves, and quote the median time for each group. To measure the size of the gap and adjust for other factors, fit a Cox model.',
  },
  watchOutFor: [
    'It is strongest when one group is always riskier than the other. If the curves cross, it can miss a real difference.',
    'A small p-value does not mean a big gap. With thousands of people, tiny gaps look "significant".',
    'It only compares groups. It does not control for other factors, so a gap may come from who is in each group.',
    'If one group loses track of people more often, the comparison can be unfair.',
  ],
  python: {
    snippet: `import numpy as np
from lifelines.statistics import logrank_test

rng = np.random.default_rng(42)
n = 200
group = np.arange(n) % 2                                   # 0 = plan A, 1 = plan B
leave = rng.exponential(1 / (0.05 * np.where(group == 1, 1.8, 1.0)))
watched = rng.uniform(5, 24, n)
months = np.minimum(leave, watched)
left = (leave <= watched).astype(int)

a, b = group == 0, group == 1
result = logrank_test(months[a], months[b], left[a], left[b])
print(f"log-rank statistic = {result.test_statistic:.2f}")
print(f"p-value = {result.p_value:.4f}")
`,
    packages: ['numpy', 'lifelines'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Centre for Addiction and Mental Health (Toronto) with the University of Washington', year: 2022,
      question: 'Do people recruited in different ways stay engaged in a smartphone health study for different lengths of time?',
      whatTheyDid: 'The team ran a decentralised smartphone study with over 10,000 participants and compared how long they stayed engaged across recruitment approaches and phases. Because the retention data did not satisfy the proportional-hazards assumption of the Cox model, they used a non-parametric log-rank test to check whether retention differed between groups.',
      sourceTitle: 'Recruitment and Retention in Remote Research: Learnings From a Large, Decentralized Real-world Study (JMIR Formative Research)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9706389/',
    },
  ],
  repos: [
    { fullName: 'CamDavidsonPilon/lifelines', role: 'implements', module: 'lifelines.statistics.logrank_test' },
    { fullName: 'sebp/scikit-survival', role: 'implements', module: 'sksurv.compare.compare_survival' },
  ],
  fitsWhen: [
    'You want one yes-or-no answer on whether groups differ over the whole follow-up.',
    'You do not want to assume a curve shape.',
    'Some people have not left yet or dropped out of view.',
  ],
  assumptions: [
      { text: 'One group is riskier than the other at all times. Crossing curves can hide a real gap.' },
      { text: 'You lose track of people at similar rates in every group.' },
      { text: 'Group differences are not just from who ended up in each group.' },
  ],
  alternatives: [
      { id: 'cox-ph', pickWhen: 'When you need the size of the gap and want to adjust for other factors.' },
      { id: 'kaplan-meier-estimator', pickWhen: 'When you want to draw and quote the curve for each group rather than test them.' },
      { id: 'time-varying-cox', pickWhen: 'When the group a person belongs to can change during the wait.' },
  ],
  cues: { sql: 'SELECT plan, COUNT(*) AS people, SUM(CASE WHEN cancel_date IS NULL THEN 0 ELSE 1 END) AS leavers, AVG(COALESCE(cancel_date, CURRENT_DATE) - signup_date) AS avg_days FROM customers GROUP BY plan;' },
  sandbox: {
    kind: 'log-rank', mode: 'real', headline: 'p',
    prep: [
      'Keep one row per person with a time, an end flag and a group label.',
      'Merge tiny groups or drop them so every group has several leavers.',
      'Check that every group is followed over the same calendar window.',
    ],
    sliderHelp: {
      hr: { meaning: 'How much faster group B leaves than group A. 1 means no difference.', fromData: 'Compare average leaving rates of the two groups in your file, or use the gap you hope to detect.' },
    },
    params: [nSlider(20, 300, 100), { key: 'hr', label: 'How much faster group B leaves (1 = same)', min: 0.4, max: 3, step: 0.1, default: 1.8 }, rateSlider(), followSlider(18), lostSlider(0.2)],
    labels: { p: 'p-value', chi2: 'Test statistic', trueHr: 'True speed-up of group B', observed: 'Group B leavers seen', expected: 'Group B leavers expected if alike' },
    compute: (p, rng) => logRankRun(p, rng),
  },
};
export default detail;
