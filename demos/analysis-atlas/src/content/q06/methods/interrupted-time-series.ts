import { its } from '../../../lib/stats/causal';
import type { MethodDetail } from '../../types';
import { tex, zOf, zRules } from '../sim';

const detail: MethodDetail = {
  id: 'interrupted-time-series',
  analogy: 'Picture a car rolling along a straight road at a steady speed. At one point the driver presses the pedal. You judge the pedal by how far the car\'s speed and position depart from where the earlier steady roll was taking it.',
  formula: {
    latex: '\\sym{y}{y_t} = \\sym{b0}{\\beta_0} + \\sym{b1}{\\beta_1}\\, t + \\sym{b2}{\\beta_2}\\, \\mathrm{post}_t + \\sym{b3}{\\beta_3}\\, (t - t_0)\\, \\mathrm{post}_t + \\varepsilon_t',
    symbols: {
      y: 'The result in period t',
      b0: 'Where the series started',
      b1: 'How fast the series was rising or falling before the change',
      b2: 'The jump in level right after the change (the "level change")',
      b3: 'How much the slope changed after the change (the "slope change")',
    },
    substituted: (o) => `\\beta_2 = ${tex(o.values.level)}, \\quad \\beta_3 = ${tex(o.values.slope)}`,
  },
  howToUse: {
    inputs: ['One number per period (day, week or month), in time order', 'The exact date the change started', 'At least 8 periods before and 8 after, and more if the series is seasonal'],
    steps: [
      'Plot the series with a line at the change date. Look for season, holidays or other events near that date.',
      'Fit a straight trend to the "before" periods and add a jump and a slope change at the change date.',
      'Read the jump (level change) and the slope change with their p-values, then check the leftover errors for patterns.',
    ],
  },
  keyMetrics: [
    { name: 'Level change', range: 'any number, in the units of your series', meaning: 'How far the series jumped right after the change, compared with where its earlier trend was heading.' },
    { name: 'Slope change', range: 'any number, per period', meaning: 'How much faster or slower the series rose or fell after the change.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often chance alone would give a jump or slope change this big.' },
  ],
  benefits: [
    'Works when everyone got the change at once and no untouched group exists.',
    'Separates a one-off jump from a lasting change in direction.',
    'Needs only one series of numbers and ordinary regression.',
  ],
  interpretingResults: {
    rules: zRules('levelT',
      'a clear jump up right after the change, on top of the earlier trend',
      'a clear drop right after the change, below the earlier trend',
      'no clear jump: the series carried on close to its earlier trend'),
    answerTheQuestion: 'Yes, the change likely moved the series if the jump or slope change is clearly away from 0 and nothing else happened on that date. The method cannot rule out another event at the same time.',
    nextAction: 'Check the leftover errors for seasonality and correlation, then add a seasonal term or use robust errors. If a similar group exists that did not get the change, use Difference-in-Differences instead.',
  },
  watchOutFor: [
    'Anything else that changed on the same date is counted as the effect, because there is no comparison group.',
    'Seasons and neighbouring periods that resemble each other make the p-values too small. Add season terms and check the errors.',
    'A long earlier trend is projected forward. If the trend would have bent anyway, the jump is overstated.',
    'With few periods before the change, the earlier trend is a guess and the result is shaky.',
  ],
  fitsWhen: ["Everyone got the change at once and no untouched group exists.","You have one series of numbers over time with a clear start date.","You want to tell a one-off jump from a lasting change in direction."],
  assumptions: [
    {text: "Nothing else changed on the same date. Without a comparison group, any other event counts as the effect."},
    {text: "The earlier trend would have kept going without the change."},
    {text: "Each period appears once, in time order.", check: "no-duplicates"},
    {text: "The series is a number you can average, such as daily sales.", check: "interval-scale"},
  ],
  alternatives: [
    { id: "bsts", pickWhen: "When related series that the change did not touch can help predict what would have happened." },
    { id: "difference-in-differences", pickWhen: "When a similar group was left untouched and you can compare the two." },
  ],
  cues: {tool: "Spreadsheet: LINEST with time, an after-the-change flag and time since the change as the three inputs."},
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
t = np.arange(24)                      # 24 months
post = (t >= 12).astype(float)         # the change starts at month 12
since = np.where(t >= 12, t - 12, 0.0) # months since the change
y = 20 + 0.5 * t + 6 * post + 0.3 * since + rng.normal(0, 1.5, 24)

X = sm.add_constant(np.column_stack([t, post, since]))
fit = sm.OLS(y, X).fit()
print(f"level jump = {fit.params[2]:.2f} (p = {fit.pvalues[2]:.4g})")
print(f"slope change = {fit.params[3]:.2f} (p = {fit.pvalues[3]:.4g})")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Ma, Kuller, Fisher and Ostroff (Pennsylvania cigarette tax study)', year: 2013,
      question: 'Did two cigarette excise tax increases in Pennsylvania reduce smoking and smoking-related hospital admissions?',
      whatTheyDid: 'The authors used segmented regression on interrupted time series to measure level and trend changes in smoking prevalence, heart attack and asthma hospitalisations, and sudden cardiac death after each of the two tax increases. The data run from 2000 to 2009.',
      outcome: 'The abstract reports no clear benefit after the first tax increase, but after the second, significant declines in smoking among people aged 18 to 39 and in asthma hospitalisation rates.',
      sourceTitle: 'Use of Interrupted Time-Series Method to Evaluate the Impact of Cigarette Excise Tax Increases in Pennsylvania, 2000-2009 (Preventing Chronic Disease, CDC)',
      sourceUrl: 'https://www.cdc.gov/pcd/issues/2013/12_0268.htm',
    },
    {
      kind: 'typical',
      question: 'Did weekly sign-ups jump after a new checkout page went live for everyone?',
      whatTheyDid: 'An analyst plots 20 weeks of sign-ups before the launch and 12 weeks after, fits the earlier trend, and reads the jump and the slope change at launch week. The analyst first checks for holidays near that date.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.api.OLS (segmented regression)' },
  ],
  sandbox: {
    kind: 'its', mode: 'real', headline: 'level',
    prep: ["Sort the rows by date and keep one row per period.","Add a flag that is 0 before the change date and 1 from it.","Fill or flag any missing periods so the gaps do not distort the trend."],
    params: [
      { key: 'trend', label: 'Trend before the change', min: -1, max: 2, step: 0.1, default: 0.5, meaning: "How fast the series was rising or falling before the change.", fromData: "Average period-to-period change in the result column before the change date." },
      { key: 'level', label: 'Level jump', min: -15, max: 15, step: 1, default: 6, meaning: "The one-off jump right after the change.", fromData: "Gap between the last before-value and the first after-value in your date column." },
      { key: 'slopechg', label: 'Slope change', min: -1.5, max: 1.5, step: 0.1, default: 0.3, meaning: "How much the rate of rise or fall shifts after the change.", fromData: "After-slope minus before-slope, from two straight lines on your series." },
      { key: 'noise', label: "Swings around the trend", min: 0, max: 5, step: 0.25, default: 1.5, meaning: "Day-to-day swings around the trend", fromData: "Spread of the result column around its own trend line." },
      { key: 'n', label: 'Number of periods', min: 8, max: 60, step: 1, default: 24, meaning: "How many periods the series covers.", fromData: "Row count of your series, one row per day, week or month." },
    ],
    labels: { level: 'level change', slope: 'Slope change', levelP: 'p-value (jump)', slopeP: 'p-value (slope)', levelT: 'Jump ÷ error' },
    compute: (p, rng) => {
      const n = Math.round(p.n), k = Math.floor(n / 2), y: number[] = [];
      for (let i = 0; i < n; i++) y.push(20 + p.trend * i + (i >= k ? p.level + p.slopechg * (i - k) : 0) + p.noise * rng.normal());
      const r = its(y, k);
      const chart = Number.isFinite(r.level) ? {
        type: 'line' as const, marker: k,
        series: [
          { label: 'Observed', points: y.map((v, i) => [i, v] as [number, number]) },
          { label: 'Earlier trend carried forward', points: [[0, r.intercept], [n - 1, r.intercept + r.trend * (n - 1)]] as [number, number][] },
        ],
      } : undefined;
      return { values: { level: r.level, slope: r.slope, levelP: r.levelP, slopeP: r.slopeP, levelT: zOf(r.level, r.levelSe) }, chart };
    },
  },
};
export default detail;
