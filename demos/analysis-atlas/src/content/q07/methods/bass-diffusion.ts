import type { MethodDetail } from '../../types';
import { tex } from '../sim';

/** Bass model in continuous time: N(t) = adopters so far, rate = p (m - N) + q (N / m)(m - N). */
export const bassAt = (p: number, q: number, m: number, t: number) => {
  const e = Math.exp(-(p + q) * t);
  const N = (m * (1 - e)) / (1 + (q / p) * e);
  const innov = p * (m - N), imit = (q * N * (m - N)) / m;
  return { N, innov, imit, rate: innov + imit };
};

const detail: MethodDetail = {
  id: 'bass-diffusion',
  analogy: 'Think of a new phone reaching a town. A few early fans buy it because they love new things. Everyone else buys after they see a neighbour with one. Early on, sales are slow. As more neighbours own it, sales speed up. Later, few buyers are left and sales fade. The Bass model puts numbers on both groups.',
  formula: {
    latex: '\\sym{rate}{s(t)} = \\sym{p}{p}\\,(\\sym{m}{m} - N(t)) + \\sym{q}{q}\\,\\dfrac{N(t)}{m}\\,(m - N(t)), \\qquad \\sym{peak}{t^{*}} = \\dfrac{\\ln(q/p)}{p + q}',
    symbols: {
      rate: 'New buyers per period at time t. It is the sum of the "early fans" part and the "copy the neighbours" part',
      p: 'Innovation: the share of people still waiting who buy each period on their own, with no one to copy. Typically small',
      q: 'Imitation: how strongly people copy those who already bought. A bigger q gives a steeper take-off',
      m: 'Market size: the total number of people who will ever buy',
      peak: 'The time after launch when sales are highest. It exists only when q is larger than p; otherwise sales fall from day one',
    },
    substituted: (o, p) => `s(t^{*}) = ${tex(o.values.innov, 0)} + ${tex(o.values.imit, 0)} = ${tex(o.values.rate, 0)}\\text{ per period},\\quad t^{*} = \\dfrac{\\ln(${tex(p.q, 2)}/${tex(p.p, 3)})}{${tex(p.p, 3)} + ${tex(p.q, 2)}} = ${tex(o.values.peakT, 1)}`,
  },
  howToUse: {
    inputs: ['A date column and a column of new buyers per period (units sold or sign-ups), one row per period since launch', 'A guess at the total market size, from a market report or your own customer count'],
    steps: [
      'Plot new buyers per period since launch. A hump that rises and then falls suits the Bass model.',
      'Fit p, q and market size to the rows so far with a curve fit. A few periods past the first peak give much firmer numbers.',
      'Check the fit against the real rows, then read the fitted peak time and total market.',
      'Re-fit as each new period arrives. Early fits are unstable, so show a range rather than one curve.',
    ],
  },
  keyMetrics: [
    { name: 'Peak time', range: 'any number; 0 or below means sales fall from launch', meaning: 'Periods after launch when sales are highest. A negative value means q is below p, so there is no hump.' },
    { name: 'Peak sales', range: '0 up to the market size per period', meaning: 'New buyers per period at the top of the hump. It splits into early fans and neighbours copying.' },
    { name: 'Share adopted by the end of the window', range: '0% to 100%', meaning: 'How much of the market has bought by the last period you plan for.' },
  ],
  benefits: [
    'Forecasts a product that has little or no sales history, using only three numbers.',
    'Splits growth into "early fans" and "word of mouth", which tells you where to spend.',
    'Gives a peak date and total market, which help plan stock and staffing.',
    'Works well for one-off purchases such as devices, subscriptions and memberships.',
  ],
  interpretingResults: {
    rules: [
      { when: 'peak time is 0 or below (q is not above p)', metric: 'peakT', op: 'lte', value: 0, means: 'sales are highest at launch and then fall: people do not copy each other enough to build a hump' },
      { when: 'the peak lies after the last period you plan for', metric: 'peakBeyond', op: 'gte', value: 1, means: 'sales are still climbing at the end of your window, so the hump comes later than your plan' },
      { when: 'the peak falls inside the window', metric: 'peakT', op: 'gt', value: 0, means: 'sales rise to a peak and then fade inside your planning window' },
    ],
    answerTheQuestion: 'The curve says when sales will peak and how many buyers the product can win in total. The answer is only as firm as the three numbers you fed in.',
    nextAction: 'Fit p, q and market size to your first periods, re-fit each period, and plan stock for the range of fits rather than one line. Compare the fit with a backtest.',
  },
  watchOutFor: [
    'Fits made before the first peak are shaky. Small changes in the early rows swing the market size by a lot.',
    'The model suits one-off purchases. Repeat purchases, price changes and big promotions are not in it.',
    'Market size is a guess unless you know it. A wrong market size shifts the whole curve.',
    'The curve assumes the same p and q throughout. A new channel or a rival launch breaks it.',
  ],
  fitsWhen: [
    'You launch a new product and have few sales rows, or none.',
    'People buy once, such as a device, a plan or an app install.',
    'You need to guess when sales peak and how large the market is.',
  ],
  assumptions: [
    { text: 'You have at least 8 rows, one per period since launch, ideally past the first peak.', check: 'min-rows' },
    { text: 'Each customer buys once, and the pool of possible buyers stays fixed.' },
    { text: 'The early-fan rate and the copying rate stay about the same over time.' },
  ],
  alternatives: [
    { id: 'prophet', pickWhen: 'When you already have a long sales history with seasons and holidays, not a new launch.' },
    { id: 'chronos', pickWhen: 'When you have many series and want a ready-made model that needs no fitting of p and q.' },
  ],
  cues: { tool: 'Python: pymc_marketing.bass for a Bayesian fit, or scipy.optimize.curve_fit on the curve above. Excel: Solver can fit p, q and market size to a column of weekly sales.' },
  python: {
    snippet: `import numpy as np
from scipy.optimize import curve_fit

def bass_sales(t, p, q, m):
    """New adopters between t-1 and t: m * (F(t) - F(t-1))."""
    F = lambda x: (1 - np.exp(-(p + q) * x)) / (1 + (q / p) * np.exp(-(p + q) * x))
    return m * (F(t) - F(t - 1))

rng = np.random.default_rng(42)
t = np.arange(1, 21)                                   # one row per month since launch
sales = bass_sales(t, 0.03, 0.4, 10000) + rng.normal(0, 40, t.size)

(p, q, m), _ = curve_fit(bass_sales, t, sales, p0=[0.02, 0.3, 8000], bounds=([1e-4, 1e-3, 100], [0.5, 2, 1e6]))
peak = np.log(q / p) / (p + q) if q > p else 0.0
print(f"p {p:.3f}, q {q:.3f}, market size {m:,.0f}")
print(f"peak at month {peak:.1f}  (true value {np.log(0.4 / 0.03) / 0.43:.1f})")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A hardware team launches a smart speaker. After 6 months of sales, when will monthly sales peak and how many units can they sell in total?',
      whatTheyDid: 'They fitted p, q and market size to 6 monthly sales figures and showed a range of curves instead of one. This told operations to expect the peak several months later, so stock was ordered in stages.',
    },
    {
      kind: 'typical',
      question: 'A subscription app has run for 3 months. Is growth driven by ads (early fans) or by word of mouth (copying)?',
      whatTheyDid: 'They fitted the Bass model to weekly sign-ups. A large q and a small p showed that referrals did most of the work, so they put budget into a referral bonus instead of more ads.',
    },
  ],
  repos: [
    { fullName: 'pymc-labs/pymc-marketing', role: 'implements', module: 'pymc_marketing.bass' },
  ],
  sandbox: {
    prep: ['Put one row per period since launch with the number of new buyers in each.', 'Write down a market-size guess from a report or your customer list.', 'Plot new buyers per period and look for a rising-then-falling hump.'],
    kind: 'bass-diffusion', mode: 'illustrative', headline: 'peakT',
    params: [
      { key: 'p', label: 'Early-fan rate (p)', min: 0.001, max: 0.1, step: 0.001, default: 0.03, meaning: 'The share of people still waiting who buy each period without seeing anyone else own it. It sets how fast launch starts.', fromData: 'Sales in the very first period divided by your market-size guess.' },
      { key: 'q', label: 'Copying rate (q)', min: 0.05, max: 0.8, step: 0.01, default: 0.4, meaning: 'How strongly buyers influence others. Bigger values give a steeper take-off and an earlier peak.', fromData: 'How quickly new buyers per period grow in your first few rows, compared with the first period.' },
      { key: 'm', label: 'Market size (people who will ever buy)', min: 1000, max: 100000, step: 1000, default: 10000, meaning: 'The total number of people who will ever buy the product. It scales the whole curve.', fromData: 'A market-report figure, or your count of people who fit the target customer in your CRM file.' },
      { key: 'periods', label: 'Periods you plan for', min: 6, max: 40, step: 1, default: 20, meaning: 'How many periods ahead the plan runs, such as 20 months from launch.', fromData: 'The number of rows you want forecast, counted in the same period as your sales column (month, week).' },
    ],
    labels: { peakT: 'Peak time (periods after launch, 0 or below = falling from launch)', rate: 'Sales per period at the peak', innov: 'Early-fan part of peak sales', imit: 'Copying part of peak sales', shareEnd: 'Share of market adopted by the end of the plan', peakBeyond: 'Peak is after the plan ends (1 = yes)' },
    compute: (p) => {
      const peakT = Math.log(p.q / p.p) / (p.p + p.q);
      const at = bassAt(p.p, p.q, p.m, Math.max(0, peakT));
      const n = Math.round(p.periods);
      const pts: [number, number][] = Array.from({ length: n }, (_, i) => [i + 1, bassAt(p.p, p.q, p.m, i + 1).N - bassAt(p.p, p.q, p.m, i).N]);
      return {
        values: { peakT, rate: at.rate, innov: at.innov, imit: at.imit, shareEnd: bassAt(p.p, p.q, p.m, n).N / p.m, peakBeyond: peakT > n ? 1 : 0 },
        chart: { type: 'line', series: [{ label: 'New buyers per period', points: pts }], marker: peakT > 0 && peakT <= n ? peakT : undefined },
      };
    },
  },
};
export default detail;
