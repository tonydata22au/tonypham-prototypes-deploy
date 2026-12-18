import { tost, twoSampleT } from '../../../lib/stats/parametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'tost',
  analogy: 'A cheaper supplier says its bolts are "the same" as the old ones. A normal test that finds no difference does not prove they match: it may just lack data. TOST turns the question round. You set how close counts as "the same" (say within 2 mm). Then you must show the gap is inside that band at both ends.',
  formula: {
    latex: '\\text{pass if both: }\\ \\dfrac{\\sym{d}{d} - (-\\sym{delta}{\\Delta})}{\\sym{se}{SE}} > t_{crit}\\ \\text{ and }\\ \\dfrac{\\Delta - d}{SE} > t_{crit}',
    symbols: {
      d: 'The gap between the two group averages',
      delta: 'The widest gap you are willing to call "the same" (the equivalence margin)',
      se: 'The standard error of the gap',
    },
    substituted: (o, p) => `d = ${tex(o.values.diff)},\\ \\Delta = ${tex(p.margin, 1)},\\ p_{TOST} = ${tex(o.values.p, 3)}`,
  },
  howToUse: {
    inputs: ['Two separate groups of numbers', 'An equivalence margin: the biggest gap you would still call "the same", fixed before you look at the data', 'Enough people to show the gap is smaller than the margin'],
    steps: [
      'Decide the margin first, in real units, with the people who care about the decision.',
      'Run two one-sided tests: one that the gap is above −margin, one that it is below +margin.',
      'Take the larger of the two p-values. If it is under 0.05, the groups count as equivalent.',
      'Report the gap and its range alongside the margin.',
    ],
  },
  keyMetrics: [
    { name: 'TOST p-value', range: '0 to 1', meaning: 'The larger of the two one-sided p-values. Below 0.05 means the gap sits inside the margin.' },
    { name: 'Equivalence margin', range: 'your choice, in data units', meaning: 'The widest gap you would still call the same. A decision, not something the data decides.' },
    { name: 'Observed gap', range: 'same units as your data', meaning: 'How far apart the two averages are in your sample.' },
  ],
  benefits: [
    'Can show two things are the same, which an ordinary "no significant difference" result never does.',
    'Forces the team to agree up front what "close enough" means.',
    'Fits migrations, cheaper suppliers and "does this change do no harm" questions.',
  ],
  interpretingResults: {
    rules: pRules(
      'equivalent: the gap is inside the margin, so the two groups count as the same for your purposes',
      'cannot call them the same yet: the gap may be bigger than the margin, or there is not enough data',
    ),
    answerTheQuestion: 'Yes, the two are equivalent when the TOST p-value is small. It is a claim about the margin you chose, not about exact equality.',
    nextAction: 'If not equivalent, check whether the margin is realistic and whether more data is needed. If equivalent, record the margin you used next to the result.',
  },
  watchOutFor: [
    'The margin drives everything. Choosing it after seeing the data defeats the test.',
    'A failed TOST does not mean the groups differ. It may only mean you need more data.',
    'You need more people than for an ordinary difference test, particularly with a tight margin.',
    'Equivalence to your margin is not equality. Say "within ±X", not "identical".',
  ],
  fitsWhen: [
    "You want to show a new version, supplier or process is as good as the old one.",
    "You can agree up front what \"close enough\" means in your own units.",
    "You need to show a change does no harm, not only look for a difference.",
  ],
  assumptions: [
    { text: "Each group is roughly bell-shaped.", check: 'roughly-normal' },
    { text: "Each group has enough values, often 20 or more, to show the gap is smaller than the margin.", check: 'min-rows-per-group' },
    { text: "The column holds real measurements, such as spend or minutes, where an average makes sense.", check: 'interval-scale' },
    { text: "You set the equivalence margin before looking at the data." },
    { text: "No person or item sits in both groups." },
  ],
  alternatives: [
    { id: "two-sample-t-test", pickWhen: "When you only need to know whether the groups differ at all." },
    { id: "welchs-t-test", pickWhen: "When the groups vary by different amounts and you only look for a difference." },
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.stats.weightstats import ttost_ind

rng = np.random.default_rng(42)
old = rng.normal(100, 8, 60)
new = rng.normal(100.5, 8, 60)     # the true gap is tiny
p, lower, upper = ttost_ind(new, old, low=-4, upp=4, usevar="pooled")
print(f"TOST p = {p:.4g}  (below 0.05 means equivalent within +/-4)")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Microsoft', year: 2021,
      question: 'How can an experimentation platform alert owners when a metric moves outside an acceptable band in treatment versus control?',
      whatTheyDid: 'Microsoft\'s experimentation platform (ExP) modifies the classic equivalence test so the null hypothesis is that the metric movement is within a pre-specified band. It uses two one-sided tests (TOST) to compute the p-values that trigger alerts.',
      sourceTitle: 'Alerting in Microsoft\'s Experimentation Platform (ExP) (Microsoft Research)',
      sourceUrl: 'https://www.microsoft.com/en-us/research/articles/alerting-in-microsofts-experimentation-platform-exp/',
    },
    {
      kind: 'typical',
      question: 'Did moving the site to a new server leave page-load times unchanged?',
      whatTheyDid: 'An engineer measures load times on the old and new server, sets the margin at 50 ms before looking. The engineer then uses TOST to show the gap is smaller than that, so the migration did no harm.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.weightstats.ttost_ind' },
    { fullName: 'Lakens/TOSTER', role: 'implements', module: 'TOSTER (R package)' },
  ],
  keyPaper: {
    title: 'Equivalence Tests: A Practical Primer for t Tests, Correlations, and Meta-Analyses',
    authors: 'Daniël Lakens',
    year: 2017,
    url: 'https://pubmed.ncbi.nlm.nih.gov/28736600/',
  },
  sandbox: {
    prep: ["Write down the margin, in your own units, before you open the data.", "Put the numbers in one column and the group label in another.", "Delete blank cells and rows missing a group label."],
    kind: 'tost', mode: 'real', headline: 'p',
    params: [
      { key: 'diff', label: 'True gap between the groups', min: -10, max: 10, step: 0.25, default: 0.5, meaning: "How far apart the two groups' true averages are.", fromData: "Group A's average minus group B's average in your own file." },
      { key: 'sd', label: 'Spread within each group', min: 1, max: 20, step: 0.5, default: 8, meaning: "How much values vary inside each group.", fromData: "The standard deviation of the column within one group." },
      { key: 'n', label: 'People per group', min: 3, max: 100, step: 1, default: 60, meaning: "How many people or items each group has.", fromData: "Count the rows for each group label." },
      { key: 'margin', label: 'Equivalence margin (±)', min: 0.5, max: 10, step: 0.25, default: 4, meaning: "The biggest gap you would still call the same.", fromData: 'Use the spend column: pick a margin such as 2 percent of its average, agreed before you look.' },
    ],
    labels: { p: 'TOST p-value', diff: 'Observed gap', diffP: 'p-value of an ordinary difference test' },
    compute: (p, rng) => {
      const z = pools(rng, 2), a = take(z[0], p.n, 100 + p.diff, p.sd), b = take(z[1], p.n, 100, p.sd);
      const r = tost(a, b, -p.margin, p.margin);
      return { values: { p: r.p, diff: r.diff, se: r.se, diffP: twoSampleT(a, b, true).p }, chart: groupsChart([['Group A', a], ['Group B', b]]) };
    },
  },
};
export default detail;
