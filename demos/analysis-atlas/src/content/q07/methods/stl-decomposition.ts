import type { MethodDetail } from '../../types';
import { common, history, illustrate, liftRules, seasonShare } from '../sim';

const detail: MethodDetail = {
  id: 'stl-decomposition',
  analogy: 'Think of a song mixed from three tracks: a slow bass line (the trend), a drum pattern that repeats every bar (the season) and some hiss (what is left). STL is a mixing desk that pulls the three tracks apart so you can listen to each one on its own.',
  formula: {
    latex: '\\sym{y}{y_t} = \\sym{T}{T_t} + \\sym{S}{S_t} + \\sym{R}{R_t}',
    symbols: {
      y: 'The value you observed at time t',
      T: 'The trend: the slow, smooth movement underneath',
      S: 'The season: the pattern that repeats every cycle (every week, every year)',
      R: 'The remainder: whatever is left after trend and season are taken out',
    },
  },
  howToUse: {
    inputs: ['One number per period, in time order', 'The cycle length, such as 7 for daily data with a weekly pattern or 12 for monthly data', 'At least two full cycles of history'],
    steps: [
      'Set the cycle length and run the decomposition. Use the robust option if the data has odd spikes.',
      'Plot the three parts. The trend shows direction, the season shows the typical shape of a cycle.',
      'Look at the remainder. Large leftovers mark unusual periods worth checking, such as an outage or a promotion.',
    ],
  },
  keyMetrics: [
    { name: 'Strength of trend', range: '0 to 1', meaning: 'How much of the movement the trend explains. Near 1 means a strong, clear trend.' },
    { name: 'Strength of season', range: '0 to 1', meaning: 'How much of the movement repeats every cycle. Near 0 means no real season.' },
    { name: 'Remainder size', range: '0 or more, in the units of your series', meaning: 'How big the leftovers are. Spikes here are the unusual periods.' },
  ],
  benefits: [
    'Lets the season change shape slowly over the years, unlike a fixed seasonal average.',
    'Handles any cycle length and is not thrown off by outliers when run in robust mode.',
    'Shows trend, season and surprises as separate lines anyone can read.',
  ],
  interpretingResults: {
    rules: liftRules(
      'splitting out the trend and season makes the forecast miss clearly smaller than repeating the last value',
      'the split makes the forecast worse than repeating the last value, so the season is not stable here',
      'the split changes little, since there is not much trend or season to separate',
      'lift'),
    answerTheQuestion: 'Yes, you can tell what is normal for this time of year and what is unusual. Periods with a large remainder are the ones that broke the pattern.',
    nextAction: 'Use the remainder to flag unusual periods, or forecast the trend and the season separately and add them back together.',
  },
  fitsWhen: [
    'The season changes shape slowly over the years.',
    'Outliers are present and you need a robust fit.',
    'You want trend, season and leftovers as three lines anyone can read.',
  ],
  assumptions: [
    { text: 'You have at least two full cycles of history, such as 24 months for a yearly pattern.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'A repeating one-off event, such as a yearly sale, gets baked into the season.' },
  ],
  alternatives: [
    { id: 'moving-average', pickWhen: 'When you only need a quick smooth line and have no season to separate.' },
    { id: 'holt-winters', pickWhen: 'When you need a forecast, not only a split of the past.' },
  ],
  watchOutFor: [
    'It needs at least two full cycles, and more is better, to tell a season from a coincidence.',
    'A seasonal pattern that is really a one-off event (a sale, a storm) gets baked into the season if it repeats by chance.',
    'It handles one cycle length at a time. For daily and weekly cycles together, use a method that supports several.',
    'The trend and season smoothness settings change what ends up in the remainder. Compare a few settings.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.seasonal import STL

rng = np.random.default_rng(42)
t = np.arange(72)
y = 100 + 0.8 * t + 10 * np.sin(2 * np.pi * t / 12) + rng.normal(0, 2, 72)

res = STL(y, period=12, robust=True).fit()
season = res.seasonal[:12]
print("season shape (first year):", np.round(season, 1))
print(f"trend moves from {res.trend[0]:.1f} to {res.trend[-1]:.1f}")
print(f"typical leftover = {np.abs(res.resid).mean():.2f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Twitter', year: 2015,
      question: 'How do you spot a real spike or dip in a metric that has daily and weekly swings of its own?',
      whatTheyDid: 'Twitter released AnomalyDetection, an open-source R package. It uses time series decomposition (trend and season) with robust statistics, so spikes and dips stand out even when the series has seasons and an underlying trend. The README suggests it for system metrics after a software release and for user engagement after an A/B test.',
      sourceTitle: 'AnomalyDetection R package README (Twitter, copyright 2015)',
      sourceUrl: 'https://github.com/twitter/AnomalyDetection',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.seasonal.STL' },
    { fullName: 'Nixtla/statsforecast', role: 'implements', module: 'statsforecast.models.MSTL' },
  ],
  sandbox: {
    prep: ['Sort the rows by date and keep one row per period.', 'Fill gaps so no period is missing.', 'Set the cycle length, such as 7 for daily rows or 12 for monthly.'],
    kind: 'stl', mode: 'illustrative', headline: 'lift',
    params: common(),
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, trend and season split out' },
    // Illustrative: the plain forecast's miss is exact. The share of it that STL removes is a made-up weight that grows with the season's share of the wiggle and with more history.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.9 * seasonShare(q) * history(q.n, 30)),
  },
};
export default detail;
