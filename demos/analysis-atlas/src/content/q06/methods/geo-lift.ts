import type { MethodDetail } from '../../types';
import { tex, zOf } from '../sim';

const detail: MethodDetail = {
  id: 'geo-lift',
  analogy: 'You run a radio campaign in a few cities and leave the rest alone. A blend of the quiet cities shows what the loud ones would have sold anyway, and the extra sales above that blend are the campaign.',
  formula: {
    latex: '\\sym{lift}{\\text{lift}} = \\dfrac{\\sum_{t > T_0} \\left(\\sym{y}{Y_t} - \\sym{yhat}{\\hat{Y}_t}\\right)}{\\sum_{t > T_0} \\hat{Y}_t}',
    symbols: {
      lift: 'The extra sales from the campaign, as a share of what you would have sold anyway',
      y: 'What the test markets actually sold in week t',
      yhat: 'What the blend of untouched markets says the test markets would have sold in week t',
    },
    substituted: (o) => `\\text{lift} = ${tex(o.values.liftPct, 1)}\\% \\quad (\\text{extra sales per week} = ${tex(o.values.extra, 1)})`,
  },
  howToUse: {
    inputs: ['Sales (or sign-ups) per market per week, with one row per market and week', 'Which markets got the campaign and the week it started', 'At least 10 weeks of history before the start in at least 4 markets (one test and 3 untouched), so at least 40 market-week rows. Use more weeks if sales are seasonal'],
    steps: [
      'Pick test markets that look like the rest. Switch the campaign on there only and leave the other markets alone.',
      'Blend the untouched markets so the blend follows the test markets closely in the weeks before the start.',
      'After the start, subtract the blend from the test markets week by week to get the extra sales.',
      'Divide the extra sales by what the blend predicted to get the lift, then compare it with fake lifts from untouched markets.',
    ],
  },
  keyMetrics: [
    { name: 'Lift', range: 'any percentage, negative means a drop', meaning: 'The extra sales as a share of what the test markets would have sold without the campaign.' },
    { name: 'Extra sales per week', range: 'any number, in the units of your result', meaning: 'The weekly sales the campaign added. Divide by weekly spend to get the return on each unit spent.' },
    { name: 'Before-fit error', range: '0 upwards', meaning: 'How closely the blend followed the test markets before the start. Smaller means a more trustworthy blend.' },
  ],
  benefits: [
    'Measures real extra sales when you cannot split individual people into test and control.',
    'Works with whole markets, so it fits TV, radio, billboards and offline sales.',
    'Gives a money answer: extra sales per unit of spend.',
    'Needs only sales totals by market and week, not personal data.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, the extra sales are more than 3 times the usual before-fit error', metric: 'ratio', op: 'gte', value: 3, means: 'the campaign likely added sales' },
      { when: 'as a rough guide, the sales fell short by more than 3 times the usual before-fit error', metric: 'ratio', op: 'lte', value: -3, means: 'sales likely fell in the test markets' },
      { when: 'as a rough guide, the gap is within 3 times the usual before-fit error', metric: 'ratio', op: 'abs-lt', value: 3, means: 'no clear effect: the gap is no bigger than normal week-to-week swings' },
    ],
    answerTheQuestion: 'Yes, the campaign likely added sales if the blend tracked the test markets before the start and the lift stands out from the fake lifts of untouched markets.',
    nextAction: 'Run the same method on each untouched market and see where your real lift ranks. If the before-fit is poor, add more markets or pick test markets that are closer to the rest.',
  },
  watchOutFor: [
    'A poor before-fit means the blend is not a real stand-in, so the lift proves nothing.',
    'Ads that spill over from a test market into its neighbours shrink the measured lift.',
    'Another event in only the test markets, such as a local promotion, is counted as lift.',
    'Too few markets or too few weeks before the start leave the test unable to detect a small lift.',
  ],
  fitsWhen: ['You can switch a campaign on in some markets and off in others.', 'You have sales by market and week, with several weeks of history.', 'You cannot split individual people into test and control.'],
  assumptions: [
    { text: 'The blend of untouched markets follows the test markets closely before the start.' },
    { text: 'Untouched markets did not see the campaign.' },
    { text: 'Each market and week appears once.', check: 'no-duplicates' },
    { text: 'The result is a number you can add and compare, such as sales.', check: 'interval-scale' },
    { text: 'You have at least 40 market-week rows: 10 weeks before the start in each of 4 markets.', check: 'min-rows' },
  ],
  alternatives: [
    { id: 'synthetic-control', pickWhen: 'When the change already happened and you were not able to choose the test markets yourself.' },
    { id: 'difference-in-differences', pickWhen: 'When you have many test and control markets and their sales moved in parallel before the start.' },
    { id: 'bsts', pickWhen: 'When you have one sales series and want a forecast of what it would have done without the campaign.' },
  ],
  cues: { tool: 'R: the GeoLift package runs market selection, power checks and the lift estimate. Spreadsheet: sum the test markets and the blend per week, then subtract.' },
  python: {
    snippet: `import numpy as np
from scipy.optimize import nnls

rng = np.random.default_rng(42)
weeks, test_start, J = 30, 20, 12              # 30 weeks, campaign starts week 20, 12 comparison markets
season = 100 + 10 * np.sin(np.arange(weeks) / 4)   # sales pattern all markets share
others = season[:, None] + rng.normal(0, 3, (weeks, J))
test = season + rng.normal(0, 2, weeks)
test[test_start:] *= 1.08                      # the planted 8% lift

def blend(X, y):                               # weights that are 0 or more and add up to 1
    k = 1e3                                    # a heavy extra row pushes the weights to sum to 1
    return nnls(np.vstack([X, k * np.ones(X.shape[1])]), np.append(y, k))[0]

w = blend(others[:test_start], test[:test_start])   # weights that fit the "before" weeks
expected = others @ w                          # what the test market would have sold anyway
extra = (test - expected)[test_start:]
print(f"extra sales per week = {extra.mean():.1f}")
print(f"lift = {extra.sum() / expected[test_start:].sum():.1%}")

# placebo: pretend each comparison market got the campaign and see how big a fake lift gets
fake = []
for j in range(J):
    rest = np.delete(others, j, axis=1)
    wj = blend(rest[:test_start], others[:test_start, j])
    gap = others[test_start:, j] - rest[test_start:] @ wj
    fake.append(abs(gap.sum() / (rest[test_start:] @ wj).sum()))
print(f"largest fake lift = {max(fake):.1%}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    { kind: 'typical', question: 'Did the new radio campaign add sales, or would those sales have happened anyway?', whatTheyDid: 'A retailer switched the campaign on in six cities and left twenty alone. It blended the untouched cities to predict sales in the test cities and read the extra sales above the blend as the campaign effect.' },
    { kind: 'typical', question: 'How many extra app installs did a billboard push bring in?', whatTheyDid: 'An app team put billboards up in a handful of regions only, then compared installs there with a blend of regions without billboards, and divided the extra installs by the billboard cost.' },
  ],
  repos: [
    { fullName: 'facebookincubator/GeoLift-Legacy', role: 'implements', module: 'GeoLift (R package)', note: 'Legacy version: Meta\'s older package for picking test markets and measuring geo-level lift with synthetic control.' },
  ],
  sandbox: {
    kind: 'geo-lift', mode: 'illustrative', headline: 'liftPct',
    prep: ['Put sales in one column per market and one row per week.', 'Drop markets with missing weeks or with local events of their own.', 'Mark the test markets and the first week of the campaign.'],
    params: [
      { key: 'effect', label: 'True lift from the campaign (%)', min: -10, max: 20, step: 1, default: 8, meaning: 'How many percent more the test markets sell because of the campaign.', fromData: 'Not known in advance: this is what you are trying to measure. Try the lift you hope to see.' },
      { key: 'noise', label: 'Week-to-week swings in sales', min: 0.5, max: 6, step: 0.5, default: 2, meaning: 'How much each market\'s sales jump around from one week to the next.', fromData: 'Spread of weekly sales around the market average in your sales column, as a share of the average.' },
      { key: 'markets', label: 'Untouched markets', min: 3, max: 30, step: 1, default: 12, meaning: 'How many markets you can use to build the blend.', fromData: 'Count of markets in your table that never got the campaign.' },
      { key: 'pre', label: 'Weeks before the start', min: 10, max: 40, step: 1, default: 20, meaning: 'How many weeks of history you have before the campaign began.', fromData: 'Count of weeks before the start date in your date column.' },
      { key: 'alike', label: 'How alike the markets are', min: 0, max: 1, step: 0.05, default: 0.7, meaning: 'How closely the untouched markets move like the test markets.', fromData: 'Correlation between test-market sales and each untouched market over the weeks before the start.' },
    ],
    labels: { liftPct: 'Lift (%)', extra: 'Extra sales per week', preError: 'Before-fit error', ratio: 'Extra sales ÷ before-fit error' },
    compute: (p, rng) => {
      const J = Math.round(p.markets), T0 = Math.round(p.pre), T = T0 + 10;
      const season = Array.from({ length: T }, (_, t) => 100 + 10 * Math.sin(t / 4));
      // Illustrative stand-in: equal weights, shifted to match the before-period average. A real tool fits the weights.
      const markets = Array.from({ length: J }, () => {
        const off = (1 - p.alike) * 6 * rng.normal();
        return season.map((s) => s + off + (1 - p.alike) * 4 * rng.normal() + p.noise * rng.normal());
      });
      const test = season.map((s, t) => (s + p.noise * rng.normal()) * (t >= T0 ? 1 + p.effect / 100 : 1));
      const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
      const blend = season.map((_, t) => mean(markets.map((m) => m[t])));
      const shift = mean(test.slice(0, T0)) - mean(blend.slice(0, T0));
      const twin = blend.map((v) => v + shift);
      const preError = Math.sqrt(mean(test.slice(0, T0).map((v, t) => (v - twin[t]) ** 2)));
      const extra = mean(test.slice(T0).map((v, i) => v - twin[T0 + i]));
      const liftPct = (extra / mean(twin.slice(T0))) * 100;
      return {
        values: { liftPct, extra, preError, ratio: zOf(extra, preError) },
        chart: { type: 'line', marker: T0, series: [
          { label: 'Test markets', points: test.map((v, t) => [t, v] as [number, number]) },
          { label: 'Blend of untouched markets', points: twin.map((v, t) => [t, v] as [number, number]) },
        ] },
      };
    },
  },
};
export default detail;
