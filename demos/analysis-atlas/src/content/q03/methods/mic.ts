import type { MethodDetail } from '../../types';
import { anyShape, shapeParams, shapeRules } from '../sim';

const detail: MethodDetail = {
  id: 'mic',
  analogy: 'Lay grids of different sizes over a scatter plot and count how the dots fall into the cells. Find the grid that tells you the most about Y from X. MIC is how tidy the dots are on that best grid, scaled to 0 to 1.',
  formula: {
    latex: '\\sym{MIC}{\\text{MIC}} = \\max_{\\sym{ab}{a\\,b\\,<\\,n^{0.6}}} \\dfrac{\\sym{I}{I^{*}(X,Y)}}{\\log_2 \\min(a, b)}',
    symbols: {
      MIC: 'The maximal information coefficient, from 0 to 1',
      ab: 'The grid sizes tried: a columns by b rows, with fewer cells than n to the power 0.6, where n is the number of points',
      I: 'The most information the grid gives about Y from X, over all ways of placing its lines',
    },
  },
  howToUse: {
    inputs: ['Two columns of numbers', 'A few hundred rows or more, since it needs room to try grids', 'No assumption about the shape of the link'],
    steps: [
      'Try many grid sizes, from small to large, keeping the number of cells below n to the power 0.6.',
      'For each grid size, place the grid lines where the dots tell you the most (the highest mutual information).',
      'Scale each result by log of the smaller grid side so grids of different sizes compare fairly.',
      'MIC is the best scaled score over all grid sizes. Compare it with a shuffled copy.',
    ],
  },
  keyMetrics: [
    { name: 'MIC', range: '0 to 1', meaning: '0 means no pattern, 1 means the dots fall exactly on a clean curve, straight or not.' },
    { name: 'MIC minus Pearson squared', range: '0 to 1', meaning: 'A big gap flags a link that is not a straight line.' },
    { name: 'Shuffle level', range: 'above 0', meaning: 'The MIC you get from shuffled data, which grows when the sample is small.' },
  ],
  benefits: [
    'Scans many pairs of columns and ranks them by how clean any pattern is.',
    'Treats different shapes alike: a line and a sine wave with the same noise get similar scores.',
    'Needs no guess about the shape in advance.',
  ],
  interpretingResults: {
    rules: shapeRules('MIC'),
    answerTheQuestion: 'Yes, there is a pattern when MIC is clearly above what shuffled data gives. Plot it to see what shape it has.',
    nextAction: 'Use MIC to shortlist pairs, then plot each shortlisted pair and confirm the shape before modelling it.',
  },
  watchOutFor: [
    'It needs lots of rows. With under a hundred, shuffled data can already score high.',
    'Noisy data can score lower than it should, so rankings of weak links are shaky.',
    'It is slower than most other scores and can take minutes on large tables.',
    'It has no sign and does not say what shape it found.',
  ],
  python: {
    snippet: `import numpy as np
from minepy import MINE

rng = np.random.default_rng(42)
x = rng.uniform(-1, 1, 300)
y = np.sin(4 * x) + rng.normal(0, 0.1, 300)  # a wave

mine = MINE(alpha=0.6, c=15)
mine.compute_score(x, y)
print(f"Pearson r = {np.corrcoef(x, y)[0, 1]:.2f}")
print(f"MIC = {mine.mic():.2f}")
`,
    packages: ['numpy', 'minepy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Broad Institute of MIT and Harvard', year: 2011,
      question: 'Which of the hundreds of health and social indicators tracked by the World Health Organization are related, including in curved, non-linear ways?',
      whatTheyDid: 'Researchers ran MIC on a World Health Organization dataset of 357 variables (63,546 variable pairs) and compared it with Pearson correlation and a mutual information estimator. MIC ranked many non-linear relationships highly that mutual information ranked low.',
      outcome: 'One relationship it surfaced was two overlapping patterns between female obesity and income per person. In the Pacific Islands, obesity is a sign of status. In the rest of the world, weight and status do not appear linked.',
      sourceTitle: 'Detecting Novel Associations in Large Datasets (Science, PMC)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3325791',
    },
    {
      kind: 'typical',
      question: 'Out of 400 health indicators, which pairs have a clean link worth a closer look?',
      whatTheyDid: 'An analyst computes MIC for every pair of indicators and lists the top 50. For each one they plot the pair and sort it into a line, a curve or a cluster before deciding which to study further.',
    },
  ],
  repos: [
    { fullName: 'minepy/minepy', role: 'implements', module: 'minepy.MINE' },
  ],
  fitsWhen: ["You want to scan many pairs of columns for hidden patterns.", "Lines, waves and other shapes with the same noise should score alike.", "You do not want to guess the shape in advance."],
  assumptions: [
    { text: "You have a few hundred rows or more. Below a hundred, shuffled data can score high." },
    { text: "You can wait: it is slower than most scores, and large tables can take minutes." },
    { text: "You do not need a sign or the shape it found, because it reports neither." },
  ],
  alternatives: [
    { id: "distance-correlation", pickWhen: "When you need a faster score with a clear zero for unrelated columns." },
    { id: "chatterjee-xi", pickWhen: "When you need a fast score with a ready p-value." },
    { id: "spearman", pickWhen: "When the link keeps going one way." },
  ],
  sandbox: {
    prep: ["Remove rows where either column is blank.", "Keep at least a few hundred rows per pair.", "Prepare shuffled copies of the columns to compare against."],
    kind: 'any-shape-score', mode: 'illustrative', headline: 'score', params: shapeParams(),
    labels: { score: 'MIC', pearson: 'Pearson r (for contrast)', n: 'Points' },
    // Illustrative: the score is a made-up curve of signal to noise, with a small-sample bump; Pearson's r is real.
    compute: (p, rng) => anyShape(p, rng, { gain: 0.95, lose: 0, floor: 1.2 }),
  },
};
export default detail;
