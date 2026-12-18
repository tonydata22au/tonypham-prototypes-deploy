import { pearson } from '../../../lib/stats/correlation';
import type { MethodDetail } from '../../types';
import { scatterData, scatterParams, tex } from '../scatter';

const detail: MethodDetail = {
  id: 'pearson',
  analogy: 'Picture the dots on a scatter chart. Pearson asks how tightly they hug one straight line, tilted up or down.',
  formula: {
    latex: '\\sym{r}{r} = \\dfrac{\\sum_i (\\sym{x}{x_i} - \\sym{xbar}{\\bar{x}})(\\sym{y}{y_i} - \\sym{ybar}{\\bar{y}})}{\\sqrt{\\sum_i (x_i - \\bar{x})^2 \; \\sum_i (y_i - \\bar{y})^2}}',
    symbols: {
      r: 'The correlation score, from −1 to +1',
      x: 'The X value in row i',
      xbar: 'The average of all X values',
      y: 'The Y value in row i',
      ybar: 'The average of all Y values',
    },
    substituted: (o) => `r = \\dfrac{${tex(o.values.sxy, 1)}}{\\sqrt{${tex(o.values.sxx, 1)} \\times ${tex(o.values.syy, 1)}}} = ${tex(o.values.r)}`,
  },
  howToUse: {
    inputs: ['Two columns of numbers, with one value of each per row', 'At least 10 rows; fewer give a shaky score'],
    steps: [
      'Plot the two columns as dots first. If the dots bend or fan out, pick another method.',
      'Compute r and its p-value for the two columns.',
      'Read the sign for direction and the size for strength, then check the p-value to see if chance could explain it.',
    ],
  },
  keyMetrics: [
    { name: 'r', range: '−1 to +1', meaning: '+1 is a perfect upward line, −1 a perfect downward line, 0 means no straight-line link.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often pure chance would give an r this far from 0. Below 0.05 is the usual bar.' },
    { name: 'r squared', range: '0 to 1', meaning: 'The share of the ups and downs in Y that the straight line accounts for.' },
  ],
  benefits: [
    'One number tells you direction and strength at a glance.',
    'Fast to compute, and every tool supports it.',
    'It is the base of regression, so the score carries over to later work.',
  ],
  interpretingResults: {
    rules: [
      { when: 'r is 0.7 or higher', metric: 'r', op: 'gte', value: 0.7, means: 'strong upward link: as X rises, Y rises along a line' },
      { when: 'r is 0.3 to 0.7', metric: 'r', op: 'gte', value: 0.3, means: 'moderate upward link: Y tends to rise with X, with many exceptions' },
      { when: 'r is between −0.3 and 0.3', metric: 'r', op: 'abs-lt', value: 0.3, means: 'no clear straight-line link: X tells you little about Y' },
      { when: 'r is −0.7 to −0.3', metric: 'r', op: 'gt', value: -0.7, means: 'moderate downward link: Y tends to fall as X rises, with many exceptions' },
      { when: 'r is −0.7 or lower', metric: 'r', op: 'lte', value: -0.7, means: 'strong downward link: as X rises, Y falls along a line' },
    ],
    answerTheQuestion: 'Yes, the two columns move together along a straight line when |r| is large and the p-value is small. Say it as "tend to move together", never as "one causes the other".',
    nextAction: 'Look at the dots once more. If they follow a line, fit a straight-line regression to put numbers on it. If they curve, try Spearman instead.',
  },
  watchOutFor: [
    'One far-out point can drag r a long way. Use the "extreme point" slider and watch r fall.',
    'A near-zero r does not mean "no link". A U-shaped link has r near 0.',
    'A strong link does not prove cause. A third factor, such as season, can move both columns.',
    'With few rows, a big r can be luck. Check the p-value and the number of points.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
x = rng.uniform(0, 10, 30)
y = 0.9 * x + rng.normal(0, 1.6, 30)

r, p = stats.pearsonr(x, y)
print(f"r = {r:.2f}, p = {p:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do weeks with more ad spend also have more sales?',
      whatTheyDid: 'A marketing analyst lines up 52 weeks of spend and sales, plots them, sees a rough line, and computes r to report how tightly they move together.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.pearsonr' },
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'DataFrame.corr(method="pearson")' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.corr' },
  ],
  fitsWhen: ["You want one number for direction and strength of a link.", "You need a fast score that every tool supports.", "You plan to move on to a straight-line model afterwards."],
  assumptions: [
    { text: "Both columns are measured numbers, such as revenue or minutes, not ranks or scores.", check: "interval-scale" },
    { text: "The dots follow a roughly bell-shaped cloud, not a curve or a fan.", check: "roughly-normal" },
    { text: "No far-out point drags the score. One extreme row can move r a long way.", check: "no-extreme-outliers" },
    { text: "You have at least about 10 rows, because few rows give a shaky score." },
  ],
  alternatives: [
    { id: "spearman", pickWhen: "When the link curves or a few extreme values pull the score around." },
    { id: "kendall", pickWhen: "When you have few rows or many repeated values." },
    { id: "distance-correlation", pickWhen: "When the link could be U-shaped or wavy." },
    { id: "fisher-z-interval", pickWhen: "When you want a low and high end around the score, not only the score." },
  ],
  fixedConstants: [
    {"key": "fisherz", "value": "1/(n−3)", "kind": "math", "promise": "Gives you a range around r that you can report, not just one number.", "whatItIs": "A correlation from a small sample is shaky, and you need a margin around it. Fisher's z-transform turns r into a scale where the spread is simple: the variance is 1/(n−3), where n is the number of rows. More rows shrink the margin.", "appliesWhen": ["Are the two columns roughly bell-shaped together?", "Do you have more than a handful of rows?", "Are the rows independent of each other?"], "example": "With 30 rows, the spread of z is 1/(30−3) = 0.037, so the standard error is about 0.19. With 300 rows it falls to about 0.06.", "takeaway": "When the pairs are far from bell-shaped or you have very few rows, shuffle or resample the rows to build the range instead.", "sourceUrl": "https://en.wikipedia.org/wiki/Fisher_transformation"},
  ],
  cues: {"sql": "SELECT CORR(ad_spend, sales) FROM weekly_results;", "tool": "In Excel or Sheets, use =CORREL(A2:A53, B2:B53)."},
  sandbox: {
    prep: ["Remove rows where either column is blank.", "Plot the two columns first and look for curves or far-out points.", "Check that both columns are measured numbers, not codes."],
    kind: 'correlation', mode: 'real', headline: 'r', params: scatterParams(),
    labels: { r: 'r', p: 'p-value', n: 'Points' },
    compute: (p, rng) => {
      const { x, y, points } = scatterData(p, rng);
      const s = pearson(x, y);
      const slope = s.sxy / s.sxx, mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length;
      const lo = Math.min(...x), hi = Math.max(...x);
      const fit: [number, number][] = Number.isFinite(slope) ? [[lo, my + slope * (lo - mx)], [hi, my + slope * (hi - mx)]] : [];
      return { values: { r: s.r, p: s.p, n: s.n, sxy: s.sxy, sxx: s.sxx, syy: s.syy }, chart: { type: 'scatter', points, fit } };
    },
  },
};
export default detail;
