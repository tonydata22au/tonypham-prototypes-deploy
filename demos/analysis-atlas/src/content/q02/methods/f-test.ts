import { fTest } from '../../../lib/stats/parametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'f-test',
  analogy: 'Two machines fill bottles. On average both hit 500 ml, but one wanders more. The F-test divides the wobble of one machine by the wobble of the other. A ratio near 1 means they are equally steady. A ratio far from 1 means one is the less reliable machine.',
  formula: {
    latex: '\\sym{f}{F} = \\dfrac{\\sym{sa}{s_A^2}}{\\sym{sb}{s_B^2}}',
    symbols: {
      f: 'The ratio of the two spreads; 1 means equal spread',
      sa: 'How spread out group A is (variance)',
      sb: 'How spread out group B is (variance)',
    },
    substituted: (o) => `F = \\dfrac{${tex(o.values.varA, 1)}}{${tex(o.values.varB, 1)}} = ${tex(o.values.f)}`,
  },
  howToUse: {
    inputs: ['Two columns of numbers from two separate groups', 'Data that is close to bell-shaped, because this test is touchy about shape', 'At least 15 values per group for a trustworthy result'],
    steps: [
      'Plot both groups and check the shapes. This test misleads on lopsided data.',
      'Divide the variance of group A by the variance of group B to get F.',
      'Turn F into a two-sided p-value using the F distribution and each group\'s size.',
    ],
  },
  keyMetrics: [
    { name: 'F', range: '0 upwards; 1 means equal spread', meaning: 'How many times more spread out group A is than group B.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a ratio this far from 1. Below 0.05 is the usual bar.' },
    { name: 'Spread of each group', range: 'same units as your data, squared', meaning: 'The variance of each group, which is the size of the difference in consistency.' },
  ],
  benefits: [
    'Directly answers "which process is more consistent?".',
    'A one-line calculation from two standard deviations.',
    'Matters for quality control, where steadiness is often worth more than the average.',
  ],
  interpretingResults: {
    rules: pRules(
      'the two groups differ in spread by more than luck usually explains: one is clearly more consistent',
      'no clear difference in spread: the ratio is within what luck often produces',
    ),
    answerTheQuestion: 'Yes, one group is more variable when the p-value is small. The ratio shows how much more.',
    nextAction: 'If data may be lopsided, confirm with Levene\'s test, which holds up better. If spreads differ, compare averages with Welch\'s t-test.',
  },
  watchOutFor: [
    'It is very sensitive to non-bell shapes: one lopsided group can give a false alarm. Cross-check with Levene\'s test.',
    'A "no difference" result with a small sample does not prove the spreads are equal.',
    'Do not use it as a gate before a t-test; use Welch\'s t-test by default instead.',
  ],
  fitsWhen: [
    "You want to know which process or machine is more consistent.",
    "You have two groups of numbers from a quality or consistency question.",
    "You want a one-line calculation from two standard deviations.",
  ],
  assumptions: [
    { text: "Both groups are close to bell-shaped. This test is touchy about shape.", check: 'roughly-normal' },
    { text: "Each group has at least about 15 values for a trustworthy result.", check: 'min-rows-per-group' },
    { text: "The two groups hold different people or items." },
    { text: "Treat a \"no difference\" result from small groups as unproven, not as equal spreads." },
  ],
  alternatives: [
    { id: "levenes-test", pickWhen: "When the data is not bell-shaped or you compare more than two groups." },
    { id: "welchs-t-test", pickWhen: "When your real goal is comparing averages and you only checked spread first." },
  ],
  cues: { tool: "Excel or Sheets: =F.TEST(A2:A31, B2:B31) returns the p-value for equal spread." },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
a = rng.normal(500, 10, 25)   # steady machine
b = rng.normal(500, 6, 25)    # steadier machine
f = a.var(ddof=1) / b.var(ddof=1)
p = 2 * min(stats.f.cdf(f, 24, 24), stats.f.sf(f, 24, 24))
print(f"F = {f:.2f}, p = {p:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Is the new filling machine steadier than the old one?',
      whatTheyDid: 'A quality engineer weighs 30 bottles from each machine, divides the variance of the old machine by that of the new one, and checks whether the ratio is far from 1 before approving the swap.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.f (F = var(a) / var(b), p from f.cdf and f.sf)' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.weightstats.CompareMeans.test_equal_var' },
  ],
  sandbox: {
    prep: ["Put each group's numbers in its own column.", "Delete blank and non-numeric cells.", "Plot both groups and look for lopsided shapes or wild values before you test."],
    kind: 'f-test', mode: 'real', headline: 'p',
    params: [
      { key: 'sdA', label: 'True spread of group A', min: 1, max: 20, step: 0.5, default: 10, meaning: "How much values vary inside group A.", fromData: "The standard deviation of group A's column." },
      { key: 'sdB', label: 'True spread of group B', min: 1, max: 20, step: 0.5, default: 6, meaning: "How much values vary inside group B.", fromData: "The standard deviation of group B's column." },
      { key: 'nA', label: 'Group A size', min: 3, max: 100, step: 1, default: 25, meaning: "How many rows sit in group A.", fromData: "Count the numbers in group A's column." },
      { key: 'nB', label: 'Group B size', min: 3, max: 100, step: 1, default: 25, meaning: "How many rows sit in group B.", fromData: "Count the numbers in group B's column." },
    ],
    labels: { p: 'p-value', f: 'F (spread ratio)' },
    compute: (p, rng) => {
      const z = pools(rng, 2), a = take(z[0], p.nA, 50, p.sdA), b = take(z[1], p.nB, 50, p.sdB), r = fTest(a, b);
      const v = (x: number[]) => { const m = x.reduce((s, q) => s + q, 0) / x.length; return x.reduce((s, q) => s + (q - m) ** 2, 0) / (x.length - 1); };
      return { values: { p: r.p, f: r.f, varA: v(a), varB: v(b) }, chart: groupsChart([['Group A', a], ['Group B', b]]) };
    },
  },
};
export default detail;
