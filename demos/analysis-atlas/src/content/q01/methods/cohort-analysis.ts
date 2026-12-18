import type { MethodDetail } from '../../types';
import { tableChart, tex, unifs } from '../sim';

const detail: MethodDetail = {
  id: 'cohort-analysis',
  analogy: 'Think of school year groups. To learn whether a school keeps getting better, you do not compare "all students now" with "all students last year". You follow each intake year on its own and ask how many are still there after one year, two years, three. A cohort analysis does that with customers.',
  formula: {
    latex: '\\sym{R}{R_{c,m}} = \\dfrac{\\sym{a}{a_{c,m}}}{\\sym{N}{N_c}}',
    symbols: {
      R: 'The retention rate of cohort c in month m: the share still active',
      a: 'How many people in cohort c are active in month m',
      N: 'How many people were in cohort c when it started',
    },
    substituted: (o) => `\\text{average retention at the last month} = ${tex(o.values.lastRetention * 100, 0)}\\%`,
  },
  howToUse: {
    inputs: ['One row per person and event, with a date', 'A rule for which group each person belongs to (usually the month they signed up or first bought)', 'A definition of "still active" (a purchase, a login)'],
    steps: [
      'Put each person in the cohort of the month they started.',
      'For each cohort, count how many are active in month 0, month 1, month 2 and so on.',
      'Divide each count by the cohort\'s starting size to get the retention rate.',
      'Read across a row to see one cohort fade, and down a column to see whether newer cohorts do better than older ones.',
    ],
  },
  keyMetrics: [
    { name: 'Retention rate', range: '0% to 100%', meaning: 'The share of a cohort still active after m months.' },
    { name: 'Month-1 retention', range: '0% to 100%', meaning: 'The first big drop. It often matters more than any later one.' },
    { name: 'Newest cohort vs oldest cohort', range: 'any sign', meaning: 'Whether recent changes to the product or service helped keep people.' },
  ],
  benefits: [
    'Separates "we are growing" from "our customers stay", which one total cannot do.',
    'Shows whether a change made things better, by comparing cohorts before and after.',
    'Shows exactly when people leave, so you know where to look.',
    'Needs only a start date, an activity date and a count.',
  ],
  interpretingResults: {
    rules: [
      { when: 'average retention at the last month is 60% or more', metric: 'lastRetention', op: 'gte', value: 0.6, means: 'most people stay: retention is healthy' },
      { when: 'it is between 30% and 60%', metric: 'lastRetention', op: 'gte', value: 0.3, means: 'about half leave: look for what keeps the people who stay' },
      { when: 'it is below 30%', metric: 'lastRetention', op: 'lt', value: 0.3, means: 'most people leave: find out what goes wrong early on' },
    ],
    answerTheQuestion: 'Cohort analysis answers "do people who joined at the same time stay, and are newer groups doing better?".',
    nextAction: 'Find the month where the biggest drop happens, then look at what those people did or did not do before they left.',
  },
  fitsWhen: [
    'You need to separate "we are growing" from "our customers stay".',
    'You want to know whether a change made things better, by comparing cohorts before and after.',
    'You want to see exactly when people leave.',
  ],
  assumptions: [
    { text: 'Each cohort has enough people: 8 of 12 staying is not a trend.', check: 'min-rows-per-group' },
    { text: 'The start event fits the buying habit: use first purchase rather than sign-up where they differ.' },
    { text: 'The period length fits how people buy. Daily cohorts add noise to a monthly habit.' },
  ],
  alternatives: [
    { id: 'rfm', pickWhen: 'When you want to score customers by recent behaviour at one point in time.' },
    { id: 'pareto-abc', pickWhen: 'When you want to know which customers or items carry most of the total.' },
  ],
  cues: { sql: 'SELECT cohort_month, months_since, COUNT(DISTINCT customer_id) AS active FROM activity GROUP BY 1, 2;', tool: 'Pivot table: cohort month in rows, months since start in columns, count of customers as values.' },
  watchOutFor: [
    'Small cohorts give noisy rates: 8 of 12 staying is not a trend.',
    'Choosing the wrong start event, such as sign-up instead of first purchase, can make retention look above 100%.',
    'The month length has to fit how people actually buy. Daily cohorts add noise to a monthly habit.',
    'Cohorts show what happened, not why. A change in who you attract looks like a change in retention.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd

rng = np.random.default_rng(42)
n = 600
cohort = rng.integers(0, 4, n)                         # month each person joined (0-3)
months_active = rng.geometric(0.35, n) - 1             # how many months they stayed
rows = [(c, m) for c, k in zip(cohort, months_active) for m in range(min(k, 3) + 1)]
df = pd.DataFrame(rows, columns=["cohort", "month"])
table = df.pivot_table(index="cohort", columns="month", aggfunc="size")
print((table.div(table[0], axis=0) * 100).round(0))   # retention % by cohort and month
`,
    packages: ['numpy', 'pandas'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Are the customers we signed up this spring more loyal than last year\'s?',
      whatTheyDid: 'A subscription team groups customers by the month they joined and counts how many are still paying after 1, 3 and 6 months. Spring cohorts that keep more people at month 3 than last year\'s show that the new onboarding flow worked.',
    },
  ],
  repos: [
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'pandas.DataFrame.pivot_table' },
  ],
  sandbox: {
    prep: ['Give every person one start date and one cohort.', 'Define what counts as "still active", such as a purchase or a login.', 'Choose a period length that fits how people buy.'],
    sliderHelp: {
      customers: { meaning: 'How many new customers each monthly group starts with.', fromData: 'Count the customers whose first order or sign-up falls in one month.' },
      dropoff: { meaning: 'The share of each cohort that stops being active every month.', fromData: 'Take 100 percent minus the month-one retention rate of an older cohort.' },
      improvement: { meaning: 'How much better each newer cohort keeps its customers than the one before.', fromData: 'Compare month-one retention of your latest cohort with the one before it.' },
      months: { meaning: 'How many months you follow each cohort.', fromData: 'Count the months between your oldest cohort\'s start and today.' },
      cohorts: { meaning: 'How many monthly cohorts you compare side by side.', fromData: 'Count the distinct sign-up months in your data.' },
    },
    kind: 'cohort-analysis', mode: 'illustrative', headline: 'lastRetention',
    params: [
      { key: 'customers', label: 'Customers per cohort', min: 50, max: 300, step: 10, default: 200 },
      { key: 'dropoff', label: 'Share leaving each month', min: 0, max: 0.6, step: 0.05, default: 0.25 },
      { key: 'improvement', label: 'How much newer cohorts improve', min: 0, max: 0.5, step: 0.05, default: 0.1 },
      { key: 'months', label: 'Months to follow', min: 2, max: 6, step: 1, default: 4 },
      { key: 'cohorts', label: 'Number of cohorts', min: 2, max: 4, step: 1, default: 4 },
    ],
    labels: { lastRetention: 'Average retention at the last month', firstCohort: 'Oldest cohort at the last month', newestCohort: 'Newest cohort at the last month' },
    // Illustrative: each person stays or leaves by a fixed draw, so the table is simulated; the retention rule (active ÷ starting size) is the real one.
    compute: (p, rng) => {
      const u = unifs(rng, 4), n = Math.round(p.customers), months = Math.round(p.months), k = Math.round(p.cohorts);
      const rows = Array.from({ length: k }, (_, c) => {
        const leave = Math.max(0, p.dropoff * (1 - p.improvement * c));
        return Array.from({ length: months + 1 }, (_, m) => u[c].slice(0, n).filter((x) => x <= (1 - leave) ** m).length / n);
      });
      const last = rows.map((r) => r[months]);
      return {
        values: { lastRetention: last.reduce((a, b) => a + b, 0) / k, firstCohort: last[0], newestCohort: last[k - 1] },
        chart: tableChart(['Cohort', ...Array.from({ length: months + 1 }, (_, m) => `Month ${m}`)], rows.map((r, c) => [`Cohort ${c + 1}`, ...r.map((v) => `${Math.round(v * 100)}%`)])),
      };
    },
  },
};
export default detail;
