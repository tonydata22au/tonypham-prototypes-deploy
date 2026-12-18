import type { MethodDetail } from '../../types';
import { tableChart } from '../sim';

const detail: MethodDetail = {
  id: 'survey-data-checks',
  analogy: 'A customs officer checks each parcel against a short list: the weight is above zero, the address is filled in, the contents match the label. A data check list does the same for every survey row, and tells you which rule a row broke.',
  formula: {
    latex: '\\sym{flag}{\\text{flag}_i} = \\max_k\\ \\sym{fail}{\\text{fail}_k(\\text{row}_i)} \\qquad \\sym{share}{\\text{share flagged}} = \\dfrac{\\sum_i \\text{flag}_i}{\\sym{N}{N}}',
    symbols: {
      flag: 'Whether row i is flagged: it is flagged when any rule fails',
      fail: 'Whether rule k fails on row i: yes or no',
      share: 'The share of rows that break at least one rule',
      N: 'The number of rows in the survey file',
    },
    substituted: (o, p) => `\\text{rows flagged} = ${o.values.caught} \\text{ of } ${p.rows}\\ \\ (\\text{broken rows with no rule} = ${o.values.missed})`,
  },
  howToUse: {
    inputs: ['A table with one row per respondent and one column per question', 'The questionnaire, with its allowed answers and skip rules', 'Any number of rows'],
    steps: [
      'Write a range rule for each question: the allowed values or the limits, such as ages 18 to 99.',
      'Write a routing rule for each skip: if Q3 is No, then Q4 must be blank.',
      'Write a consistency rule for answers that cannot both be true, such as 25 years in a job at age 19.',
      'Run every rule, list the failures by rule and row, and fix, blank or drop each row with a note.',
    ],
  },
  keyMetrics: [
    { name: 'Rows flagged', range: '0 to all rows', meaning: 'How many rows break at least one rule.' },
    { name: 'Failures by rule type', range: '0 or more per type', meaning: 'Whether the problems are range, routing or consistency errors, which points to their cause.' },
    { name: 'Broken rows with no rule', range: '0 or more', meaning: 'Errors that no rule covers yet: the sign that your rule list is incomplete.' },
  ],
  benefits: [
    'Stops impossible answers from moving averages and totals.',
    'Finds broken skip logic in the survey tool, not just bad respondents.',
    'The rules are plain and reviewable, and you can reuse them for the next wave.',
    'Each failure names the rule it broke, so fixes are quick.',
  ],
  interpretingResults: {
    rules: [
      { when: 'no row is broken', metric: 'broken', op: 'lt', value: 1, means: 'nothing to find: any flag would be a false alarm' },
      { when: 'some broken rows have no rule', metric: 'missed', op: 'gte', value: 1, means: 'a kind of error has no rule yet: add range, routing and consistency rules until every type is covered' },
      { when: 'every broken row was caught', metric: 'missed', op: 'lt', value: 1, means: 'the rule list covers every kind of error in this file: fix or remove the flagged rows' },
    ],
    answerTheQuestion: 'Survey data checks answer "which rows hold impossible, mis-routed or contradictory answers, and which rule caught each one?".',
    nextAction: 'Fix errors at the source where you can. If a rule fails on many rows, check the questionnaire logic before you blame respondents.',
  },
  fitsWhen: [
    'You are about to analyse survey or form data and want to catch impossible values first.',
    'Your survey has skip logic, and you must confirm that respondents saw the right questions.',
    'Two answers can contradict each other, such as age and years in a job.',
  ],
  assumptions: [
    { text: 'You can state each rule in plain words from the questionnaire.' },
    { text: 'A failing rule means a real error, not a rare but true answer.' },
    { text: 'You know which fix applies: correct the value, blank it, or drop the row.' },
  ],
  alternatives: [
    { id: 'iqr', pickWhen: 'When values are possible but look extreme, and no rule describes what a bad value looks like.' },
    { id: 'isolation-forest', pickWhen: 'When rows are odd only in combination across columns, and no single rule describes them.' },
  ],
  cues: {
    tool: 'In Excel, add a helper column such as =AND(B2>=18, B2<=99) and filter for FALSE. Data > Data Validation stops bad entries at the point of typing.',
    sql: 'SELECT id FROM survey WHERE age NOT BETWEEN 18 AND 99 OR (employed = \'no\' AND hours IS NOT NULL) OR years_in_job > age - 16;',
  },
  fixedConstants: [],
  watchOutFor: [
    'A rule finds only the errors you thought of. An error with no rule passes without notice.',
    'Odd but possible values pass every rule. Pair these checks with an outlier method.',
    'A rule that fails on many rows often points to a broken questionnaire, not careless respondents.',
    'Rules that are too strict flag true answers. Test each rule on rows you know are valid.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd

rng = np.random.default_rng(42)
n = 40
df = pd.DataFrame({
    'age': rng.integers(18, 70, n),
    'employed': rng.choice(['yes', 'no'], n),
    'hours': rng.integers(10, 50, n).astype(float),
    'satisfaction': rng.integers(1, 6, n),
    'years_in_job': rng.integers(0, 3, n),
})
df.loc[df.employed == 'no', 'hours'] = np.nan          # skip logic: only workers see the hours question
df.loc[[3, 9], 'age'] = [7, 140]                       # impossible ages
df.loc[[5], 'satisfaction'] = 9                        # off the 1-to-5 scale
df.loc[[12], ['employed', 'hours']] = ['no', 30.0]     # answered a question they should have skipped
df.loc[[20], ['age', 'years_in_job']] = [19, 25]       # 25 years in a job at age 19

rules = {
    'age in range': df.age.between(18, 99),
    'satisfaction on scale': df.satisfaction.between(1, 5),
    'hours skipped if not employed': ~((df.employed == 'no') & df.hours.notna()),
    'years in job fit the age': df.years_in_job <= df.age - 16,
}
fails = pd.DataFrame({k: ~v for k, v in rules.items()})
print(fails.sum().to_string())
print(f"rows flagged: {int(fails.any(axis=1).sum())} of {n}")
`,
    packages: ['numpy', 'pandas'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Before we report average satisfaction, can we trust that every answer is possible and that every respondent saw the right questions?',
      whatTheyDid: 'An analyst lists the questionnaire rules as range, routing and consistency checks, runs them on the export, and sends the failures by rule to the survey team. Most failures trace back to one skip rule that was set up wrongly.',
    },
  ],
  repos: [
    { fullName: 'data-cleaning/validate', role: 'implements', note: 'Validation rules written as plain R expressions.' },
    { fullName: 'unionai-oss/pandera', role: 'implements', note: 'Schema checks for pandas data frames.' },
  ],
  sandbox: {
    prep: ['List every question with its allowed answers.', 'List every skip rule from the questionnaire.', 'Write down pairs of answers that cannot both be true.'],
    kind: 'survey-data-checks', mode: 'illustrative', headline: 'caught',
    params: [
      { key: 'rows', label: 'Survey rows', min: 30, max: 100, step: 1, default: 60,
        meaning: 'How many respondents are in the file.', fromData: 'Count the rows in your survey export, not counting the header.' },
      { key: 'badRange', label: 'Rows with an out-of-range answer', min: 0, max: 8, step: 1, default: 3,
        meaning: 'How many rows hold an impossible value, such as an age of 140.', fromData: 'Sort each numeric column and count the rows outside the limits in the questionnaire.' },
      { key: 'badRouting', label: 'Rows that break skip logic', min: 0, max: 8, step: 1, default: 3,
        meaning: 'How many rows answered a question they should have skipped, or skipped one they should have answered.', fromData: 'For each skip rule, count the rows where the gate question and the follow-up disagree.' },
      { key: 'badConsistent', label: 'Rows with contradictory answers', min: 0, max: 8, step: 1, default: 2,
        meaning: 'How many rows hold two answers that cannot both be true.', fromData: 'Cross two related columns, such as age and years in a job, and count the impossible combinations.' },
      { key: 'covered', label: 'Kinds of rule you wrote (0 to 3)', min: 0, max: 3, step: 1, default: 2,
        meaning: 'How many of the three kinds of rule you wrote: range first, then routing, then consistency.', fromData: 'Count the kinds in your rule list: range, routing and consistency.' },
    ],
    labels: { caught: 'Broken rows flagged', broken: 'Rows that are broken', missed: 'Broken rows with no rule', share: 'Rows flagged (%)' },
    // Illustrative: a rule can only catch the kind of error it was written for, so coverage decides what is found.
    compute: (p) => {
      const kinds: [string, number][] = [['Out of range', p.badRange], ['Skip logic', p.badRouting], ['Contradictions', p.badConsistent]];
      const rows = kinds.map(([label, n], i) => [label, n, i < p.covered ? n : 0] as [string, number, number]);
      const broken = rows.reduce((s, r) => s + r[1], 0), caught = rows.reduce((s, r) => s + r[2], 0);
      return {
        values: { caught, broken, missed: broken - caught, share: (100 * caught) / Math.round(p.rows) },
        chart: tableChart(['Kind of error', 'Rows broken', 'Rows flagged'], rows),
      };
    },
  },
};
export default detail;
