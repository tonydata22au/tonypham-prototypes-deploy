import type { MethodDetail } from '../../types';
import { anyShape, shapeParams, shapeRules } from '../sim';

const detail: MethodDetail = {
  id: 'chatterjee-xi',
  analogy: 'Line the rows up from smallest to largest X and look at their Y values in that order. If Y is a function of X, neighbours in the line have similar Y, so the line of Y values runs smoothly. If Y is unrelated, it jumps about. Xi measures how smooth that run is.',
  formula: {
    latex: '\\sym{xi}{\\xi_n} = 1 - \\dfrac{3 \\sum_{i=1}^{\\sym{n}{n}-1} \\left| \\sym{r}{r_{i+1}} - r_i \\right|}{n^2 - 1}',
    symbols: {
      xi: 'The xi score: near 0 for unrelated columns, near 1 when Y is a function of X',
      n: 'The number of rows',
      r: 'The rank of Y (1 = smallest) for the row in position i when rows are sorted by X',
    },
  },
  howToUse: {
    inputs: ['Two columns of numbers', 'A hundred rows or more for a steady score', 'No assumption about the shape of the link'],
    steps: [
      'Sort the rows by X. Break any ties in X at random.',
      'Replace each Y with its rank among all the Y values.',
      'Add up the gaps between each rank and the next one in the sorted order.',
      'Plug the total into the formula. Compare the score with its p-value to see whether it beats chance.',
    ],
  },
  keyMetrics: [
    { name: 'ξ (xi)', range: 'about 0 to 1', meaning: 'Near 0 for unrelated columns, near 1 when Y is a (noise-free) function of X. It is not symmetric: swapping X and Y can change it.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often chance would give a ξ this high. The test is built into the score.' },
    { name: 'Gap to Spearman', range: 'any', meaning: 'A high ξ with a Spearman near 0 flags a link that is not steadily up or down, such as a U.' },
  ],
  benefits: [
    'Gives a simple, quick score for any link where Y depends on X, however wiggly.',
    'Needs only sorting and ranks, so it runs fast on large tables.',
    'Comes with a ready p-value and no tuning knobs.',
  ],
  interpretingResults: {
    rules: shapeRules('xi'),
    answerTheQuestion: 'Yes, Y depends on X in some way when xi is clearly above 0 and the p-value is small.',
    nextAction: 'Plot Y against X to see the shape. If it is smooth, fit a curve model. Also try the swap: xi of X on Y can differ.',
  },
  watchOutFor: [
    'It is not symmetric. A high score of Y on X does not mean X on Y is high too (for example, a U-shape).',
    'Even a perfect link scores a little under 1 on small samples. With 20 rows the top score is about 0.86.',
    'It has less power than some rivals for weak links, so a low score on a small sample is not proof of no link.',
    'It says there is a link, not its shape, direction or cause.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
x = rng.uniform(-1, 1, 200)
y = x ** 2 + rng.normal(0, 0.05, 200)  # a U-shape

res = stats.chatterjeexi(x, y)
print(f"Spearman rho = {stats.spearmanr(x, y).statistic:.2f}")
print(f"xi = {res.statistic:.2f} (p = {res.pvalue:.4g})")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Stanford University, Department of Statistics', year: 2020,
      question: 'Which of 4,381 yeast genes have transcript levels that rise and fall in a pattern during the cell cycle, when no one can check that many scatterplots by eye?',
      whatTheyDid: 'Sourav Chatterjee applied the xi coefficient to a curated yeast gene expression dataset (23 time points per gene) and compared it with competing independence tests, using the Benjamini-Hochberg procedure to pick significant genes.',
      outcome: 'Xi selected 215 genes that no other test selected.',
      sourceTitle: 'A new coefficient of correlation (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1909.10140',
    },
    {
      kind: 'typical',
      question: 'Does the dose of a treatment predict the response, even when the response first rises and then falls?',
      whatTheyDid: 'A lab team finds Spearman near zero between dose and response, but xi of 0.6 with a tiny p-value. A plot shows a hump, so they set the dose near its peak instead of dropping dose as a lever.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.chatterjeexi' },
    { fullName: 'czbiohub-sf/xicor', role: 'implements', module: 'xicor.xicor.Xi' },
  ],
  keyPaper: { title: 'A new coefficient of correlation', authors: 'Sourav Chatterjee', year: 2019, url: 'https://arxiv.org/abs/1909.10140' },
  fitsWhen: ["You need a quick score for any link where Y depends on X.", "The data is large and you want something that only needs sorting and ranks.", "You want a ready p-value and no tuning settings."],
  assumptions: [
    { text: "The score is not symmetric. A high score of Y on X says nothing about X on Y." },
    { text: "You have about a hundred rows or more. A perfect link scores about 0.86 with 20 rows." },
    { text: "A low score on a small sample does not prove there is no link." },
  ],
  alternatives: [
    { id: "distance-correlation", pickWhen: "When you need a score that is the same whichever column you start from." },
    { id: "spearman", pickWhen: "When the link keeps going one way." },
    { id: "mic", pickWhen: "When you want to scan many pairs and rank them." },
  ],
  sandbox: {
    prep: ["Remove rows where either column is blank.", "Decide which column is X and which is Y, because the score depends on it.", "Keep about a hundred rows or more."],
    kind: 'any-shape-score', mode: 'illustrative', headline: 'score', params: shapeParams(),
    labels: { score: 'Xi', pearson: 'Pearson r (for contrast)', n: 'Points' },
    // Illustrative: the score is a made-up curve of signal to noise, held a little under 1 on small samples; Pearson's r is real.
    compute: (p, rng) => anyShape(p, rng, { gain: 1, lose: 3, floor: 0 }),
  },
};
export default detail;
