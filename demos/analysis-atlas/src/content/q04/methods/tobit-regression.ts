import type { MethodDetail } from '../../types';
import { tableChart, normPool } from '../../q02/sim';
import { tex } from '../sim';

const NMAX = 400;
const cdf = (z: number) => { // Abramowitz-Stegun erf approximation
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), s = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return 0.5 * (1 + (z < 0 ? -s : s));
};
const logPdf = (z: number) => -0.5 * z * z - 0.5 * Math.log(2 * Math.PI);

/** Minimise f with a plain Nelder-Mead search (fine for 3 numbers; no derivatives). */
function nelderMead(f: (x: number[]) => number, x0: number[], iters = 400): number[] {
  const n = x0.length;
  let S = [x0, ...x0.map((_, i) => x0.map((v, j) => (i === j ? v + 0.3 : v)))].map((x) => ({ x, v: f(x) }));
  for (let it = 0; it < iters; it++) {
    S.sort((a, b) => a.v - b.v);
    const c = x0.map((_, j) => S.slice(0, n).reduce((s, p) => s + p.x[j], 0) / n), w = S[n];
    const mv = (t: number) => { const x = c.map((v, j) => v + t * (w.x[j] - v)); return { x, v: f(x) }; };
    const r = mv(-1);
    if (r.v < S[0].v) { const e = mv(-2); S[n] = e.v < r.v ? e : r; }
    else if (r.v < S[n - 1].v) S[n] = r;
    else { const k = mv(r.v < w.v ? -0.5 : 0.5); if (k.v < Math.min(r.v, w.v)) S[n] = k; else S = S.map((p, i) => (i === 0 ? p : { x: p.x.map((v, j) => S[0].x[j] + 0.5 * (v - S[0].x[j])), v: f(p.x.map((v, j) => S[0].x[j] + 0.5 * (v - S[0].x[j]))) })); }
  }
  S.sort((a, b) => a.v - b.v);
  return S[0].x;
}

