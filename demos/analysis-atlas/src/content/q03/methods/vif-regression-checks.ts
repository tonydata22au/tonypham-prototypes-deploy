import { vifs } from '../../../lib/stats/rb3';
import type { MethodDetail } from '../../types';
import { barsChart } from '../../q02/sim';
import { tex } from '../sim';

const cap = (v: number) => (Number.isFinite(v) ? Math.min(v, 999) : 999);

const detail: MethodDetail = {
  id: 'vif-regression-checks',
  analogy: 'Two people carry one heavy box, and you want to know how much each one lifts. If one holds the left end and the other the right end, you can tell. If they stand shoulder to shoulder and grip the same spot, you cannot. A variance inflation factor asks, for each input, how much of it is already carried by the others. The more overlap, the less you can trust the share each input gets.',
  formula: {
    latex: '\\sym{vif}{\\mathrm{VIF}_j} = \\dfrac{1}{1 - \\sym{r2}{R_j^{2}}}',
    symbols: {
      vif: 'The variance inflation factor of input j. A value of 1 means no overlap with the other inputs',
      r2: 'How much of input j the other inputs can already predict, from 0 to 1. You get it by regressing input j on the other inputs',
    },
    substituted: (o) => `\\mathrm{VIF} = \\dfrac{1}{1 - ${tex(o.values.r2max)}} = ${tex(o.values.maxVif, 1)} \\quad \\text{(worst input)}`,
  },
  howToUse: {
    inputs: ['The input columns of the regression you plan to read, one row per customer or week', 'You do not need the outcome column. VIF looks only at the inputs'],
    steps: [
      'For each input, regress it on all the other inputs and note the R-squared.',
      'Turn each R-squared into a VIF with 1 divided by 1 minus R-squared.',
      'Look at the largest VIFs. The standard error of an input is multiplied by the square root of its VIF.',
      'If an input is high, drop one of the overlapping inputs, combine them, or accept that you can read their joint effect but not each one alone.',
    ],
  },
  keyMetrics: [
    { name: 'VIF of each input', range: '1 up (1 = no overlap)', meaning: 'How much the uncertainty of that input\'s coefficient is inflated by overlap with the others.' },
    { name: 'Square root of VIF', range: '1 up', meaning: 'How many times wider the error bars on that input get compared with a world where the inputs do not overlap.' },
    { name: 'R-squared of the input on the others', range: '0 to 1', meaning: 'The share of that input the other inputs already explain. A value near 1 means it adds almost nothing new.' },
  ],
  benefits: [
    'Tells you before you read any coefficient whether the coefficients can be trusted one by one.',
    'Shows which inputs overlap, so you know what to drop or combine.',
    'Needs no outcome column, so you can run it as soon as you pick your inputs.',
    'Pairs with residual checks such as Breusch-Pagan and Durbin-Watson to cover the other common regression problems.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rule of thumb, the largest VIF is 10 or more', metric: 'maxVif', op: 'gte', value: 10, means: 'overlap is high. The coefficients of the overlapping inputs are unstable, so do not read them one by one' },
      { when: 'as a rule of thumb, the largest VIF is from 5 up to 10', metric: 'maxVif', op: 'gte', value: 5, means: 'overlap is moderate. Read the coefficients with care and check whether they flip sign when you drop an input' },
      { when: 'as a rule of thumb, the largest VIF is under 5', metric: 'maxVif', op: 'lt', value: 5, means: 'overlap is low enough that you can read each coefficient on its own' },
    ],
    answerTheQuestion: 'A high VIF does not mean the model predicts badly. It means the model cannot split credit among inputs that move in step. Predictions can stay fine while individual coefficients become unreliable.',
    nextAction: 'Drop or combine the overlapping inputs, then refit. After that, check the residuals: Breusch-Pagan for errors that fan out, Durbin-Watson for errors that follow each other in time, and cluster-robust errors when rows come in groups such as stores.',
  },
  watchOutFor: [
    'The 5 and 10 cut-offs are habits, not laws. Wikipedia gives 10 as a rule of thumb and notes that 5 is also commonly used.',
    'VIF finds overlap among inputs only. It says nothing about whether the model has the right inputs or the right shape.',
    'If you drop one of two overlapping inputs, the one you keep soaks up the effect of both. Say so when you report it.',
    'A model built only for prediction can live with a high VIF. A model you want to explain input by input cannot.',
  ],
  fitsWhen: [
    'You regress one outcome on several inputs and want to read the effect of each input.',
    'Two inputs look alike, such as price and discount, or ad spend on two channels that run together.',
    'A coefficient has a surprising sign or a huge error bar and you want to know why.',
  ],
  assumptions: [
    { text: 'As a rough guide, you have at least 30 rows, and many more rows than inputs.', check: 'min-rows' },
    { text: 'All inputs are measured numbers, and no row has a far-out value that creates overlap by itself.', check: 'no-extreme-outliers' },
    { text: 'The inputs are the same columns you will use in the regression, with the same rows.' },
  ],
  alternatives: [
    { id: 'ols-regression', pickWhen: 'When you are ready to fit the regression itself, after the overlap check passes.' },
    { id: 'pearson', pickWhen: 'When you only have two inputs and a plain correlation between them is enough to show the overlap.' },
    { id: 'partial-correlation', pickWhen: 'When you want the link between two columns with one shared driver held still.' },
  ],
  cues: { tool: 'Python: statsmodels.stats.outliers_influence.variance_inflation_factor(X, i) with a constant column added to X. Residual checks: statsmodels.stats.diagnostic.het_breuschpagan and statsmodels.stats.stattools.durbin_watson.' },
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm
from statsmodels.stats.outliers_influence import variance_inflation_factor
from statsmodels.stats.diagnostic import het_breuschpagan
from statsmodels.stats.stattools import durbin_watson

