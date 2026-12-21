import type { MethodDetail } from '../../types';
import { colsSlider, gainRules, nmfRun, noiseSlider, rowsSlider, tex } from '../simDr';

const detail: MethodDetail = {
  id: 'nmf',
  analogy: 'Picture a paint shop with a few base colours. Every shade on the shelf is made by adding some of each base colour, never by taking colour away. NMF finds the base colours from the shelf. Because it only ever adds, each base colour looks like a real thing, such as "a topic of words" or "a kind of shopping trip".',
  formula: {
    latex: '\\sym{X}{X} \\approx \\sym{W}{W}\\,\\sym{H}{H}, \\qquad \\sym{W}{W} \\ge 0,\\ \\sym{H}{H} \\ge 0',
    symbols: {
      X: 'The table of non-negative numbers, such as word counts or spend, one row per document or customer',
      W: 'How much of each building block goes into each row',
      H: 'The building blocks: each one says how much each column contributes. No value is negative',
    },
    substituted: (o) => `\\text{PCA weights with no minus sign: } ${tex(o.values.baseline, 0)}\\%;\\ \\text{NMF: } 100\\%`,
  },
  howToUse: {
    inputs: ['A table in which every number is zero or more (counts, amounts, intensities)', 'The number of building blocks k to find', 'Rows on a similar scale: divide each row by its total, or use TF-IDF for text'],
    steps: [
      'Check that no value is negative. Shift or transform the table first if any are.',
      'Run NMF for several values of k, for example 3 to 12, and note the rebuild error for each.',
      'Read each building block by listing its top columns (top words, top products) and give it a plain name.',
      'Assign each row to its largest block for a segment, or keep the mix for a richer profile.',
    ],
  },
  keyMetrics: [
    { name: 'Reconstruction error', range: '0 or more', meaning: 'How far W times H is from the original table. It falls as k grows, so look for the point where it stops dropping fast.' },
    { name: 'Top columns per block', range: 'a list', meaning: 'The columns with the largest weights in a block. This is how you name it.' },
    { name: 'Sparsity of the row mix', range: '0 to 100%', meaning: 'The share of blocks a typical row does not use. High means each row is explained by a few blocks.' },
  ],
  benefits: [
    'Gives building blocks that look like real parts, so people can read and name them.',
    'Each row is a sum of blocks, with no cancelling, which matches how counts and spend add up.',
    'Rows can use several blocks at once, so it gives overlapping groups, not one forced group.',
  ],
  interpretingResults: {
    rules: gainRules(
      'removes minus signs',
      'PCA gives many building-block weights a minus sign, which are hard to read, and NMF removes them all',
      'PCA already gives almost no minus signs on this table, so NMF adds little readability'),
    answerTheQuestion: 'Yes, you get a few additive building blocks, each described by its biggest columns, and each row is a mix of them. If the blocks do not look like anything you recognise, change k.',
    nextAction: 'Name each block, check the sizes of the segments they imply, and compare k values. For text, compare the blocks with the topics you expect.',
  },
  fitsWhen: [
    'You want parts that people can read and name.',
    'Each row is a sum of blocks, as counts and spend add up.',
    'Rows may use several blocks at once.',
  ],
  assumptions: [
    { text: 'Every number is zero or more. Centred or standardised columns will not work.' },
    { text: 'No blank cells: fill or drop rows with missing values first.', check: 'few-missing' },
    { text: 'You choose the number of blocks, and the blocks change with it.' },
    { text: 'The answer depends on a random start, so run it several times and keep a stable result.' },
    { text: 'Data with real opposites, such as up and down, fits badly. Use at least 50 rows.' },
  ],
  alternatives: [
    { id: 'svd', pickWhen: 'When negative weights are fine and you want the fastest exact answer.' },
    { id: 'pca', pickWhen: 'When the table holds both positive and negative numbers.' },
  ],
  watchOutFor: [
    'It needs non-negative numbers. Centred or standardised columns will not work.',
    'The answer depends on the random start. Run it several times and keep a stable result.',
    'You must choose k, and the blocks change with it.',
    'It fits sums of positive parts. Data with real opposites, such as up and down, fits badly.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.decomposition import NMF

rng = np.random.default_rng(42)
H_true = rng.random((3, 20)) * (rng.random((3, 20)) < 0.4)     # 3 hidden building blocks over 20 columns
W_true = rng.random((150, 3)) ** 2                              # each row uses them in different amounts
X = W_true @ H_true + rng.random((150, 20)) * 0.02              # all numbers are zero or more

for k in (2, 3, 4, 5):
    m = NMF(n_components=k, init="nndsvda", max_iter=1000, random_state=42).fit(X)
    print(f"k={k}: rebuild error = {m.reconstruction_err_:.3f}")

m = NMF(n_components=3, init="nndsvda", max_iter=1000, random_state=42).fit(X)
print("smallest value in the blocks:", float(m.components_.min()))
for i, block in enumerate(m.components_):
    print(f"block {i} top columns:", np.argsort(block)[::-1][:4].tolist())
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Zero One Group',
      question: 'Which shopping patterns group the customers of a large Indonesian retailer, so that each customer segment gets its own persona?',
      whatTheyDid: 'Working with Stream Intelligence for one of Indonesia\'s retail giants, the team built a table of customer spend by product, category, timing and payment method, and ran NMF on it. The blocks became canonical shopping patterns, and each customer was described by a sparse mix of a few patterns.',
      sourceTitle: 'Customer Segmentation: Taking a Page out of the Computer Vision Book (Zero One Group blog)',
      sourceUrl: 'https://blog.zero-one-group.com/customer-segmentation-taking-a-page-out-of-the-computer-vision-book-af02155ccf53',
      year: 2020,
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.decomposition.NMF' },
  ],
  sandbox: {
    prep: ['Remove rows and columns that are all zero.', 'Divide each row by its total, or use TF-IDF for text.', 'Fill or drop blank cells.'],
    kind: 'nmf', mode: 'illustrative', headline: 'gain',
    params: [
      { key: 'parts', label: 'Building blocks behind the rows', min: 2, max: 4, step: 1, default: 3, meaning: 'How many positive building blocks make up the rows.', fromData: 'Count the topics, themes or spend patterns you expect, such as 3 product themes.' },
      colsSlider(),
      { key: 'overlap', label: 'How much the blocks overlap (0 = none)', min: 0, max: 1, step: 0.1, default: 0.2, meaning: 'How much each row mixes several blocks at once.', fromData: 'Count how many themes a typical row, such as one document or customer, touches.' },
      noiseSlider(0.5), rowsSlider(),
    ],
    labels: { gain: 'Building-block weights that NMF frees of a minus sign (points)', baseline: 'PCA, weights with no minus sign (%)', methodScore: 'NMF, weights with no minus sign (%)' },
    // Illustrative: the share of PCA weights with no minus sign is exact, and NMF has none by design. NMF itself is not run, so its fit is not modelled.
    compute: nmfRun,
  },
};
export default detail;
