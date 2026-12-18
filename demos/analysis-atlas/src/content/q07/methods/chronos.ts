import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonShare, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'chronos',
  analogy: 'A language model learns which word tends to come next by reading a huge library. Chronos does the same with numbers. It turns past values into a string of "words", then asks a model that read thousands of other series what usually comes next, and repeats to get a range of likely futures.',
  formula: {
    latex: '\\sym{k}{k_t} = \\operatorname{bin}\\!\\left(\\frac{\\sym{y}{y_t}}{\\sym{s}{s}}\\right),\\qquad \\hat{k}_{t+1} \\sim p_\\theta\\!\\left(k_{t+1} \\mid k_{1:t}\\right)',
    symbols: {
      k: 'The "word" for time t: the bin that the scaled value falls in',
      y: 'The real value at time t',
      s: 'A scale (the mean size of the values) so that all series use the same range',
    },
  },
  howToUse: {
    inputs: ['A series in time order, with a few dozen points or more', 'The number of periods you want to forecast', 'A computer that can run a pre-trained model (a GPU is faster)'],
    steps: [
      'Load the pre-trained Chronos model. You do not train it.',
      'Give it the past values of each series and ask for the next periods with a set of quantiles (such as 10%, 50% and 90%).',
      'Compare its forecasts with a simple baseline on held-back periods.',
      'Use the middle forecast as your best guess and the outer quantiles as the range.',
    ],
  },
  keyMetrics: [
    { name: 'Median forecast', range: 'same unit as the series', meaning: 'The middle of the likely futures. Use it as the best single guess.' },
    { name: 'Forecast range (10% to 90%)', range: 'two values', meaning: 'Eight in ten futures fall in this band. Wider means less certainty.' },
    { name: 'Miss on held-back data', range: '0 or more', meaning: 'How far the forecasts were from what happened. Compare with a baseline.' },
  ],
  benefits: [
    'No training on your data, so you get a forecast on the first day.',
    'Gives a range of futures, not only one number.',
    'Works for series with little history, because it learned patterns from many other series.',
  ],
  interpretingResults: {
    rules: liftRules(
      'the model cuts the forecast miss clearly below repeating the last value: it recognises the pattern',
      'the model misses by more than repeating the last value: this series looks unlike what it has seen',
      'the model is about as good as repeating the last value: the series is mostly noise',
      'lift'),
    answerTheQuestion: 'Yes, you can get a forecast with a range without training a model, and you can check it against a simple baseline.',
    nextAction: 'Back-test it on your own held-back periods. If it beats your current method, use it for the series with little history first.',
  },
  fitsWhen: [
    'You need a forecast on the first day, with no training on your data.',
    'You want a range of futures, not only one number.',
    'Your series has little history, so a model that learned from other series helps.',
  ],
  assumptions: [
    { text: 'Have at least 36 points; a few dozen is enough.' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'Your series looks like ones the model has seen; a rare event or a new promotion is not in its training.' },
    { text: 'You can run a pre-trained model, ideally on a GPU.' },
  ],
  alternatives: [
    { id: 'timesfm', pickWhen: 'When you want a second pretrained model to compare as a baseline.' },
    { id: 'holt-winters', pickWhen: 'When the series is long and clean, since a tuned simple model can win.' },
  ],
  watchOutFor: [
    'It has not seen your business. A rare event or a new promotion is not in its training.',
    'Running a large model costs time and money, and a GPU helps.',
    'Training data is a black box; check for leaks if you back-test on public series.',
    'A tuned simple model can still win on a long, clean series.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from chronos import Chronos3Pipeline

rng = np.random.default_rng(42)
months = pd.date_range("2020-01-01", periods=48, freq="MS")
sales = 100 + 0.8 * np.arange(48) + 12 * np.sin(2 * np.pi * np.arange(48) / 12) + rng.normal(0, 3, 48)
context_df = pd.DataFrame({"id": "shop-1", "timestamp": months, "target": sales})

# the model is pre-trained; use device_map="cpu" if you have no GPU
pipeline = Chronos3Pipeline.from_pretrained("amazon/chronos-3-base", device_map="cuda")
pred_df = pipeline.predict_df(
    context_df,
    prediction_length=6,
    quantile_levels=[0.1, 0.5, 0.9],
    id_column="id",
    timestamp_column="timestamp",
    target="target",
)
print(pred_df)
`,
    packages: ['numpy', 'pandas', 'chronos-forecasting'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Amazon', year: 2024,
      question: 'Can a language-model style forecaster trained on many time series predict new series it has never seen?',
      whatTheyDid: 'Amazon researchers scaled and quantised time series values into tokens and trained transformer language models on them. They compared the Chronos models with classical and deep learning methods on a benchmark of 42 datasets.',
      outcome: 'The abstract reports comparable and occasionally superior zero-shot performance on new datasets relative to methods trained specifically on them.',
      sourceTitle: 'Chronos: Learning the Language of Time Series (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2403.07815',
    },
    {
      kind: 'typical',
      question: 'How many units of each new product will sell next month, when it has only 8 weeks of history?',
      whatTheyDid: 'A planner gives the 8 weeks to a pre-trained model and asks for the next 4 weeks with a 10% to 90% range. They order stock at the middle forecast and keep a buffer up to the 90% line.',
    },
  ],
  repos: [
    { fullName: 'amazon-science/chronos-forecasting', role: 'implements', module: 'chronos.Chronos3Pipeline' },
  ],
  keyPaper: { title: 'Chronos: Learning the Language of Time Series', authors: 'Abdul Fatir Ansari et al.', year: 2024, url: 'https://arxiv.org/abs/2403.07815' },
  sandbox: {
    prep: ['Sort the rows by date and keep one row per period.', 'Fill gaps so no period is missing.', 'Hold back the last cycle to check the forecast.'],
    kind: 'chronos', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(12, 120, 48), trendSlider(), seasonSlider(), noiseSlider(),
      { key: 'familiar', label: 'How much the pattern looks like ones the model has seen', min: 0, max: 1, step: 0.05, default: 0.6,
        meaning: 'How much your pattern looks like ones the model has seen.', fromData: 'Check whether your column is a common type, such as retail sales with a clear season.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, Chronos' },
    // Illustrative: the plain miss is exact. The cut is a made-up weight that grows with familiarity and the share of the swing that is season.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.85 * q.familiar * (0.35 + 0.65 * seasonShare(q)) * history(q.n, 18)),
  },
};
export default detail;
