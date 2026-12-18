import { mahalanobis2d } from '../../../lib/stats/outliers';
import { zScores } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { normPool, tex } from '../sim';

const detail: MethodDetail = {
  id: 'mahalanobis-distance',
  analogy: 'A person standing 2 metres off a crowded footpath is fine. A person 2 metres off the path in the one direction nobody ever walks is not. Mahalanobis distance measures how far a row is from the centre of the data while respecting which directions the data normally stretches along.',
  formula: {
    latex: '\\sym{D2}{D^2} = (\\sym{x}{\\mathbf{x}} - \\sym{mu}{\\boldsymbol{\\mu}})^{\\top}\\,\\sym{S}{S^{-1}}\\,(\\mathbf{x} - \\boldsymbol{\\mu})',
    symbols: {
      D2: 'The squared Mahalanobis distance of one row: bigger means odder as a whole',
      x: 'One row: its values in every column',
      mu: 'The centre: the average of each column',
      S: 'The inverse of the covariance matrix, which says how the columns move together',
    },
    substituted: (o) => `\\text{cut-off} = ${tex(o.values.cut)},\\ \\text{flagged} = ${tex(o.values.flagged, 0)}`,
  },
  howToUse: {
    inputs: ['Two or more numeric columns', 'Columns that move together, so a row can be odd only in combination', 'More rows than columns, ideally many more'],
    steps: [
      'Find the average of each column and the covariance matrix, which records how the columns move together.',
      'For each row, work out its squared distance from the centre using the inverse of that matrix.',
      'Compare each distance with the chi-square cut-off for your number of columns. A common choice is the 97.5% point.',
      'Flag rows beyond the cut-off and check them at their source.',
    ],
  },
  keyMetrics: [
    { name: 'Squared distance (D²)', range: '0 or more', meaning: 'How odd a row is as a whole. For bell-shaped data it follows a chi-square curve with one step per column.' },
    { name: 'Cut-off', range: 'about 7.4 for 2 columns at the 97.5% point', meaning: 'Rows above it are flagged.' },
    { name: 'Rows flagged', range: '0 or more', meaning: 'Rows whose combination of values is unusual.' },
  ],
  benefits: [
    'Catches rows that look normal in every column on their own but odd as a combination.',
    'Needs no settings other than the cut-off.',
    'Fast, and the score has a plain meaning: distance from the centre in "typical stretches".',
    'Cheap first check before reaching for a heavier model.',
  ],
  interpretingResults: {
    rules: [
      { when: 'rows sit beyond the cut-off', metric: 'flagged', op: 'gte', value: 4, means: 'several rows are odd as a whole: look at what they have in common' },
      { when: 'a few rows sit beyond the cut-off', metric: 'flagged', op: 'gte', value: 1, means: 'a handful of rows are odd as a whole, about what chance alone gives at this cut-off: check the biggest' },
      { when: 'no rows sit beyond the cut-off', metric: 'flagged', op: 'lt', value: 1, means: 'no row is odd as a whole' },
    ],
    answerTheQuestion: 'Mahalanobis distance answers "which rows are unusual once I take into account how my columns move together?".',
    nextAction: 'Open the flagged rows and ask which column pair makes them odd. Fix, keep, or treat them as their own group.',
  },
  fitsWhen: [
    'A row can look normal in every column on its own but odd as a combination.',
    'You want a cheap first check before reaching for a heavier model.',
    'You want a score with a plain meaning: distance from the centre in typical stretches.',
  ],
  assumptions: [
    { text: 'The bulk of the rows is roughly bell-shaped. On lopsided columns the method flags honest rows.', check: 'roughly-normal' },
    { text: 'No huge rows: a few of them distort the average and covariance, so they can hide themselves.', check: 'no-extreme-outliers' },
    { text: 'The columns hold true numbers, so averages and distances make sense.', check: 'interval-scale' },
    { text: 'There are more rows than columns, and no two columns are perfectly related.' },
  ],
  alternatives: [
    { id: 'ecod', pickWhen: 'When you want a flag explained column by column, with no settings.' },
    { id: 'isolation-forest', pickWhen: 'When you have many columns or lopsided data and hundreds of rows.' },
  ],
  watchOutFor: [
    'A few huge rows distort the average and covariance, so they can hide themselves. A robust version (the minimum covariance determinant) helps.',
    'It assumes the bulk is roughly bell-shaped. On lopsided columns it flags honest rows.',
    'It fails when columns are perfectly related or there are more columns than rows, because the covariance cannot be inverted.',
    'The cut-off flags about 2.5% of clean rows by design, so a few flags are expected.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats
from scipy.spatial.distance import mahalanobis

rng = np.random.default_rng(42)
X = rng.multivariate_normal([50, 40], [[9, 6], [6, 8]], 30)
X[5] = [58, 32]                                       # fine in each column, odd as a pair
vi = np.linalg.inv(np.cov(X.T))                       # inverse covariance
d2 = np.array([mahalanobis(r, X.mean(axis=0), vi) ** 2 for r in X])
cut = stats.chi2.ppf(0.975, df=2)
print(f"cut-off = {cut:.2f}, flagged rows = {np.flatnonzero(d2 > cut).tolist()}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which machines are running in a combination of temperature, pressure and vibration that we have never seen before?',
      whatTheyDid: 'A plant team computes each machine reading\'s Mahalanobis distance from the centre of last year\'s healthy readings. No single sensor is out of range, but readings with a high distance have an unusual mix, and the maintenance team inspects those machines first.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.spatial.distance.mahalanobis' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.covariance.EmpiricalCovariance.mahalanobis' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in every column.', 'Keep only numeric columns that carry meaning.', 'Drop any column that is a perfect copy of another.'],
    sliderHelp: {
      n: { meaning: 'How many rows the table holds.', fromData: 'Count the filled rows in your table, not counting the header.' },
      relation: { meaning: 'How strongly the two columns rise and fall together.', fromData: 'Use the correlation between the two columns, for example CORREL in a spreadsheet.' },
      spread: { meaning: 'How much ordinary rows differ from each other in each column.', fromData: 'Use the standard deviation of each column.' },
      outliers: { meaning: 'How many rows break the usual pattern between the columns.', fromData: 'Count the rows your team already knows are wrong or suspicious.' },
      oddness: { meaning: 'How far the odd rows sit from the usual pattern between the columns.', fromData: 'Compare an odd row with where the other column predicts it should be, in spreads.' },
    },
    kind: 'mahalanobis-distance', mode: 'real', headline: 'flagged',
    params: [
      { key: 'n', label: 'How many rows', min: 10, max: 100, step: 1, default: 40 },
      { key: 'relation', label: 'How tightly the two columns move together', min: 0, max: 0.95, step: 0.05, default: 0.8 },
      { key: 'spread', label: 'Natural spread', min: 1, max: 20, step: 0.5, default: 8 },
      { key: 'outliers', label: 'Odd rows planted', min: 0, max: 5, step: 1, default: 2 },
      { key: 'oddness', label: 'How odd (against the usual pattern)', min: 0, max: 6, step: 0.5, default: 4 },
    ],
    labels: { flagged: 'Rows flagged (beyond the cut-off)', cut: 'Cut-off for D²', maxD2: 'Largest D²', flaggedByColumn: 'Flagged by checking each column alone' },
    compute: (p, rng) => {
      const a = normPool(rng, 100), b = normPool(rng, 100), n = Math.round(p.n), k = Math.min(Math.round(p.outliers), n - 1), r = p.relation;
      const u = a.slice(0, n), v = u.map((x, i) => r * x + Math.sqrt(1 - r * r) * b[i]);
      for (let i = 0; i < k; i++) { const s = i % 2 ? -1 : 1; u[i] = s * p.oddness * 0.7; v[i] = -s * p.oddness * 0.7; }
      const xs = u.map((x) => 50 + p.spread * x), ys = v.map((y) => 40 + p.spread * y);
      const m = mahalanobis2d(xs.map((x, i) => [x, ys[i]] as [number, number])), zx = zScores(xs), zy = zScores(ys);
      return {
        values: {
          flagged: m.flagged, cut: m.cut, maxD2: Math.max(...m.d2), flaggedByColumn: zx.filter((z, i) => Math.abs(z) > 3 || Math.abs(zy[i]) > 3).length,
        },
        chart: { type: 'scatter', points: xs.map((x, i) => [x, ys[i]] as [number, number]) },
      };
    },
  },
};
export default detail;