rng = np.random.default_rng(42)
n = 120
price = rng.normal(size=n)
discount = 0.95 * price + np.sqrt(1 - 0.95**2) * rng.normal(size=n)   # a noisy copy of price
stores = rng.normal(size=n)
sales = 2 * price + stores + rng.normal(size=n)

X = sm.add_constant(np.column_stack([price, discount, stores]))
for i, name in enumerate(["price", "discount", "stores"], start=1):
    print(f"VIF {name}: {variance_inflation_factor(X, i):.1f}")

fit = sm.OLS(sales, X).fit()
print("Breusch-Pagan p-value:", round(het_breuschpagan(fit.resid, X)[1], 3))
print("Durbin-Watson:", round(durbin_watson(fit.resid), 2))
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A pricing team regresses weekly sales on price and on discount depth. Price comes out with a wrong sign and a huge error bar. Why?',
      whatTheyDid: 'They ran VIF and found both inputs above 6, because discounts follow list-price changes closely. They kept discount depth only, and the price coefficient stopped flipping sign.',
    },
    {
      kind: 'typical',
      question: 'A marketer regresses sign-ups on spend in three channels. Two channels always run in the same weeks. Can she rank them?',
      whatTheyDid: 'VIF showed the two channels overlapped heavily. She merged them into one "paid social" input and reported the joint effect, because the data could not split it.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.outliers_influence.variance_inflation_factor' },
  ],
  sandbox: {
    prep: ['List the input columns you plan to put in the regression.', 'Remove rows where any input is blank, so every column has the same rows.', 'Compute the correlation between each pair of inputs. Pairs near 0.9 are your first suspects.'],
    kind: 'vif', mode: 'real', headline: 'maxVif',
    params: [
      { key: 'overlap', label: 'How closely two inputs overlap', min: 0, max: 0.99, step: 0.01, default: 0.95, meaning: 'How closely input B copies input A. At 0 they are unrelated. Near 1 B is almost a noisy copy of A.', fromData: 'The correlation between your two most alike input columns, from =CORREL.' },
      { key: 'mix', label: 'Share of input C built from A and B', min: 0, max: 0.9, step: 0.05, default: 0.3, meaning: 'How much a third input is made up of the first two. Zero means C stands on its own.', fromData: 'The correlation of your third input column with the average of the first two.' },
      { key: 'extra', label: 'Unrelated extra inputs', min: 0, max: 3, step: 1, default: 1, meaning: 'How many more inputs are in the model that do not overlap with the rest.', fromData: 'The number of input columns in your regression, minus the ones that overlap.' },
      { key: 'n', label: 'Rows in your file', min: 30, max: 500, step: 10, default: 120, meaning: 'How many rows each input has.', fromData: 'The number of rows where every input is filled in.' },
    ],
    labels: { maxVif: 'Largest VIF', seTimes: 'Error bar of that input, times wider', vifA: 'VIF of input A', vifB: 'VIF of input B', vifC: 'VIF of input C', r2max: 'R-squared behind the largest VIF', n: 'Rows' },
    compute: (p, rng) => {
      const n = Math.round(p.n), extra = Math.round(p.extra), k = Math.sqrt(1 - p.overlap ** 2), m = Math.sqrt(1 - p.mix ** 2);
      const rows: number[][] = [];
      for (let i = 0; i < n; i++) { // draw order fixed, three spare columns always drawn
        const a = rng.normal(), eb = rng.normal(), ec = rng.normal(), d = [rng.normal(), rng.normal(), rng.normal()];
        const b = p.overlap * a + k * eb;
        rows.push([a, b, p.mix * (a + b) / 2 + m * ec, ...d.slice(0, extra)]);
      }
      const v = vifs(rows).map(cap), maxVif = Math.max(...v);
      return {
        values: { maxVif, seTimes: Math.sqrt(maxVif), vifA: v[0], vifB: v[1], vifC: v[2], r2max: 1 - 1 / maxVif, n },
        chart: barsChart(v.map((x, i) => [i < 3 ? `Input ${'ABC'[i]}` : `Extra ${i - 2}`, x] as [string, number])),
      };
    },
  },
};
export default detail;
