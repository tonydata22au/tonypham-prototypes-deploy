import { driftScores } from '../../../lib/stats/outliers';
import type { MethodDetail } from '../../types';
import { groupsChart, tex } from '../sim';
import { normPool } from '../sim';

const detail: MethodDetail = {
  id: 'data-drift-detection',
  analogy: 'A baker who has made the same loaf for years notices when the flour delivery changes: the dough feels different before any customer complains. Drift detection compares this week\'s data with the data your model or report was built on, and rings a bell when the "flour" has changed.',
  formula: {
    latex: '\\sym{PSI}{\\text{PSI}} = \\sum_{b} (\\sym{a}{a_b} - \\sym{e}{e_b})\\,\\ln\\dfrac{a_b}{e_b} \\qquad \\sym{KS}{D} = \\max_x |F_{\\text{ref}}(x) - F_{\\text{now}}(x)|',
    symbols: {
      PSI: 'Population Stability Index: one number for how much a column\'s shape has moved. Under 0.1 is steady, 0.1 to 0.25 is a small move, above 0.25 is a clear move',
      a: 'The share of current rows that fall in bin b',
      e: 'The share of reference rows that fall in bin b',
      KS: 'The largest gap between the two cumulative curves: 0 means identical, 1 means no overlap',
    },
    substituted: (o) => `\\text{PSI} = ${tex(o.values.psi, 3)},\\ D = ${tex(o.values.ks, 3)}`,
  },
  howToUse: {
    inputs: ['A reference column from when the model or report was built', 'A current column of the same measure, from recent data', 'At least a few hundred rows in each, because small samples look drifted by chance'],
    steps: [
      'Choose the reference data: usually the data the model was trained on, or last quarter.',
      'For each column, cut the reference into bins and compare the share of current rows in each bin, or compare the two cumulative curves.',
      'Turn each comparison into one score, such as PSI or the KS distance.',
      'Alert when a score crosses your threshold, and look at which columns moved before retraining anything.',
    ],
  },
  keyMetrics: [
    { name: 'PSI', range: '0 or more; under 0.1 steady, over 0.25 moved', meaning: 'How far this column\'s shape has moved from the reference.' },
    { name: 'KS distance', range: '0 to 1', meaning: 'The biggest gap between the two cumulative curves.' },
    { name: 'Columns drifted', range: '0 to all columns', meaning: 'How many columns crossed your threshold. Few is a local change, many is a different population.' },
  ],
  benefits: [
    'Warns you before a model or dashboard quietly goes wrong.',
    'Needs no labels, so it works the day the data arrives.',
    'Works column by column, so it points at what changed.',
    'Cheap enough to run on every batch.',
  ],
  interpretingResults: {
    rules: [
      { when: 'PSI is 0.25 or more', metric: 'psi', op: 'gte', value: 0.25, means: 'the column has clearly shifted: find out why before trusting what was built on the old data' },
      { when: 'PSI is between 0.1 and 0.25', metric: 'psi', op: 'gte', value: 0.1, means: 'the column has moved a little: keep watching and check the cause' },
      { when: 'PSI is under 0.1', metric: 'psi', op: 'lt', value: 0.1, means: 'the column looks steady against the reference' },
    ],
    answerTheQuestion: 'Drift detection answers "does today\'s data still look like the data I built this on?".',
    nextAction: 'Find which columns moved and why: a real change in customers, a pricing change, or a tracking bug. Retrain only if the change is real.',
  },
  fitsWhen: [
    'You need a warning before a model or dashboard quietly goes wrong.',
    'You have no labels, so you must check the day the data arrives.',
    'You want to know which column changed.',
  ],
  assumptions: [
    { text: 'Each period has at least a few hundred rows. Small samples look drifted by chance.' },
    { text: 'The bins for PSI are fixed on the reference data and kept the same.' },
    { text: 'You watch one column at a time, so a change in how columns relate can slip through.' },
  ],
  alternatives: [
    { id: 'kolmogorov-smirnov-test', pickWhen: 'When you only need a formal test with a p-value on one column.' },
    { id: 'cohort-analysis', pickWhen: 'When you compare groups of customers over time rather than data columns.' },
  ],
  watchOutFor: [
    'Drift in the inputs does not always hurt the model. Check the model\'s results too.',
    'Tests like KS flag tiny, harmless shifts once you have hundreds of thousands of rows. Look at the size of the shift, not only whether it is detected.',
    'PSI depends on how you cut the bins. Fix the bins on the reference and keep them.',
    'It watches one column at a time and can miss a change in how columns relate to each other.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
ref = rng.normal(50, 8, 500)
cur = rng.normal(58, 8, 500)                          # the average has moved
edges = np.linspace(ref.min(), ref.max(), 11)         # 10 bins from the reference
e = np.histogram(np.clip(ref, edges[0], edges[-1]), edges)[0] / len(ref)
a = np.histogram(np.clip(cur, edges[0], edges[-1]), edges)[0] / len(cur)
e, a = np.maximum(e, 1e-4), np.maximum(a, 1e-4)
psi = np.sum((a - e) * np.log(a / e))
print(f"PSI = {psi:.2f}, KS distance = {stats.ks_2samp(ref, cur).statistic:.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Is the model that scores loan applications still looking at the same kind of applicants it was built on?',
      whatTheyDid: 'A risk team compares each input column of this month\'s applications with the training data using PSI. When income and age move past 0.25 after a new marketing campaign, they review the model before it scores more applicants.',
    },
  ],
  repos: [
    { fullName: 'evidentlyai/evidently', role: 'implements', module: 'evidently.presets.DataDriftPreset' },
    { fullName: 'SeldonIO/alibi-detect', role: 'implements', module: 'alibi_detect.cd.KSDrift' },
  ],
  keyPaper: { title: 'Failing Loudly: An Empirical Study of Methods for Detecting Dataset Shift', authors: 'Stephan Rabanser et al.', year: 2018, url: 'https://arxiv.org/abs/1810.11953' },
  sandbox: {
    prep: ['Keep a saved reference column from when the model was built.', 'Pick a current column covering the same measure, in the same units.', 'Fix the PSI bins on the reference data.'],
    sliderHelp: {
      n: { meaning: 'How many rows each period holds.', fromData: 'Count the rows in your reference period and in your current period.' },
      center: { meaning: 'The usual value of the column in the reference period.', fromData: 'Take the average or median of the column from the reference period.' },
      spread: { meaning: 'How much ordinary rows differ from each other.', fromData: 'Use the standard deviation of the reference column.' },
      shift: { meaning: 'How far the typical value moved, in spreads.', fromData: 'Subtract the reference average from the current average, then divide by the reference spread.' },
      widen: { meaning: 'How many times wider the spread became.', fromData: 'Divide the current standard deviation by the reference standard deviation.' },
    },
    kind: 'data-drift', mode: 'real', headline: 'psi',
    params: [
      { key: 'n', label: 'Rows in each period', min: 100, max: 1000, step: 50, default: 500 },
      { key: 'center', label: 'Typical value (reference)', min: 0, max: 100, step: 1, default: 50 },
      { key: 'spread', label: 'Natural spread', min: 1, max: 20, step: 0.5, default: 8 },
      { key: 'shift', label: 'How far the average moved (in spreads)', min: 0, max: 3, step: 0.25, default: 0 },
      { key: 'widen', label: 'How much wider it got (times)', min: 1, max: 3, step: 0.25, default: 1 },
    ],
    labels: { psi: 'PSI', ks: 'KS distance' },
    compute: (p, rng) => {
      const a = normPool(rng, 1000), b = normPool(rng, 1000), n = Math.round(p.n);
      const ref = a.slice(0, n).map((z) => p.center + p.spread * z), cur = b.slice(0, n).map((z) => p.center + p.spread * (p.shift + p.widen * z));
      const s = driftScores(ref, cur);
      return { values: { psi: s.psi, ks: s.ks }, chart: groupsChart([['Reference', ref.slice(0, 100)], ['Current', cur.slice(0, 100)]]) };
    },
  },
};
export default detail;