const detail: MethodDetail = {
  id: 'tobit-regression',
  analogy: 'A bathroom scale stops at 150 kg. Everyone heavier shows 150, so the pile at the top hides how heavy they really are. Tobit regression treats those 150s as "at least 150", not as exact values, and fits the line that fits that story.',
  formula: {
    latex: '\\ell = \\sum_{\\text{seen}} \\ln\\!\\Big[\\tfrac{1}{\\sym{sigma}{\\sigma}}\\,\\phi\\!\\big(\\tfrac{y_i-\\beta_0-\\sym{b1}{\\beta_1} x_i}{\\sigma}\\big)\\Big] + \\sum_{\\text{capped}} \\ln\\!\\Big[1-\\Phi\\!\\big(\\tfrac{\\sym{cap}{c}-\\beta_0-\\beta_1 x_i}{\\sigma}\\big)\\Big]',
    symbols: {
      sigma: 'The spread of the unexplained part of the answers, estimated from the data',
      b1: 'How much the underlying score moves per unit of x. Tobit picks the value that makes the whole expression as large as possible',
      cap: 'The top limit (ceiling) where answers pile up, such as 5 on a 1-to-5 scale. You set it from your scale. This page shows a ceiling; a bottom limit (floor) works the same way with the other end of the curve',
    },
    substituted: (o) => `\\beta_1^{\\text{Tobit}} = ${tex(o.values.tobit)} \\ \\text{vs}\\ \\beta_1^{\\text{OLS}} = ${tex(o.values.ols)}`,
  },
  howToUse: {
    inputs: ['One outcome column with a clear limit, such as a 1-to-5 rating with many 5s', 'One or more input columns', 'The limit itself: the scale maximum or minimum, which you choose'],
    steps: [
      'Count how many answers sit exactly on the limit. If it is only a few, plain regression is enough.',
      'Set the limit to the scale maximum (or minimum) and mark every answer on it as capped.',
      'Fit the Tobit model by maximum likelihood, which treats capped answers as "at least the limit".',
      'Fit plain regression too and compare the weights. If they differ a lot, report the Tobit one and say why.',
    ],
  },
  keyMetrics: [
    { name: 'Share of answers at the limit', range: '0% to 100%', meaning: 'How many answers are capped. The more there are, the more plain regression understates the true effect.' },
    { name: 'Tobit weight size minus plain weight size', range: 'any number; 0 = no difference', meaning: 'How far the cap pulled the plain slope toward zero, whichever way the effect points. Near 0 means the ceiling did not change the conclusion.' },
    { name: 'Spread of the unexplained part (sigma)', range: 'above 0', meaning: 'How much answers vary around the line. A big value with many caps means the true scores reach far above the limit.' },
  ],
  benefits: [
    'Recovers the real slope when many answers pile up at a top limit. A bottom limit works the same way.',
    'Works as a check: if the Tobit and plain weights agree, the ceiling did not matter.',
    'Uses every row, including the capped ones, with no data thrown away.',
    'Reads like plain regression: a weight per input.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, the Tobit weight is more than 0.05 larger in size than the plain weight', metric: 'gap', op: 'gt', value: 0.05, means: 'the ceiling hid part of the effect, and plain regression understated it' },
      { when: 'as a rough guide, the Tobit weight is more than 0.05 smaller in size than the plain weight', metric: 'gap', op: 'lt', value: -0.05, means: 'the Tobit weight is smaller, which is unusual: check the limit and the data' },
      { when: 'as a rough guide, the two weights differ in size by less than 0.05', metric: 'gap', op: 'abs-lt', value: 0.05, means: 'the ceiling made little difference, so plain regression is a fair summary' },
    ],
    answerTheQuestion: 'If the Tobit weight is clearly larger in size than the plain weight, the ceiling was hiding part of the effect. If they match, the ceiling did not change your conclusion.',
    nextAction: 'Report the Tobit weight next to the plain one and say how many answers sat at the limit. If the answers are really ordered categories, an ordered model may suit better.',
  },
  fitsWhen: ['Many answers sit at a top limit, such as a 5 on a 1-to-5 scale. A bottom limit works the same way.', 'You think the true scores would go beyond the limit if the scale allowed.', 'You want to test whether the ceiling changes your conclusion.'],
  assumptions: [
    { text: 'As a rough guide, there are at least 100 rows, so the fit has enough uncapped answers to work with.', check: 'min-rows' },
    { text: 'The scale steps are treated as equal numbers, so a 5 is one step above a 4.', check: 'interval-scale' },
    { text: 'The hidden score follows a bell curve around the line, with the same spread for every row.' },
  ],
  alternatives: [
    { id: 'ols-regression', pickWhen: 'When only a few answers sit at the limit, so a plain line is fine.' },
    { id: 'poisson-regression', pickWhen: 'When the outcome is a count, not a scale with a cap.' },
    { id: 'quantile-regression', pickWhen: 'When you care about a middle or low point of the answers, which the cap does not touch.' },
  ],
  cues: { tool: 'In Excel, count the answers on the limit first. The fit itself needs R (censReg or AER::tobit) or Python code like the snippet here.' },
  watchOutFor: [
    'The limit is set by you, from the scale maximum. Set it wrong and the answer is wrong.',
    'The model assumes the hidden scores follow a bell curve with equal spread. Skew or changing spread can bias the Tobit weight.',
    'It suits real caps, such as a scale maximum. Do not use it for zeros that mean "no purchase", where a different model fits.',
    'Python statsmodels has no ready Tobit function, so you write the likelihood or use a package.',
  ],
  python: {
    snippet: `import numpy as np
from scipy.optimize import minimize
from scipy.stats import norm
import statsmodels.api as sm

rng = np.random.default_rng(42)
n, cap = 500, 5.0                      # cap = scale maximum, chosen by you
x = rng.normal(size=n)
latent = 4.0 + 1.0 * x + rng.normal(scale=1.0, size=n)
y = np.minimum(latent, cap)            # answers above the cap show as the cap
capped = y >= cap
X = sm.add_constant(x)

def negloglik(theta):
    b, sigma = theta[:2], np.exp(theta[2])
    mu = X @ b
    ll_seen = norm.logpdf(y[~capped], mu[~capped], sigma)
    ll_cap = norm.logsf((cap - mu[capped]) / sigma)
    return -(ll_seen.sum() + ll_cap.sum())

ols = sm.OLS(y, X).fit()
t = minimize(negloglik, np.r_[ols.params, 0.0], method="BFGS")
print(f"share at the cap: {capped.mean():.0%}")
print(f"true slope 1.00 | OLS slope {ols.params[1]:.2f} | Tobit slope {t.x[1]:.2f}")
print(f"Tobit spread (sigma) {np.exp(t.x[2]):.2f}")
`,
    packages: ['numpy', 'scipy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Does staff training raise satisfaction when most customers already give a 5?',
      whatTheyDid: 'A retailer sees 60% of ratings at 5 out of 5. Plain regression says training adds 0.2 points; the Tobit fit says 0.35, because the 5s hide how much happier some customers became.',
    },
    {
      kind: 'typical',
      question: 'Do test scores rise with study hours when many students hit the maximum mark?',
      whatTheyDid: 'A school fits scores on hours studied. Many students get 100, so the Tobit weight comes out larger than the plain one, and the school uses it to judge the program.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.base.model.GenericLikelihoodModel (write the Tobit likelihood)' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.optimize.minimize' },
  ],
  sandbox: {
    prep: ['Count how many answers sit exactly on the scale maximum or minimum.', 'Set the limit to the scale maximum (or minimum): you choose it from your scale.', 'Check that scale steps are equal enough to treat as numbers.'],
    kind: 'tobit', mode: 'illustrative', headline: 'gap',
    params: [
      { key: 'n', label: 'Rows in the file', min: 50, max: 400, step: 10, default: 200, meaning: 'How many answers you fit.', fromData: 'The number of rows with the outcome and the input filled in.' },
      { key: 'slope', label: 'True effect of x on the hidden score', min: -1.5, max: 1.5, step: 0.1, default: 1, meaning: 'How much the hidden score moves per unit of x. In real data you do not know it; it is set here so you can see how far each fit lands from it.', fromData: 'Not known in real data. Compare the plain and Tobit weights to see the likely range.' },
      { key: 'room', label: 'Room between the typical answer and the limit', min: 0, max: 3, step: 0.25, default: 1, meaning: 'How far the typical hidden score sits below the limit, in units of spread. Smaller values mean more answers pile up at the limit.', fromData: 'The share of answers on the limit: about 1 in 6 answers on the limit matches a value near 1; about half on the limit matches a value near 0.' },
      { key: 'spread', label: 'Spread of the unexplained part', min: 0.5, max: 2, step: 0.1, default: 1, meaning: 'How much answers vary around the line for reasons x does not explain.', fromData: 'Look at answers from customers with the same x: if they differ by about a point either way, the value is near 1.' },
    ],
    labels: { gap: 'Tobit weight size minus plain weight size', ols: 'Plain regression weight', tobit: 'Tobit weight', capped: 'Answers at the limit (%)', slope: 'True effect set in the sandbox' },
    compute: (p, rng) => {
      const zx = normPool(rng, NMAX), ze = normPool(rng, NMAX), n = Math.round(p.n), cap = 0;
      const x = zx.slice(0, n), lat = x.map((v, i) => -p.room * Math.hypot(1, p.slope, p.spread) + p.slope * v + p.spread * ze[i]);
      const y = lat.map((v) => Math.min(v, cap)), isCap = y.map((v) => v >= cap);
      const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
      const sxx = x.reduce((s, v) => s + (v - mx) ** 2, 0), sxy = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0);
      const olsB = sxx > 0 ? sxy / sxx : 0, olsA = my - olsB * mx;
      const nll = (t: number[]) => {
        const s = Math.exp(Math.max(-5, Math.min(5, t[2]))); let ll = 0;
        x.forEach((v, i) => { const m = t[0] + t[1] * v; ll += isCap[i] ? Math.log(Math.max(1e-300, 1 - cdf((cap - m) / s))) : logPdf((y[i] - m) / s) - Math.log(s); });
        return -ll;
      };
      const t = nelderMead(nll, [olsA, olsB, 0]), tobit = Number.isFinite(t[1]) ? t[1] : olsB;
      const share = (100 * isCap.filter(Boolean).length) / n;
      return {
        values: { gap: Math.abs(tobit) - Math.abs(olsB), ols: olsB, tobit, capped: share, slope: p.slope },
        chart: tableChart(['Fit', 'Weight of x', 'Distance from the true effect'], [['Plain regression', tex(olsB), tex(olsB - p.slope)], ['Tobit', tex(tobit), tex(tobit - p.slope)]]),
      };
    },
  },
};
export default detail;
