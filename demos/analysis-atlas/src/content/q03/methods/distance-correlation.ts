import type { MethodDetail } from '../../types';
import { anyShape, shapeParams, shapeRules } from '../sim';

const detail: MethodDetail = {
  id: 'distance-correlation',
  analogy: 'Pick any two people. Are their ages as far apart as their incomes are? Distance correlation checks that for every pair of rows. If far-apart in one column goes with far-apart in the other, there is a link, whatever its shape. Only a truly unrelated pair scores zero.',
  formula: {
    latex: '\\sym{R}{\\mathcal{R}}(X,Y) = \\sqrt{\\dfrac{\\sum_{i,j} \\sym{A}{A_{ij}}\\,\\sym{B}{B_{ij}}}{\\sqrt{\\sum_{i,j} A_{ij}^2 \\cdot \\sum_{i,j} B_{ij}^2}}}',
    symbols: {
      R: 'The distance correlation, from 0 (unrelated) to 1',
      A: 'How far apart rows i and j are in the first column, adjusted so each row and column of distances averages zero',
      B: 'The same adjusted distances for the second column',
    },
  },
  howToUse: {
    inputs: ['Two columns of numbers (or sets of columns)', 'A few dozen rows or more', 'No assumption about the shape of the link'],
    steps: [
      'For each column, work out the distance between every pair of rows.',
      'Adjust each table of distances so its row and column averages are zero (double-centring).',
      'Multiply the two adjusted tables cell by cell and average. Scale by the spread of each, then take the square root.',
      'Compare with a shuffled copy, since small samples give a score above zero even for unrelated columns.',
    ],
  },
  keyMetrics: [
    { name: 'Distance correlation', range: '0 to 1', meaning: '0 means the columns are independent. 1 means one column is an exact straight-line function of the other.' },
    { name: 'Gap to Pearson', range: 'any', meaning: 'If distance correlation is high and Pearson is near 0, the link is curved or U-shaped.' },
    { name: 'Shuffle p-value', range: '0 to 1', meaning: 'The share of shuffled copies that score at least as high. Below 0.05 is the usual bar.' },
  ],
  benefits: [
    'Catches straight, curved, U-shaped and wavy links.',
    'Is zero only when the columns are truly independent.',
    'Works on several columns at once, such as a whole set of features against a target.',
  ],
  interpretingResults: {
    rules: shapeRules('distance correlation'),
    answerTheQuestion: 'Yes, there is a link of some shape when the score is clearly above what shuffled data gives. It does not say what the shape is.',
    nextAction: 'Plot the two columns to see the shape. Then pick a method that fits it, such as a curve model for a smooth bend.',
  },
  watchOutFor: [
    'It has no sign. A score of 0.8 could mean up, down or a U.',
    'The simple version needs a table of distances between all rows, so it gets slow past tens of thousands of rows.',
    'A small sample gives a score above zero even for unrelated columns, so test against shuffled data.',
    'A strong link does not prove cause.',
  ],
  python: {
    snippet: `import numpy as np
import dcor

rng = np.random.default_rng(42)
x = rng.uniform(-1, 1, 200)
y = x ** 2 + rng.normal(0, 0.05, 200)  # a U-shape

print(f"Pearson r = {np.corrcoef(x, y)[0, 1]:.2f}")
print(f"Distance correlation = {dcor.distance_correlation(x, y):.2f}")
`,
    packages: ['numpy', 'dcor'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Martinez-Gomez, Richards and Richards (COMBO-17 galaxy database study)', year: 2013,
      question: 'Which measurements of galaxies are related to each other, including in curved ways that Pearson correlation misses?',
      whatTheyDid: 'The authors analysed many pairs of variables in the Chandra Deep Field South COMBO-17 galaxy database, with the distance correlation coefficient and with the maximal information coefficient, and compared them with the Pearson coefficient.',
      outcome: 'They report that Pearson\'s coefficient could be estimated more accurately from distance correlation than from the maximal information coefficient, and that distance correlation resolved the data better into concentrated V-shapes.',
      sourceTitle: 'Distance Correlation Methods for Discovering Associations in Large Astrophysical Databases (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1308.3925',
    },
    {
      kind: 'typical',
      question: 'Is a sensor reading related to machine wear, even though the link is not a straight line?',
      whatTheyDid: 'An engineer finds Pearson\'s r near zero between vibration and wear, but distance correlation of 0.7. A plot shows wear rising at both low and high vibration, so they look into two different failure modes.',
    },
  ],
  repos: [
    { fullName: 'vnmabus/dcor', role: 'implements', module: 'dcor.distance_correlation' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.distance_corr' },
  ],
  fitsWhen: ["The link could be straight, curved, U-shaped or wavy.", "You need a score that is zero only when the columns are truly unrelated.", "You want to test several columns against a target at once."],
  assumptions: [
    { text: "You have a few dozen rows or more. Small samples score above zero even when unrelated." },
    { text: "The table of distances between all rows must fit in memory, so very large data is slow." },
    { text: "You do not need a direction, because the score has no sign." },
  ],
  alternatives: [
    { id: "pearson", pickWhen: "When you already know the link is a straight line." },
    { id: "mutual-information", pickWhen: "When your columns are categories or you need a ranking tool." },
    { id: "chatterjee-xi", pickWhen: "When you need a fast score on large data." },
  ],
  sandbox: {
    prep: ["Remove rows where either column is blank.", "Put number columns on the same scale if you use several at once.", "Prepare a shuffled copy to see what chance alone gives."],
    kind: 'any-shape-score', mode: 'illustrative', headline: 'score', params: shapeParams(),
    labels: { score: 'Distance correlation', pearson: 'Pearson r (for contrast)', n: 'Points' },
    // Illustrative: the score is a made-up curve of signal to noise, nudged up on small samples; Pearson's r is real.
    compute: (p, rng) => anyShape(p, rng, { gain: 1, lose: 0, floor: 0.8 }),
  },
};
export default detail;
