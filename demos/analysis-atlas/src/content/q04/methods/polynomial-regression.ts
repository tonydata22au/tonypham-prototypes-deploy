import { polyFit } from '../../../lib/stats/regression';
import type { MethodDetail, VerdictRule } from '../../types';
import { tex } from '../sim';

const rules: VerdictRule[] = [
  { when: 'R² on new points is 0.8 or more', metric: 'testR2', op: 'gte', value: 0.8, means: 'the curve predicts new points well: it follows the real pattern' },
  { when: 'R² on new points is 0.5 to 0.8', metric: 'testR2', op: 'gte', value: 0.5, means: 'a fair fit: it catches part of the pattern, so try a different degree' },
  { when: 'R² on new points is below 0.5', metric: 'testR2', op: 'lt', value: 0.5, means: 'the curve fails on new points: it is too stiff, or it chased noise in the old ones' },
];

const detail: MethodDetail = {
  id: 'polynomial-regression',
  analogy: 'A straight ruler cannot trace a hill. A bendy strip can. Each extra bend you allow lets it hug the dots closer, but a strip with too many bends wiggles through every dot and then misses the next ones.',
  formula: {
    latex: '\\sym{yh}{\\hat{y}} = \\sym{b0}{\\beta_0} + \\sym{b1}{\\beta_1}x + \\sym{b2}{\\beta_2}x^2 + \\dots + \\sym{bd}{\\beta_d}x^{d} \\quad (\\text{up to degree } \\sym{d}{d})',
    symbols: {
      yh: 'The predicted number',
      b0: 'The starting level, where x is 0',
      b1: 'The weight on x itself, which sets the straight tilt',
      b2: 'The weight on x squared, which sets how much it bends',
      bd: 'The weight on the highest power of x',
      d: 'The degree: the highest power allowed. 1 is a line, 2 a single bend, 3 an S-shape',
    },
    substituted: (o) => `R^2_{\\text{new points}} = ${tex(o.values.testR2)} \\quad (\\text{old points: } ${tex(o.values.trainR2)})`,
  },
  howToUse: {
    inputs: ['One input column and one number column to predict', 'Enough rows, at least 5 for every power you add', 'Some rows kept back to test the curve on'],
    steps: [
      'Plot the dots and guess how many bends you see. One hill or dip means degree 2, an S means degree 3.',
      'Add the powers of the input (x squared, x cubed) as extra columns and fit them like an ordinary line.',
      'Score each degree on the rows you kept back, not the ones you fitted. Pick the lowest degree that scores well.',
      'Plot the curve over the dots. If it swings wildly at the edges, lower the degree.',
    ],
  },
  keyMetrics: [
    { name: 'R² on new points', range: 'below 0 to 1', meaning: 'How much of the new rows\' ups and downs the curve explains. This is the score that counts.' },
    { name: 'R² on old points', range: '0 to 1', meaning: 'Always rises with more bends, so it only tells you how closely the curve hugs the old dots.' },
    { name: 'Adjusted R²', range: 'below 1', meaning: 'R² with a charge for every extra bend, so a useless bend lowers it.' },
  ],
  benefits: [
    'Fits curves with the same tools as a straight line, so it is easy to run.',
    'Handles one hill, dip or S-shape with a short formula you can write down.',
    'The degree is one clear knob for how much it can bend.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Yes, the curve is a good model when its R² on new points is high and close to its R² on old points. A big gap between the two means it is memorising.',
    nextAction: 'Pick the lowest degree whose new-point score stops improving. If you need many bends, try a GAM or LOESS instead.',
  },
  fitsWhen: ['You see one clear bend and want a formula for it.', 'You want the same tools as a straight line.', 'You want one setting, the degree, for how much it can bend.'],
  assumptions: [
    { text: 'The outcome is a number on a scale with equal steps, such as sales or hours.', check: 'interval-scale' },
    { text: 'There are at least 5 rows for every power you add.' },
    { text: 'You will not use the curve outside the range of your data.' },
  ],
  alternatives: [
    { id: 'loess', pickWhen: 'When the shape is too wiggly for one formula and you only need a picture.' },
    { id: 'gam', pickWhen: 'When you have several inputs that each bend differently.' },
  ],
  cues: { tool: 'Excel: add a column for x squared, then use LINEST(y, x:x_squared) or a chart trendline.' },
  watchOutFor: [
    'High degrees swing wildly past the ends of your data. Never trust the curve outside the range you fitted.',
    'Powers of the same input move together, which makes single weights hard to read. Read the curve, not the weights.',
    'R² on the old points always rises with the degree, so it cannot pick the degree for you.',
    'With few rows, a high degree has nearly as many weights as dots and will fit them all.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
x = rng.uniform(0, 10, 60)
y = 3 + 2 * x - 0.18 * x**2 + rng.normal(0, 1, 60)
old, new = slice(0, 40), slice(40, 60)

for degree in (1, 2, 5):
    coefs = np.polyfit(x[old], y[old], degree)
    pred = np.polyval(coefs, x[new])
    r2 = 1 - ((y[new] - pred) ** 2).sum() / ((y[new] - y[new].mean()) ** 2).sum()
    print(f"degree {degree}: R-squared on new points = {r2:.2f}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Where does extra advertising stop paying back?',
      whatTheyDid: 'A marketing analyst fits revenue against weekly spend with a degree-2 curve. The top of the hill shows the spend beyond which each extra pound brings in less, and they keep the last few weeks back to check the curve holds.',
    },
    {
      kind: 'typical',
      question: 'How does a crop yield change with the amount of fertiliser?',
      whatTheyDid: 'An agronomist fits yield against fertiliser dose with a quadratic. Yield rises, levels off and then falls, and the peak of the curve gives the dose to trial next season.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.preprocessing.PolynomialFeatures' },
    { fullName: 'numpy/numpy', role: 'implements', module: 'numpy.polyfit' },
  ],
  sandbox: {
    prep: ['Plot the dots first to see whether a curve is needed.', 'Centre the input, for example by subtracting its average, to steady the weights.', 'Keep some rows aside to test the curve on.'],
    kind: 'polynomial', mode: 'real', headline: 'testR2',
    params: [
      { key: 'degree', label: 'Degree of the curve (1 = line)', min: 1, max: 6, step: 1, default: 2, meaning: 'How curved the fitted line may be; 1 is a straight line.', fromData: 'Use the one column you fit a curve to; compare scores on rows held back, starting at degree 2.' },
      { key: 'bend', label: 'How much the true pattern bends', min: 0, max: 5, step: 0.5, default: 3, meaning: 'How strongly the real pattern curves instead of running straight.', fromData: 'Plot the outcome against your main input and see how far the dots depart from a line.' },
      { key: 'noise', label: 'Scatter around the curve', min: 0, max: 3, step: 0.25, default: 1, meaning: 'How far outcomes scatter around the typical pattern.', fromData: 'Standard deviation of the gaps left after fitting a simple trend to your outcome.' },
      { key: 'n', label: 'Number of old points', min: 8, max: 60, step: 1, default: 20, meaning: 'How many past rows the curve is fitted on.', fromData: 'Count of rows in your history with both an input and an outcome.' },
    ],
    labels: { testR2: 'R² on new points', trainR2: 'R² on old points', adjR2: 'Adjusted R²' },
    compute: (p, rng) => {
      // 60 old and 60 new points, drawn in a fixed order so a slider never reshuffles them.
      const ux = Array.from({ length: 120 }, () => 10 * rng.next()), ze = Array.from({ length: 120 }, () => rng.normal());
      const truth = (x: number) => 1 + 0.5 * x + p.bend * (x - 5) ** 2 / 5;
      const n = Math.round(p.n), xs = ux.slice(0, n), ys = xs.map((x, i) => truth(x) + p.noise * ze[i]);
      const xt = ux.slice(60), yt = xt.map((x, i) => truth(x) + p.noise * ze[60 + i]);
      const f = polyFit(xs, ys, Math.round(p.degree));
      const mt = yt.reduce((s, v) => s + v, 0) / yt.length;
      const testR2 = 1 - xt.reduce((s, x, i) => s + (yt[i] - f.predict(x)) ** 2, 0) / yt.reduce((s, v) => s + (v - mt) ** 2, 0);
      return {
        values: { testR2, trainR2: f.r2, adjR2: f.adjR2 },
        chart: Number.isFinite(testR2) ? { type: 'scatter', points: xs.map((x, i) => [x, ys[i]] as [number, number]), fit: Array.from({ length: 41 }, (_, i) => [i / 4, f.predict(i / 4)] as [number, number]) } : undefined,
      };
    },
  },
};
export default detail;
