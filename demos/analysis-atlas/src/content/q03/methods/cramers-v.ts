import { cramersV } from '../../../lib/stats/association';
import type { MethodDetail } from '../../types';
import { tableChart } from '../../q02/sim';
import { labelParams, labelTable, tex, twoLabels } from '../sim';

const detail: MethodDetail = {
  id: 'cramers-v',
  analogy: 'Make a grid of how many people fall into each pair of categories, such as region by plan. If the numbers match what chance would give, the columns are unrelated. Cramér\'s V measures how far the real grid is from that, on a scale from 0 to 1.',
  formula: {
    latex: '\\sym{V}{V} = \\sqrt{\\dfrac{\\sym{chi}{\\chi^2}}{\\sym{n}{n}\\,(\\sym{k}{k} - 1)}}',
    symbols: {
      V: 'Cramér\'s V, from 0 (unrelated) to 1 (one column fully decides the other)',
      chi: 'The chi-square number: how far the grid is from what chance would give',
      n: 'The number of people in the grid',
      k: 'The smaller of the number of rows and the number of columns',
    },
    substituted: (o) => `V = \\sqrt{\\dfrac{${tex(o.values.chi2, 1)}}{${tex(o.values.n, 0)} \\times (${tex(o.values.k, 0)} - 1)}} = ${tex(o.values.v)}`,
  },
  howToUse: {
    inputs: ['Two columns of categories, such as region and plan', 'Enough people that most grid cells expect at least 5', 'Unordered categories (use a rank method for ordered ones)'],
    steps: [
      'Count the people in each pair of categories to make the grid.',
      'Work out the chi-square number for the grid.',
      'Divide by the number of people times (k − 1), then take the square root. That is V.',
      'Read V for strength and the chi-square p-value for whether it could be chance.',
    ],
  },
  keyMetrics: [
    { name: 'V', range: '0 to 1', meaning: '0 means the columns are unrelated, 1 means knowing one tells you the other exactly. It has no sign, because categories have no direction.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often pure chance would give a grid this lopsided. A big sample can make a tiny V look "significant".' },
    { name: 'Table size (k)', range: '2 or more', meaning: 'Rule-of-thumb cut-offs for V shift with k, so compare V only between tables of the same shape.' },
  ],
  benefits: [
    'Turns a chi-square test into a strength score you can compare across pairs of columns.',
    'Works for any number of categories on either side.',
    'Always lands between 0 and 1, so it is easy to rank many pairs.',
  ],
  interpretingResults: {
    rules: [
      { when: 'V is 0.5 or higher', metric: 'v', op: 'gte', value: 0.5, means: 'strong link: knowing one column tells you a lot about the other' },
      { when: 'V is 0.3 to 0.5', metric: 'v', op: 'gte', value: 0.3, means: 'moderate link: the columns clearly go together, with many exceptions' },
      { when: 'V is 0.1 to 0.3', metric: 'v', op: 'gte', value: 0.1, means: 'weak link: a pattern exists but is small' },
      { when: 'V is below 0.1', metric: 'v', op: 'lt', value: 0.1, means: 'almost no link: the columns look unrelated' },
    ],
    answerTheQuestion: 'Yes, the two category columns are linked when V is clearly above 0 and the p-value is small. How strongly is V itself.',
    nextAction: 'Look at the grid to see which pairs of categories drive the link. If one column is a yes-or-no you want to predict, move on to logistic regression.',
  },
  watchOutFor: [
    'V can only be trusted when the grid has enough people. Cells that expect fewer than 5 inflate it.',
    'Very uneven category sizes can cap V below 1 even for a perfect link.',
    'It says how strong the link is, not which way it points. Read the grid for that.',
    'Cut-offs such as "0.3 is moderate" are rules of thumb that depend on the table size.',
  ],
  python: {
    snippet: `import numpy as np
from scipy.stats.contingency import association, crosstab

rng = np.random.default_rng(42)
region = rng.integers(0, 3, 300)
plan = np.where(rng.random(300) < 0.5, region, rng.integers(0, 3, 300))  # half follow their region

_, table = crosstab(region, plan)
print(table)
print(f"Cramer's V = {association(table, method='cramer'):.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Middle East Technical University', year: 2021,
      question: 'Do a student\'s education level, faculty or social media time relate to whether they would spend time in the Metaverse, and how strongly?',
      whatTheyDid: 'A survey of 381 Turkish university students in December 2021 tested demographic variables against willingness to spend time in the Metaverse with Fisher\'s exact tests. The survey reported Cramér\'s V with a 95% interval as the effect size for each pair.',
      outcome: 'For example, education level had V = 0.0396 and daily social media time V = 0.0787, both not significant.',
      sourceTitle: 'Perceptions of the Metaverse at the Peak of the Hype Cycle: A Cross-Sectional Study Among Turkish University Students (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2512.17750',
    },
    {
      kind: 'typical',
      question: 'Which customer details are linked to the plan people choose?',
      whatTheyDid: 'An analyst makes a grid of plan by region, plan by channel and plan by device, then computes Cramér\'s V for each. Because V is on the same 0 to 1 scale for every grid, they can rank the columns and look into the strongest first.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.contingency.association' },
    { fullName: 'shakedzy/dython', role: 'implements', module: 'dython.nominal.cramers_v' },
  ],
  fitsWhen: ["You want a strength score for two category columns, not only a yes-or-no test.", "You want to compare many pairs of columns on the same 0 to 1 scale.", "Either column has more than two categories."],
  assumptions: [
    { text: "Most cells in the grid expect at least 5 people. Smaller cells inflate V." },
    { text: "The categories have no order. For ordered ones, use a rank method." },
    { text: "Category sizes are not very uneven, because that caps V below 1 even for a perfect link." },
  ],
  alternatives: [
    { id: "chi-square", pickWhen: "When you only need to know whether the link could be chance." },
    { id: "phik", pickWhen: "When your table mixes numbers and categories." },
    { id: "mutual-information", pickWhen: "When you want a score based on information, not on counts." },
  ],
  cues: {"tool": "In a pivot table, put one column in rows and the other in columns, then check the counts."},
  sandbox: {
    prep: ["Remove rows where either category is blank.", "Merge tiny categories so most grid cells hold at least 5 people.", "Count people in each pair of categories to make the grid."],
    kind: 'cramers-v', mode: 'real', headline: 'v', params: labelParams(),
    labels: { v: 'V', chi2: 'χ²', p: 'p-value', n: 'People' },
    compute: (p, rng) => {
      const { a, b, k } = twoLabels(p, rng), t = labelTable(a, b, k), r = cramersV(t);
      return {
        values: { v: r.v, chi2: r.chi2, p: r.p, n: r.n, k: Math.min(t.length, t[0]?.length ?? 0) },
        chart: tableChart(['Column A \\ B', ...(t[0] ?? []).map((_, j) => `B${j + 1}`)], t.map((row, i) => [`A${i + 1}`, ...row])),
      };
    },
  },
};
export default detail;
