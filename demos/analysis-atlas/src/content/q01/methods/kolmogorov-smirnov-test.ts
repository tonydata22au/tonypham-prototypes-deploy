import { normalCdf } from '../../../lib/distributions';
import { mean, sd } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { pRules, pools, shaped, shapeSliders, tex } from '../sim';

const detail: MethodDetail = {
  id: 'kolmogorov-smirnov-test',
  analogy: 'Walk along your sorted data and, at each step, compare "what share of my values are below this point" with "what share a bell curve would put below it". The Kolmogorov-Smirnov test takes the single biggest gap seen anywhere along the way, and asks whether a gap that big could be luck.',
  formula: {
    latex: '\\sym{D}{D} = \\max_x \\left| \\sym{Fn}{F_n}(x) - \\sym{F}{F}(x) \\right|',
    symbols: {
      D: 'The KS statistic: the biggest vertical gap between the two curves',
      Fn: 'The share of your values at or below x (the empirical cumulative curve)',
      F: 'The share a bell curve (or any reference curve) would put at or below x',
    },
    substituted: (o) => `D = ${tex(o.values.d, 3)},\\ p \\approx ${tex(o.values.p, 3)}`,
  },
  howToUse: {
    inputs: ['One column of numbers, at least 20 values', 'Either a reference curve to compare with, or a second column', 'Suits continuous numbers, not counts with many ties'],
    steps: [
      'Sort the values and build the cumulative curve: at each value, the share of data at or below it.',
      'Build the matching curve for a bell curve (or for the second column).',
      'Take the largest gap between the two curves. That is D.',
      'Turn D into a p-value. A small one (below 0.05) says the two curves differ by more than luck allows.',
    ],
  },
  keyMetrics: [
    { name: 'D', range: '0 to 1', meaning: 'The largest gap between the two cumulative curves. Larger means the shapes differ more.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone gives a gap this big. Below 0.05 is the usual bar.' },
    { name: 'Number of values', range: '20 or more', meaning: 'Controls power: few values hide real differences, huge samples flag trivial ones.' },
  ],
  benefits: [
    'Needs no assumption about the shape of the data.',
    'Compares two samples directly, with no need to pick a bin size.',
    'Used for drift checks: "does this month\'s data look like last month\'s?".',
  ],
  interpretingResults: {
    rules: pRules('the data is unlikely to come from a bell curve (or from the reference distribution)', 'no clear sign the data differs from a bell curve'),
    answerTheQuestion: 'The KS test answers "does my data have the shape I assume, or do two samples share a shape?".',
    nextAction: 'If it flags a difference, plot both cumulative curves to see where they part, and check a Q-Q plot to see how the shape differs.',
  },
  fitsWhen: [
    'You do not want to assume any shape for the data.',
    'You want to compare two samples directly, without picking a bin size.',
    'You need a drift check: "does this month\'s data look like last month\'s?".',
  ],
  assumptions: [
    { text: 'Use at least 20 values.' },
    { text: 'The values are continuous. Many ties make the p-value unreliable.' },
    { text: 'If you estimate the mean and SD from the same data, use the Lilliefors version.' },
  ],
  alternatives: [
    { id: 'anderson-darling-test', pickWhen: 'When the tails matter and you are checking for a bell curve.' },
    { id: 'data-drift-detection', pickWhen: 'When you compare a reference period with a new one, column by column.' },
  ],
  watchOutFor: [
    'If you estimate the mean and SD from the same data, the standard p-value is too generous. Use the Lilliefors version, or Shapiro-Wilk, for a check against "any bell curve".',
    'It is most sensitive near the middle of the data and weaker in the tails.',
    'With very large samples, tiny harmless differences give p-values near 0.',
    'It is for continuous values. Many ties make the p-value unreliable.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
bell = rng.normal(50, 8, 100)
lopsided = np.exp(rng.normal(3, 0.8, 100))
for name, x in [("bell", bell), ("lopsided", lopsided)]:
    res = stats.kstest((x - x.mean()) / x.std(ddof=1), "norm")
    print(f"{name:9s} D = {res.statistic:.3f}, p = {res.pvalue:.3f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Has the spread of customer ages in this month\'s sign-ups changed since last quarter?',
      whatTheyDid: 'An analyst runs a two-sample KS test on the two columns of ages. A small p-value says the shape of the age distribution has moved, so the team checks the campaign that brought in this month\'s customers before comparing the two months directly.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.kstest' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in both columns.', 'Make sure both columns measure the same thing in the same units.', 'Remove rounding that creates many tied values.'],
    kind: 'kolmogorov-smirnov', mode: 'illustrative', headline: 'p', params: shapeSliders(20, 200, 80),
    labels: { p: 'p-value (approximate)', d: 'D' },
    // Illustrative: D is exact against a bell curve fitted to the data; the p-value uses the plain asymptotic KS series, which is too generous when the mean and SD come from the same data.
    compute: (p, rng) => {
      const v = [...shaped(pools(rng, 1)[0], p)].sort((a, b) => a - b), n = v.length, m = mean(v), s = sd(v);
      if (!(s > 1e-12)) return { values: { p: NaN, d: NaN } };
      const cdf = v.map((x) => normalCdf((x - m) / s));
      const d = Math.max(...v.map((_, i) => Math.max((i + 1) / n - cdf[i], cdf[i] - i / n)));
      const lam = (Math.sqrt(n) + 0.12 + 0.11 / Math.sqrt(n)) * d;
      let pv = 0;
      for (let k = 1; k <= 100; k++) pv += 2 * (k % 2 ? 1 : -1) * Math.exp(-2 * k * k * lam * lam);
      return {
        values: { p: lam < 0.27 ? 1 : Math.min(1, Math.max(0, pv)), d },
        chart: { type: 'line', series: [{ label: 'Your data', points: v.map((x, i) => [x, (i + 1) / n] as [number, number]) }, { label: 'Bell curve', points: v.map((x, i) => [x, cdf[i]] as [number, number]) }] },
      };
    },
  },
};
export default detail;
