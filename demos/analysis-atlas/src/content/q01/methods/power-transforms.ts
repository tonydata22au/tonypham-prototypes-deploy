import { skewness } from '../../../lib/stats/summary';
import { boxCox, boxCoxLambda } from '../../../lib/stats/prep';
import type { MethodDetail } from '../../types';
import { COLUMN_SLIDERS, barsChart, pools, tex } from '../sim';

const HUGE = COLUMN_SLIDERS.find((s) => s.key === 'outliers')!;

const detail: MethodDetail = {
  id: 'power-transforms',
  analogy: 'A map of the world makes Greenland look as big as Africa, because it stretches the far north. A different projection squeezes that stretch back. A power transform does the same to a lopsided column: it squeezes the long tail of big values so the picture is more even.',
  formula: {
    latex: '\\sym{y}{x_i^{(\\lambda)}} = \\begin{cases} \\dfrac{\\sym{xi}{x_i}^{\\sym{lam}{\\lambda}} - 1}{\\lambda} & \\lambda \\neq 0 \\\\[6pt] \\ln x_i & \\lambda = 0 \\end{cases}',
    symbols: {
      y: 'The transformed value (Box-Cox, which needs every x to be above zero)',
      xi: 'One value in your column',
      lam: 'The power, chosen so the transformed column looks as close to a bell shape as possible. A value of 0 means "take the log"',
    },
    substituted: (o) => `\\lambda = ${tex(o.values.lambda)},\\ \\text{skew}: ${tex(o.values.skewBefore)} \\rightarrow ${tex(o.values.skewBoxCox)}`,
  },
  howToUse: {
    inputs: ['One column of numbers that leans to one side', 'For Box-Cox and the plain log, every value must be above zero', 'At least about 30 values'],
    steps: [
      'Check the lean first: plot a histogram or compute the skewness.',
      'Pick a transform. Use the log for a quick fix, Box-Cox to let the data choose the power, or Yeo-Johnson if zeros or negatives are present.',
      'Let the software fit the power (lambda) and transform the column.',
      'Check the lean again, run your test or model on the new scale, and convert results back for the report.',
    ],
  },
  keyMetrics: [
    { name: 'Skewness before and after', range: 'Near 0 for an even shape', meaning: 'How lopsided the column is. A good transform moves it toward 0.' },
    { name: 'Fitted lambda', range: 'Often between -2 and 2', meaning: 'The power the data chose. Near 0 means the log, 1 means no change, and 0.5 means the square root.' },
    { name: 'Skewness after the log', range: 'Near 0 for an even shape', meaning: 'A check on whether the simple log is enough, so you can skip fitting a power.' },
  ],
  benefits: [
    'Makes a long-tailed column such as revenue usable for tests and regression that expect an even shape.',
    'Lets one setting (lambda) fit many different amounts of lean.',
    'Tames giant values without deleting any row.',
    'Is easy to run, and easy to undo after the analysis.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rule of thumb, the column is strongly lopsided, with skewness of 1 or more in either direction', metric: 'skewBefore', op: 'abs-gte', value: 1, means: 'a transform will likely help: compare the log and Box-Cox, and pick the one with skewness closest to 0' },
      { when: 'as a rule of thumb, the column is not strongly lopsided, with skewness under 1', metric: 'skewBefore', op: 'abs-lt', value: 1, means: 'the column is close enough to even: a transform adds little, so leave the data on its own scale' },
    ],
    answerTheQuestion: 'A power transform answers "can I rescale this column so it behaves more evenly, without deleting any rows?"',
    nextAction: 'Run your test or model on the transformed column. Report effects on the original scale, or say clearly that they are on the transformed scale.',
  },
  fitsWhen: [
    'A revenue or volume column has a long tail of big values and a test or model expects an even shape.',
    'You want to keep every row and change only the scale.',
    'The spread grows with the size of the value, so large rows vary far more than small ones.',
  ],
  assumptions: [
    { text: 'Box-Cox and the log need every value above zero. Zeros and negatives need a shift, or Yeo-Johnson.' },
    { text: 'A few giant values can dominate the fitted power. Check the lean with and without them.', check: 'no-extreme-outliers' },
    { text: 'Use at least about 30 values, so the fitted power is stable.', check: 'min-rows' },
  ],
  alternatives: [
    { id: 'mann-whitney-u-test', pickWhen: 'When you only need to compare two groups and would rather use a rank test than change the scale of the data.' },
    { id: 'winsorising', pickWhen: 'When the lean comes from a few extreme rows, not from the whole shape of the column.' },
  ],
  cues: {
    tool: 'In Python, scipy.stats.boxcox(x) returns the transformed column and the fitted lambda. sklearn.preprocessing.PowerTransformer(method="yeo-johnson") also handles zeros and negatives. In a spreadsheet, use =LN(A2) for the log.',
    sql: 'SELECT LN(revenue) AS log_revenue FROM orders WHERE revenue > 0; -- the log needs positive values',
  },
  fixedConstants: [],
  watchOutFor: [
    'Box-Cox and the log fail on zeros and negative values. Check for them before you start.',
    'Results on the transformed scale are not in your original units. A mean of logs is not the mean of the data.',
    'The transform makes the shape more even. It does not remove outliers or fix a wrong model.',
    'Fit the power on training data only if you will predict on new rows later.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats
from sklearn.preprocessing import PowerTransformer

rng = np.random.default_rng(42)
x = rng.lognormal(mean=4, sigma=0.8, size=300)         # lopsided, all positive
y, lam = stats.boxcox(x)                               # Box-Cox: positive values only
yj = PowerTransformer(method="yeo-johnson").fit_transform(x.reshape(-1, 1)).ravel()
print(f"skew before = {stats.skew(x):.2f}")
print(f"skew after Box-Cox = {stats.skew(y):.2f} (lambda = {lam:.2f})")
print(f"skew after log = {stats.skew(np.log(x)):.2f}")
print(f"skew after Yeo-Johnson = {stats.skew(yj):.2f}")
`,
    packages: ['numpy', 'scipy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How do you compare average basket value across stores when a few big baskets make the column very lopsided?',
      whatTheyDid: 'An analyst takes the log of basket value, checks that the lean has mostly gone, and runs the store comparison on the log scale. She then converts the difference back into a percentage change for the report.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.preprocessing.PowerTransformer' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.boxcox' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Check that every value is above zero. Box-Cox and the log cannot take zeros or negatives.', 'Check the lean with a histogram before you transform.'],
    kind: 'power-transforms', mode: 'real', headline: 'skewBoxCox',
    params: [
      COLUMN_SLIDERS[0],
      { key: 'typical', label: 'Typical value', min: 1, max: 200, step: 1, default: 50,
        meaning: 'The middle value of the column. Every value stays above zero.', fromData: 'Take the median of your column.' },
      { key: 'lean', label: 'How lopsided', min: 0.1, max: 1.5, step: 0.1, default: 0.8,
        meaning: 'How long the tail of big values is. Higher means a stronger lean.', fromData: 'Take the standard deviation of the log of your column. A higher value means a stronger lean.' },
      { ...HUGE, label: 'Number of huge values', default: 0 },
    ],
    labels: { skewBefore: 'Skewness before', skewLog: 'Skewness after log', skewBoxCox: 'Skewness after Box-Cox', lambda: 'Fitted lambda' },
    compute: (p, rng) => {
      const n = Math.round(p.n), k = Math.min(Math.round(p.outliers), n - 1);
      const x = pools(rng, 1)[0].slice(0, n).map((z) => p.typical * Math.exp(p.lean * z));
      for (let i = 0; i < k; i++) x[i] = p.typical * Math.exp(p.lean * 4) * (1 + 0.1 * i);
      const lambda = boxCoxLambda(x), skewBefore = skewness(x), skewLog = skewness(x.map(Math.log)), skewBoxCox = skewness(boxCox(x, lambda));
      return {
        values: { skewBefore, skewLog, skewBoxCox, lambda },
        chart: barsChart([['Before', skewBefore], ['After log', skewLog], ['After Box-Cox', skewBoxCox]]),
      };
    },
  },
};
export default detail;
