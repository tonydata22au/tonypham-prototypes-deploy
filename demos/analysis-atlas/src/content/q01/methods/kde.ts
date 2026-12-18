import { kde } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { normPool, tex } from '../sim';

const GRID = 80; // points the curve is drawn at

const detail: MethodDetail = {
  id: 'kde',
  analogy: 'Drop a pile of sand on the floor at each value in your data, then step back. Where many values sit close together the sand builds a hill; where there are none the floor stays flat. The smooth skyline of sand is the kernel density estimate.',
  formula: {
    latex: '\\hat{f}(\\sym{x}{x}) = \\dfrac{1}{\\sym{n}{n}\\,\\sym{h}{h}} \\sum_{i=1}^{n} \\sym{K}{K}\\!\\left( \\dfrac{x - x_i}{h} \\right)',
    symbols: {
      x: 'The place on the number line where you are reading the height of the curve',
      n: 'How many values you have',
      h: 'The bandwidth: how wide each pile of sand is. Small gives a jagged curve, large a smooth one',
      K: 'The shape of one pile (usually a small bell curve)',
    },
    substituted: (o) => `h = ${tex(o.values.bw, 2)},\\ \\text{humps} = ${tex(o.values.peaks, 0)}`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'At least about 30 values; with fewer the curve is mostly guesswork', 'No need to decide bar widths, unlike a histogram'],
    steps: [
      'Put a small bell curve on top of every value.',
      'Add the bell curves up. The total is the density curve.',
      'Look at the number of humps and where they sit. Two humps often mean two groups mixed together.',
      'Try a narrower and a wider bandwidth to check that the humps you see are not an accident of smoothing.',
    ],
  },
  keyMetrics: [
    { name: 'Number of humps', range: '1 or more', meaning: 'Peaks in the curve. More than one suggests separate groups.' },
    { name: 'Bandwidth', range: 'positive, in your data\'s units', meaning: 'How much smoothing was applied. The default here follows Scott\'s rule: spread × n^(−1/5).' },
    { name: 'Height of the curve', range: '0 or more', meaning: 'Higher means more values nearby. The area under the whole curve is 1.' },
  ],
  benefits: [
    'Shows the shape of the data without picking histogram bin edges.',
    'Reveals two or more groups hiding in one column.',
    'Gives a smooth curve you can compare between groups on one chart.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the curve has two or more humps', metric: 'peaks', op: 'gte', value: 2, means: 'the values form separate clumps: look for two groups hiding in one column' },
      { when: 'the curve has a single hump', metric: 'peaks', op: 'lt', value: 2, means: 'the values form one clump: a single typical region' },
    ],
    answerTheQuestion: 'The curve answers "where do my values bunch up, and is that one place or several?".',
    nextAction: 'If there are several humps, split the data by a likely cause (customer type, device, region) and summarise each group on its own.',
  },
  fitsWhen: [
    'You want the shape of the data without picking histogram bin edges.',
    'You suspect two or more groups hide in one column.',
    'You want a smooth curve to compare groups on one chart.',
  ],
  assumptions: [
    { text: 'Use at least about 30 values. With fewer, the curve is mostly guesswork.' },
    { text: 'The smoothing setting changes the story, so always try more than one.' },
    { text: 'The height is a density, not a count, so compare shapes, not raw heights.' },
  ],
  alternatives: [
    { id: 'skewness', pickWhen: 'When you only need one number for how lopsided the data is.' },
    { id: 'q-q-plot', pickWhen: 'When the question is whether the data follows a bell curve.' },
  ],
  watchOutFor: [
    'Bandwidth changes the story: too small invents humps from noise, too large smooths real ones away. Always try more than one.',
    'The curve spills past the smallest and largest values, even for data that cannot go below zero.',
    'With few values the picture looks more certain than it is.',
    'The height is a density, not a count. Compare shapes, not raw heights, between groups of different size.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
x = np.concatenate([rng.normal(40, 5, 60), rng.normal(70, 5, 40)])  # two groups mixed
density = stats.gaussian_kde(x)               # Gaussian kernels, Scott's rule bandwidth
grid = np.linspace(20, 90, 8)
for g, d in zip(grid, density(grid)):
    print(f"x = {g:5.1f}  density = {d:.4f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do our customers fall into one spending group or several?',
      whatTheyDid: 'An analyst draws a density curve of basket values. It shows one hump for quick top-up shops and a second for the weekly shop, which sends the team to plan promotions for each group separately.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.gaussian_kde' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.neighbors.KernelDensity' },
    { fullName: 'mwaskom/seaborn', role: 'implements', module: 'seaborn.kdeplot' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Split the column by group if you already know the groups.', 'Note whether the values can go below zero.'],
    sliderHelp: {
      n: { meaning: 'How many values the column holds.', fromData: 'Count the filled rows in your column.' },
      gap: { meaning: 'How far apart two hidden groups sit, measured in spreads.', fromData: 'Draw a histogram and compare the gap between the two humps with the spread of one hump.' },
      balance: { meaning: 'The share of rows that belong to the first group.', fromData: 'Count the rows in the first hump and divide by the total number of rows.' },
      smooth: { meaning: 'How much the curve is smoothed. Higher hides small humps.', fromData: 'Use the column you are plotting; start at 1, then try 0.5 and 2 to see which humps stay.' },
    },
    kind: 'kde', mode: 'real', headline: 'peaks',
    params: [
      { key: 'n', label: 'How many values', min: 10, max: 200, step: 1, default: 100 },
      { key: 'gap', label: 'Distance between two groups (in spreads)', min: 0, max: 8, step: 0.5, default: 4 },
      { key: 'balance', label: 'Share of values in the first group', min: 0.2, max: 0.8, step: 0.05, default: 0.6 },
      { key: 'smooth', label: 'Smoothing (1 = the default)', min: 0.2, max: 3, step: 0.1, default: 1 },
    ],
    labels: { peaks: 'Humps', bw: 'Bandwidth' },
    compute: (p, rng) => {
      const z = normPool(rng, 200), n = Math.round(p.n), left = Math.round(n * p.balance);
      const values = z.slice(0, n).map((v, i) => (i < left ? v : v + p.gap));
      const k = kde(values, p.smooth);
      const lo = Math.min(...values) - 3, hi = Math.max(...values) + 3;
      const points = Array.from({ length: GRID }, (_, i) => { const x = lo + ((hi - lo) * i) / (GRID - 1); return [x, k.at(x)] as [number, number]; });
      const peaks = points.filter(([, y], i) => i > 0 && i < GRID - 1 && y > points[i - 1][1] && y >= points[i + 1][1]).length;
      return { values: { peaks: Number.isFinite(k.bw) ? Math.max(1, peaks) : NaN, bw: k.bw }, chart: { type: 'line', series: [{ label: 'Density', points }] } };
    },
  },
};
export default detail;
