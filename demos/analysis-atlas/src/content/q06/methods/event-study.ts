import type { MethodDetail } from '../../types';
import { zOf, zRules } from '../sim';

const detail: MethodDetail = {
  id: 'event-study',
  analogy: 'Line up many film releases by their opening day and average their ticket sales for each day before and after. The shape of that average, flat before and a step after, tells you what opening day did.',
  formula: {
    latex: '\\sym{y}{y_{it}} = \\sym{a}{\\alpha_i} + \\sym{l}{\\lambda_t} + \\sum_{k \\ne -1} \\sym{b}{\\beta_k}\\, \\mathbf{1}[t - E_i = k] + \\varepsilon_{it}',
    symbols: {
      y: 'The result for case i at time t',
      a: 'A fixed level for each case',
      l: 'A fixed level for each calendar period',
      b: 'The average difference k periods from the event, compared with the period just before it',
    },
  },
  howToUse: {
    inputs: ['Several cases (stores, stocks, users) each with an event date', 'The result for each case for several periods before and after its event', 'A window, such as 6 periods either side'],
    steps: [
      'Re-date every case so the event is at time 0, then average the result at each time before and after.',
      'Compare each time with the period just before the event, which is set to 0.',
      'Look for flat coefficients before the event and a clear move after it. Movement before is a warning sign.',
    ],
  },
  keyMetrics: [
    { name: 'Post-event effect', range: 'any number, in the units of your result', meaning: 'The average difference after the event, compared with just before it.' },
    { name: 'Pre-event coefficients', range: 'should sit near 0', meaning: 'If they drift, something was already moving before the event.' },
    { name: 'Confidence band', range: 'a range around each coefficient', meaning: 'How sure you can be of each period\'s coefficient.' },
  ],
  benefits: [
    'Shows the whole path of the effect over time, not one average number.',
    'The pre-event periods act as a built-in check on whether the comparison is fair.',
    'Fits any event with a clear date, from product launches to news.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the numbers were already drifting before the event', metric: 'pretrendZ', op: 'gte', value: 2.5, means: 'the numbers were already moving before the event, so the change after it cannot be trusted as its effect' },
      ...zRules('z', 'a clear step up after the event', 'a clear step down after the event', 'no clear change after the event'),
    ],
    answerTheQuestion: 'Yes, the event likely moved the numbers if the periods before it are flat and the periods after it clearly move. If the before periods drift, the result is not clean.',
    nextAction: 'Plot every coefficient with its band. If the before periods are flat, report the after-event path. If cases get the event at different dates, use a method built for staggered timing.',
  },
  watchOutFor: [
    'Anything else that happens around the event date is counted as the event\'s effect.',
    'If cases get the event at different dates, the plain version can mix effects badly. Use Staggered-rollout DiD.',
    'People who know the event is coming can change behaviour early, which shows up as movement before it.',
    'Short windows can miss slow effects, and long windows can pick up unrelated shifts.',
  ],
  fitsWhen: ["You want the whole path of the effect over time, not one average.","The event has a clear date and many cases went through it.","You want the before periods to check that the comparison is fair."],
  assumptions: [
    {text: "Nothing else happens around the event date that could move the result."},
    {text: "People did not change behaviour before the event because they saw it coming."},
    {text: "The result is a number you can average across cases.", check: "interval-scale"},
  ],
  alternatives: [
    { id: "difference-in-differences", pickWhen: "When you want one before-and-after number against an untouched group, not a full path." },
    { id: "staggered-did", pickWhen: "When cases got the event on different dates and the effect grows over time." },
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n, T = 40, 12                                  # 40 cases, 12 periods
unit = np.repeat(np.arange(n), T)
time = np.tile(np.arange(T), n)
event = rng.integers(4, 9, n)[unit]            # each case has its own event date
rel = time - event                             # time relative to the event
y = rng.normal(0, 1, n)[unit] + 0.2 * time + 3 * (rel >= 0) + rng.normal(0, 1, n * T)

ks = [k for k in range(-3, 4) if k != -1]      # leave k = -1 as the reference
X = np.column_stack(
    [np.ones(n * T)]
    + [(rel == k).astype(float) for k in ks]
    + [(unit == u).astype(float) for u in range(1, n)]
    + [(time == s).astype(float) for s in range(1, T)]
)
coef = np.linalg.lstsq(X, y, rcond=None)[0]
for k, b in zip(ks, coef[1:1 + len(ks)]):
    print(f"k = {k:+d}: {b:+.2f}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Ben-David, Bhattacharya and Jacobsen (NBER working paper)', year: 2020,
      question: 'Does the stock price reaction when a company announces an acquisition reflect the value the deal later creates?',
      whatTheyDid: 'The authors measured cumulative abnormal returns around acquisition announcements, the standard event study measure. They compared those returns with commonly used and new measures of how the acquisitions turned out afterwards.',
      outcome: 'The abstract reports that announcement returns do not correlate with the ex-post outcome measures.',
      sourceTitle: 'The (Missing) Relation Between Acquisition Announcement Returns and Value Creation (NBER)',
      sourceUrl: 'https://www.nber.org/papers/w27976',
    },
    {
      kind: 'typical',
      question: 'How did weekly orders move in the weeks around a free-delivery launch in 40 cities?',
      whatTheyDid: 'An analyst lines up each city on its own launch week, averages orders for the 6 weeks before and after, and plots each week against the week just before launch.',
    },
  ],
  repos: [
    { fullName: 'py-econometrics/pyfixest', role: 'implements', module: 'pyfixest.estimation.event_study' },
  ],
  sandbox: {
    kind: 'event-study', mode: 'illustrative', headline: 'post',
    prep: ["Give every case its own event date.","Convert dates to periods before or after the event (minus 3, minus 2, 0, plus 1).","Keep only cases that have the full window of periods on both sides."],
    params: [
      { key: 'effect', label: 'Effect after the event', min: -10, max: 10, step: 0.5, default: 4, meaning: "The real lift or drop after the event.", fromData: 'Use the result column: subtract the average before the event date from the average after.' },
      { key: 'drift', label: 'Drift before the event', min: 0, max: 3, step: 0.25, default: 0, meaning: "A drift already under way before the event.", fromData: "Slope of the average result across the before periods in your period column." },
      { key: 'noise', label: "Swings from period to period", min: 0, max: 5, step: 0.25, default: 1.5, meaning: "Swings in each case from one period to the next", fromData: "Spread of the result column within one case across periods." },
      { key: 'cases', label: 'Number of cases', min: 3, max: 100, step: 1, default: 30, meaning: "How many stores, stocks or users went through the event.", fromData: "Count of distinct case ids in your table." },
      { key: 'window', label: 'Periods shown either side', min: 3, max: 8, step: 1, default: 6, meaning: "How many periods before and after the event you look at.", fromData: "The number of periods per case on each side of its event date." },
    ],
    labels: { post: 'post-event effect', pretrendZ: 'Drift before (z)', z: 'Effect ÷ error' },
    compute: (p, rng) => {
      const w = Math.round(p.window), cases = Math.round(p.cases), se = p.noise / Math.sqrt(cases);
      const ks: number[] = [], bars: { label: string; value: number }[] = [];
      for (let k = -w; k <= w; k++) {
        const truth = k >= 0 ? p.effect : p.drift * (k + 1); // drift builds up towards the event; k = -1 is the reference
        const c = k === -1 ? 0 : truth + se * rng.normal();
        ks.push(c); bars.push({ label: `${k}`, value: c });
      }
      const pre = ks.slice(0, w - 1), postV = ks.slice(w);
      const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
      const post = mean(postV);
      return { values: { post, pretrendZ: zOf(mean(pre.map(Math.abs)), se), z: zOf(post, se / Math.sqrt(postV.length)) }, chart: { type: 'bars', bars } };
    },
  },
};
export default detail;
