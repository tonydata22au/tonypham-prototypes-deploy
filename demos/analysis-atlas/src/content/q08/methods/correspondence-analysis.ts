import type { MethodDetail } from '../../types';
import { caRun, tex } from '../simLat';

const detail: MethodDetail = {
  id: 'correspondence-analysis',
  analogy: 'Picture a table of how many people in each region bought each product. Hard to read as 20 numbers. Correspondence analysis draws a map: regions and products become dots, and a region lands close to the products it buys more than average. Dots near the middle are ordinary. Dots far from the middle, in the same direction, belong together.',
  formula: {
    latex: '\\sym{S}{S}_{ij} = \\frac{\\sym{p}{p_{ij}} - \\sym{r}{r_i}\\,\\sym{c}{c_j}}{\\sqrt{\\sym{r}{r_i}\\,\\sym{c}{c_j}}}, \\qquad \\sum_k \\sym{lam}{\\lambda_k} = \\frac{\\sym{chi}{\\chi^2}}{\\sym{n}{n}}',
    symbols: {
      S: 'The standardised gap between what you see in a cell and what you would see if rows and columns were unrelated',
      p: 'The share of all counts that fall in the cell in row i and column j',
      r: 'The share of all counts in row i, and likewise the column share c_j for column j',
      lam: 'The inertia on axis k: how much of the pattern that axis shows. The axes are ordered from largest to smallest',
      chi: 'The chi-square statistic of the table. Total inertia is this divided by the number of counts',
      n: 'The total number of counts in the table',
    },
    substituted: (o) => `\\text{total inertia } ${tex(o.values.total, 3)};\\ \\text{axis 1 shows } ${tex(o.values.axis1, 0)}\\%\\text{ of it}`,
  },
  howToUse: {
    inputs: ['A table of counts: rows are one category (region, brand), columns are another (product, attribute)', 'No empty rows or columns, and counts that are not tiny: merge rare categories first', 'At least 3 rows and 3 columns, or the map has only one axis'],
    steps: [
      'Check first that the rows and columns are related at all, with a chi-square test. If not, the map is noise.',
      'Run correspondence analysis and look at how much of the pattern the first two axes show.',
      'Plot rows and columns on the same map.',
      'Read the map: compare rows with rows, columns with columns, and read a row against a column only by direction from the middle.',
    ],
  },
  keyMetrics: [
    { name: 'Total inertia', range: '0 and up', meaning: 'The strength of the link between rows and columns. 0 means they are unrelated. It equals chi-square divided by the number of counts.' },
    { name: 'Share of inertia per axis', range: '0 to 100%', meaning: 'How much of the pattern each map axis shows. If the first two add up to 80% or more, a 2-D map is a fair picture.' },
    { name: 'Quality of each point', range: '0 to 100%', meaning: 'How well the map shows one row or column. A low value means do not read that dot.' },
  ],
  benefits: [
    'Turns a table of counts into one picture that anyone can read.',
    'Needs no model of the data, only the counts.',
    'Shows rows and columns together, so it is a natural brand map.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the chi-square test of the table gives p under 0.05', metric: 'p', op: 'lt', value: 0.05, means: 'the rows and columns are related, so the map shows a pattern worth reading' },
      { when: 'the chi-square test of the table gives p of 0.05 or more', metric: 'p', op: 'gte', value: 0.05, means: 'no evidence that rows and columns are related: a map would only draw noise' },
    ],
    answerTheQuestion: 'Yes, some categories belong together when the table passes the chi-square test and the first two axes show most of the pattern. The map tells you which ones.',
    nextAction: 'Name each axis from the dots at its two ends, then compare against the raw table for the two or three links that matter.',
  },
  fitsWhen: [
    'You have a table of counts for two categories, such as region by product.',
    'You want one picture anyone can read.',
    'You want rows and columns on one map, like a brand map.',
  ],
  assumptions: [
    { text: 'Your table has at least 3 rows and at least 3 columns, or the map has only one axis.' },
    { text: 'No empty rows or columns, and counts are not tiny. Merge rare categories first.' },
    { text: 'Read direction from the middle of the map, not the closeness of a row dot to a column dot.' },
  ],
  alternatives: [
    { id: 'pca', pickWhen: 'When your columns are numbers, not counts of categories.' },
    { id: 'latent-class-analysis', pickWhen: 'When you suspect hidden types behind many categorical answers.' },
  ],
  cues: { sql: 'SELECT region, product, COUNT(*) AS n FROM orders GROUP BY region, product; gives the cross-table of counts.' },
  watchOutFor: [
    'Distance between a row dot and a column dot is not a true distance. Read direction from the middle, not closeness.',
    'With a lot of counts, even a tiny link passes the test. Read total inertia to see if it is large enough to matter.',
    'Rare categories jump to the edge of the map. Merge them or leave them out.',
    'The axes are not named for you, and their sign is arbitrary: left and right can flip between runs.',
  ],
  python: {
    snippet: `import numpy as np

# Rows: regions. Columns: products. Cells: number of customers.
T = np.array([[60, 20, 15],
              [25, 55, 20],
              [18, 22, 50],
              [30, 28, 32]], dtype=float)
n = T.sum()
P = T / n
r, c = P.sum(axis=1), P.sum(axis=0)

S = (P - np.outer(r, c)) / np.sqrt(np.outer(r, c))     # standardised residuals
U, s, Vt = np.linalg.svd(S, full_matrices=False)
inertia = s ** 2

print("total inertia:", round(float(inertia.sum()), 4))
print("share per axis (%):", np.round(100 * inertia / inertia.sum(), 1))
rows = (U * s) / np.sqrt(r)[:, None]                  # row coordinates on each axis
print("row coordinates, first two axes:")
print(np.round(rows[:, :2], 2))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Tim Bock, writing in Greenbook (market research)',
      question: 'Which brands in the Australian carbonated soft drink market own which attributes, and how does one brand, Lift, stand apart?',
      whatTheyDid: 'The author built a correspondence analysis map of a segment of the Australian carbonated soft drink market from a brand association table. The page says it is a "go to" tool for displaying such tables. He then rotated the map to focus on one brand.',
      outcome: 'The first map showed 77.5% + 17% = 95% of the pattern in two dimensions. Rotating it to focus on Lift raised the quality for Lift to 100% and showed it was more on its own and linked to "Refreshes".',
      sourceTitle: 'Rotate Your Correspondence Analysis to Better Understand Your Brand Positioning (Greenbook)',
      sourceUrl: 'https://www.greenbook.org/insights/research-methodologies/rotate-your-correspondence-analysis-to-better-understand-your-brand-positioning',
      year: 2019,
    },
  ],
  repos: [
    { fullName: 'MaxHalford/prince', role: 'implements', module: 'prince.CA', note: 'Also prince.MCA for several categorical columns' },
  ],
  sandbox: {
    prep: ['Build a cross-table of counts from your data.', 'Merge rare categories into broader ones.', 'Remove empty rows and columns.'],
    kind: 'correspondence-analysis', mode: 'real', headline: 'total',
    params: [
      { key: 'rows', label: 'Row categories (for example regions)', min: 3, max: 5, step: 1, default: 4, meaning: 'How many categories run down the table.', fromData: 'Count the distinct values in the column you use for table rows, such as region.' },
      { key: 'cols', label: 'Column categories (for example products)', min: 3, max: 5, step: 1, default: 4, meaning: 'How many categories run across the table.', fromData: 'Count the distinct values in the column you use for table columns, such as product.' },
      { key: 'count', label: 'Number of counts in the table', min: 100, max: 1000, step: 100, default: 400, meaning: 'How many items, such as orders, are counted in the whole table.', fromData: 'Add up all the cells of your cross-table, or count the rows of the source file.' },
      { key: 'pull', label: 'How strongly rows and columns pull toward each other (0 = unrelated)', min: 0, max: 1, step: 0.1, default: 0.5, meaning: 'How strongly the row and column categories are linked.', fromData: 'Compare cell counts with what row and column totals alone would give; large gaps mean strong links.' },
    ],
    labels: { total: 'Total inertia (0 = rows and columns unrelated)', axis1: 'Share of the pattern on axis 1 (%)', chi2: 'Chi-square of the table', p: 'p-value of the chi-square test' },
    // Real: principal inertias by eigen-decomposition of the standardised residuals, and chi-square from the same table (src/lib/stats/dimred.ts), tested against numpy and scipy.
    compute: caRun,
  },
};
export default detail;
