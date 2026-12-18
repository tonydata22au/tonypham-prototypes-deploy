import { spearman } from '../../../lib/stats/correlation';
import type { MethodDetail } from '../../types';
import { scatterData, scatterParams, tex } from '../scatter';

const detail: MethodDetail = {
  id: 'spearman',
  analogy: 'Line people up by height, then again by weight. Spearman asks if the two line-ups agree. It looks only at the order, not at how far apart the values are.',
  formula: {
    latex: '\\sym{rho}{\\rho} = 1 - \\dfrac{6 \\sum_i \\sym{d}{d_i}^2}{\\sym{n}{n}\\,(n^2 - 1)}',
    symbols: {
      rho: 'The rank correlation score, from −1 to +1',
      d: 'The gap between the X rank and the Y rank in row i',
      n: 'The number of rows',
    },
    substituted: (o) => `\\rho = 1 - \\dfrac{6 \\times ${tex(o.values.sumD2, 0)}}{${tex(o.values.n, 0)}\\,(${tex(o.values.n, 0)}^2 - 1)} = ${tex(o.values.rho)}`,
  },
  howToUse: {
    inputs: ['Two columns of numbers or scores, one value of each per row', 'At least 10 rows; fewer give a shaky score'],
    steps: [
      'Replace each value with its rank: 1 for the smallest, 2 for the next, and so on. Tied values share the average rank.',
      'Compute the correlation of the two rank columns. That is ρ.',
      'Read the sign for direction and the size for strength, then check the p-value.',
    ],
  },
  keyMetrics: [
    { name: 'ρ (rho)', range: '−1 to +1', meaning: '+1 means Y always rises when X rises, −1 means Y always falls, 0 means no consistent order.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often pure chance would give a ρ this far from 0. Below 0.05 is the usual bar.' },
    { name: 'Gap to Pearson', range: 'any', meaning: 'If ρ is far above Pearson r, the link is a curve or a few extreme values are pulling r down.' },
  ],
  benefits: [
    'Handles curves that keep going one way, such as price against demand.',
    'Extreme values barely move it, because only the order counts.',
    'Works on ranks and scores, such as 1–5 ratings, as well as on measured numbers.',
  ],
  interpretingResults: {
    rules: [
      { when: 'ρ is 0.7 or higher', metric: 'rho', op: 'gte', value: 0.7, means: 'strong upward trend: as X rises, Y keeps rising' },
      { when: 'ρ is 0.3 to 0.7', metric: 'rho', op: 'gte', value: 0.3, means: 'moderate upward trend: Y tends to rise with X, with many exceptions' },
      { when: 'ρ is between −0.3 and 0.3', metric: 'rho', op: 'abs-lt', value: 0.3, means: 'no clear trend: X tells you little about the order of Y' },
      { when: 'ρ is −0.7 to −0.3', metric: 'rho', op: 'gt', value: -0.7, means: 'moderate downward trend: Y tends to fall as X rises, with many exceptions' },
      { when: 'ρ is −0.7 or lower', metric: 'rho', op: 'lte', value: -0.7, means: 'strong downward trend: as X rises, Y keeps falling' },
    ],
    answerTheQuestion: 'Yes, Y keeps moving the same way as X when |ρ| is large and the p-value is small. The path does not have to be a straight line.',
    nextAction: 'Plot the dots. If the trend is a clean curve, fit a curve model. If many values tie, check Kendall\'s tau too.',
  },
  watchOutFor: [
    'It only sees order. A U-shaped link, where Y falls then rises, gives ρ near 0.',
    'Many ties shrink the score and weaken the p-value. Treat results with caution if most values repeat.',
    'It says nothing about size. Y can rise by a penny or a million and ρ stays the same.',
    'A strong trend does not prove cause. A third factor can move both columns.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
x = rng.uniform(0, 10, 30)
y = np.exp(0.35 * x) + rng.normal(0, 3, 30)  # keeps rising, but bends
y[0] = -40                                   # one extreme value

rho, p = stats.spearmanr(x, y)
r, _ = stats.pearsonr(x, y)
print(f"Spearman rho = {rho:.2f} (p = {p:.4g})")
print(f"Pearson r    = {r:.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do customers who rate delivery higher also rate support higher?',
      whatTheyDid: 'A survey team has 1–5 star ratings for both. Stars are ordered scores, not exact amounts, so they compute Spearman\'s ρ across customers to see if the two ratings rise together.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.spearmanr' },
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'DataFrame.corr(method="spearman")' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.corr' },
  ],
  fitsWhen: ["The link keeps going one way but is not a straight line.", "A few extreme values would distort a plain correlation.", "Your data are ranks or scores, such as 1 to 5 ratings."],
  assumptions: [
    { text: "Only the order counts. A U-shaped link gives a score near 0." },
    { text: "Many tied values weaken the score. Treat results with caution if most values repeat." },
    { text: "You have at least about 10 rows, because few rows give a shaky score." },
  ],
  alternatives: [
    { id: "pearson", pickWhen: "When the link is a straight line and the values are clean numbers." },
    { id: "kendall", pickWhen: "When you have few rows or many ties." },
    { id: "distance-correlation", pickWhen: "When the link could be U-shaped." },
    { id: "fisher-z-interval", pickWhen: "When you want a low and high end around a correlation score, not only the score." },
  ],
  cues: {"tool": "In Excel or Sheets, rank each column with =RANK.AVG, then use =CORREL on the two rank columns."},
  sandbox: {
    prep: ["Remove rows where either column is blank.", "Keep ties as they are; the method gives tied values the average rank.", "Plot the two columns to see whether the link keeps going one way."],
    kind: 'correlation', mode: 'real', headline: 'rho', params: scatterParams(true),
    labels: { rho: 'ρ', p: 'p-value', n: 'Points' },
    compute: (p, rng) => {
      const { x, y, points } = scatterData(p, rng);
      const s = spearman(x, y);
      return { values: { rho: s.rho, p: s.p, n: s.n, sumD2: s.sumD2 }, chart: { type: 'scatter', points } };
    },
  },
};
export default detail;
