import type { MethodDetail } from '../../types';
import { gainRules, mmmRun, noiseSlider, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'marketing-mix-model',
  analogy: 'You cannot see which TV ad made which person buy. But you can look at a hundred weeks of sales next to a hundred weeks of ad spend. When sales rise in weeks that follow big spend, and the other causes stay in the picture, you learn what each channel adds. It is like reading a mixing desk: you see which slider moved the sound.',
  formula: {
    latex: '\\sym{y}{y_t} = \\sym{b}{\\beta_0} + \\sum_{c} \\sym{beta}{\\beta_c}\\, \\text{Hill}\\bigl(\\text{adstock}(\\sym{x}{x_{c,t}})\\bigr) + \\text{trend}_t + \\text{season}_t + \\varepsilon_t',
    symbols: {
      y: 'Sales (or sign-ups) in week t',
      b: 'The base level of sales that would happen with no marketing',
      beta: 'How much one unit of channel c adds to sales after carry-over and diminishing returns',
      x: 'Spend on channel c in week t',
    },
    substituted: (o) => `\\text{one channel explains } ${tex(o.values.baseline, 0)}\\%\\text{; the mix model about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['Weekly (or daily) sales and the spend on each channel, for at least two years', 'Other drivers that move sales: price, promotions, holidays, seasons', 'No personal tracking is needed, only totals'],
    steps: [
      'Build one table, one row per week: sales, spend per channel and the other drivers. Check for gaps and odd weeks.',
      'Model the carry-over (an ad keeps working after the week it ran) and diminishing returns (each extra dollar adds less).',
      'Fit the model and check it on weeks it has not seen. A model that fits only past weeks is not ready.',
      'Read each channel\'s return, then use the model to try budget splits. Confirm big changes with a test, such as pausing a channel in a region.',
    ],
  },
  keyMetrics: [
    { name: 'Return on ad spend by channel', range: '0 or more', meaning: 'Sales added per unit of spend. Compare channels, and read the interval around each number.' },
    { name: 'Error on unseen weeks (MAPE)', range: '0 to 100%', meaning: 'How far off the model is on weeks it did not train on. Under 10% is a good sign.' },
    { name: 'Saturation point', range: 'spend level', meaning: 'The spend after which extra money adds little. It tells you when a channel is full.' },
  ],
  benefits: [
    'It needs no tracking of individual people, so it works when cookies and consent limit other methods.',
    'It covers offline channels such as TV, radio and print next to digital ones.',
    'It helps plan budgets: you can try a split on paper before you spend.',
    'It separates marketing from price, seasons and promotions.',
  ],
  interpretingResults: {
    rules: gainRules('the mix model explains far more of the swings in sales than one channel alone', 'one channel already explains most of the swings, so the extra channels add little'),
    answerTheQuestion: 'The model estimates what each channel adds to sales, after carry-over and diminishing returns. Use the ranges, not single numbers, and trust a result more if it agrees with a test.',
    nextAction: 'Run a geo test or a spend pause on the channel whose estimate would change your budget most, and feed the result back as a check on the model.',
  },
  fitsWhen: [
    'You cannot track individuals because of cookies or consent.',
    'You spend on offline channels such as TV, radio or print.',
    'You want to try budget splits on paper before you spend.',
  ],
  assumptions: [
    { text: 'Use at least two years of weekly history, about 104 weeks.' },
    { text: 'Sales is a true number, such as dollars or units, so averages make sense.', check: 'interval-scale' },
    { text: 'Few weeks are missing from the table of sales and spend.', check: 'few-missing' },
    { text: 'Spend on different channels must move separately at times, or the model cannot tell them apart.' },
  ],
  alternatives: [
    { id: 'shapley-attribution', pickWhen: 'When you have person-level journeys, not only weekly totals.' },
    { id: 'markov-chain', pickWhen: 'When you have ordered journeys and want credit by removing each channel.' },
  ],
  cues: { tool: 'Start with one row per week in a spreadsheet and try =LINEST(sales, spend columns) for a first rough read.' },
  watchOutFor: [
    'Spend moves with the season, so channels can look good just because they run when sales are high. Include seasons and promotions.',
    'Channels that always move together cannot be told apart. Vary spend on purpose to give the model something to learn from.',
    'You need long history: two years of weekly data is a common minimum.',
    'Results are wide ranges, not exact numbers. Check them with tests before you move big budgets.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import RidgeCV

rng = np.random.default_rng(42)
weeks = 104
tv = rng.gamma(2.0, 50.0, weeks)                  # weekly spend on two channels
search = rng.gamma(2.0, 30.0, weeks)

def adstock(x, carry):
    out = np.zeros_like(x)
    for t in range(len(x)):
        out[t] = x[t] + (carry * out[t - 1] if t else 0.0)   # part of last week's effect carries over
    return out

def saturate(x, half):
    return x / (x + half)                          # diminishing returns

X = np.column_stack([saturate(adstock(tv, 0.5), 150.0), saturate(adstock(search, 0.2), 80.0)])
season = np.sin(2 * np.pi * np.arange(weeks) / 52)
sales = 100 + 60 * X[:, 0] + 40 * X[:, 1] + 10 * season + rng.normal(0, 3, weeks)

model = RidgeCV(alphas=[0.01, 0.1, 1.0]).fit(np.column_stack([X, season]), sales)
print("effect per channel (TV, search):", model.coef_[:2].round(1))
print("R-squared:", round(model.score(np.column_stack([X, season]), sales), 3))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'BARK',
      question: 'How should a subscription dog-products company split its marketing budget across channels?',
      whatTheyDid: 'BARK tested Robyn, the open-source marketing mix modelling code from Meta, to compare the effect of spend across Meta, Google, email, linear TV and Amazon. The comparison included non-spend drivers such as press releases and website content.',
      outcome: 'The page says the test showed that an optimised budget allocation could generate a 30% increase in overall subscription sales. This is Meta\'s write-up of BARK\'s test, not an audited result.',
      sourceTitle: 'How BARK Optimized Budget Allocation With Marketing Mix Modeling From Meta Open Source',
      sourceUrl: 'https://www.facebook.com/business/measurement/case-studies/bark',
      year: 2022,
    },
  ],
  repos: [
    { fullName: 'google/meridian', role: 'implements', module: 'meridian (Bayesian MMM framework)' },
    { fullName: 'facebookexperimental/Robyn', role: 'implements', module: 'Robyn R package' },
    { fullName: 'pymc-labs/pymc-marketing', role: 'implements', module: 'pymc_marketing.mmm.MMM' },
  ],
  sandbox: {
    prep: ['Fill or flag weeks with missing spend or sales.', 'Add columns for price, promotions and holidays.', 'Put every channel on the same weekly dates.'],
    sliderHelp: {
      weeks: { meaning: 'How many weeks of sales and spend history you have.', fromData: 'Count the weekly rows that hold both a sales figure and spend figures.' },
      offline: { meaning: 'How much of the swing in sales comes from causes you do not track.', fromData: 'Fit sales to your spend columns and read the share left unexplained.' },
      carry: { meaning: 'How much of an ad\'s effect lasts into the following week.', fromData: 'Compare the sales column in the weeks after a spend burst with the weeks before.' },
    },
    kind: 'marketing-mix-model', mode: 'illustrative', headline: 'gain',
    params: [
      slider('weeks', 'Weeks of history', 26, 156, 26, 104),
      slider('offline', 'Share of sales swings from untracked causes', 0, 0.6, 0.1, 0.3),
      slider('carry', 'How much an ad\'s effect carries into the next week', 0, 0.8, 0.1, 0.4),
      noiseSlider(0.5),
    ],
    labels: { gain: 'Extra sales swings explained vs one channel alone (points)', baseline: 'One tracked channel explains (%)', methodScore: 'Marketing mix model explains (%)' },
    // Illustrative: what one channel explains is exact on the simulated weeks. How much more the full model explains is a made-up weight that grows with history.
    compute: mmmRun,
  },
};
export default detail;
