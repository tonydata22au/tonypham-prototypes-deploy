import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonShare, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'timesfm',
  analogy: 'A chess player who has studied millions of games can look at a position they have never seen and still suggest a good move. TimesFM has read a huge number of time series. Given the past of your series, it suggests what comes next, with no training on your data.',
  formula: {
    latex: '\\sym{f}{\\hat{y}_{t+1:t+h}} = F_\\theta\\big(\\sym{p}{\\operatorname{patches}(y_{1:t})}\\big)',
    symbols: {
      f: 'The forecast for the next h periods, produced in one pass',
      p: 'The past values cut into short blocks (patches), which the model reads like words in a sentence',
    },
  },
  howToUse: {
    inputs: ['One or more series in time order (they may have different lengths)', 'The number of periods to forecast', 'A computer that can run a pre-trained model'],
    steps: [
      'Load the pre-trained TimesFM model. You do not train it.',
      'Pass a list of series and the number of periods to forecast.',
      'Read the point forecast and the quantiles it returns.',
      'Compare with a simple baseline on held-back periods before relying on it.',
    ],
  },
  keyMetrics: [
    { name: 'Point forecast', range: 'same unit as the series', meaning: 'The single best guess for each future period.' },
    { name: 'Quantiles', range: 'a set of bands (10% to 90%)', meaning: 'The range of likely values. Wider means less certain.' },
    { name: 'Miss on held-back data', range: '0 or more', meaning: 'How far the forecast was from what happened. Compare with a baseline.' },
  ],
  benefits: [
    'A solid first forecast for thousands of series in minutes, with no model building.',
    'Takes series of any length, including short ones.',
    'A strong baseline that tells you whether a custom model is worth the work.',
  ],
  interpretingResults: {
    rules: liftRules(
      'the model cuts the forecast miss clearly below repeating the last value: its pre-trained patterns fit your series',
      'the model misses by more than repeating the last value: your series looks unlike its training data',
      'the model is about as good as repeating the last value: the series is mostly noise',
      'lift'),
    answerTheQuestion: 'Yes, you can get a usable forecast for many series with no training, and check it against a simple baseline.',
    nextAction: 'Run it on a back-test of your own data. Use it as the baseline to beat before you build a custom model.',
  },
  fitsWhen: [
    'You need a solid first forecast for thousands of series, with no model building.',
    'Your series have different lengths, including short ones.',
    'You need a strong baseline to judge whether a custom model is worth the work.',
  ],
  assumptions: [
    { text: 'Have at least 12 points per series; more helps.' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'Your series looks like ones the model has seen; a rare event is not in its training.' },
    { text: 'You can run a pre-trained model and have memory for it, ideally a GPU.' },
  ],
  alternatives: [
    { id: 'chronos', pickWhen: 'When you want another pretrained model, or a range of futures from sampling.' },
    { id: 'holt-winters', pickWhen: 'When the series is long and clean, since a tuned simple model can win.' },
  ],
  watchOutFor: [
    'It has not seen your business. A rare event is not in its training.',
    'Some model versions come with licence limits on commercial use; read the licence.',
    'Large models need memory and, ideally, a GPU.',
    'A tuned model on a long, clean series can still win.',
  ],
  python: {
    snippet: `import numpy as np
from timesfm3 import TimesFM3Evaluator, ModelConfig

config = ModelConfig(
    checkpoint_path="google/timesfm-3.0-pytorch",
    per_core_batch_size=32,
    device="cuda",
)
forecaster = TimesFM3Evaluator(config)

# two series of different lengths (100 and 72 steps)
ts1 = np.linspace(0, 1, 100).astype(np.float32)
ts2 = np.sin(np.linspace(0, 24, 72)).astype(np.float32)

outputs = list(forecaster.predict_batch([ts1, ts2], horizon=12, return_quantiles=True, use_symmetric_averaging=False))
print("series 1 forecast:", outputs[0].forecast.shape)     # (12,)
print("series 1 quantiles:", outputs[0].quantiles.shape)   # (12, 9)
`,
    packages: ['numpy', 'timesfm'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Google Research', year: 2024,
      question: 'Can one pre-trained model forecast many kinds of time series it has never seen, without training on each one?',
      whatTheyDid: 'Google trained TimesFM, a 200-million-parameter decoder-only model, on a corpus of 100 billion real-world time points. They tested it zero-shot on public forecasting benchmarks.',
      outcome: 'The post reports that zero-shot TimesFM performed better than most statistical methods such as ARIMA and ETS. The post adds that it could match or beat deep learning models such as DeepAR and PatchTST that were trained on the target series.',
      sourceTitle: 'A decoder-only foundation model for time-series forecasting (Google Research Blog)',
      sourceUrl: 'https://research.google/blog/a-decoder-only-foundation-model-for-time-series-forecasting/',
    },
    {
      kind: 'typical',
      question: 'What will the daily visits to each of our 5,000 pages be next month?',
      whatTheyDid: 'An analyst gives a pre-trained model the past year of daily visits for every page and asks for 30 days ahead. They check the forecasts on the last 30 held-back days, then use them to plan server load.',
    },
  ],
  repos: [
    { fullName: 'google-research/timesfm', role: 'implements', module: 'timesfm3.TimesFM3Forecaster' },
  ],
  keyPaper: { title: 'A decoder-only foundation model for time-series forecasting', authors: 'Abhimanyu Das et al.', year: 2023, url: 'https://arxiv.org/abs/2310.10688' },
  sandbox: {
    prep: ['Sort the rows by date and keep one row per period.', 'Fill gaps so no period is missing.', 'Read the model licence before commercial use.'],
    kind: 'timesfm', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(12, 120, 48), trendSlider(), seasonSlider(), noiseSlider(),
      { key: 'regular', label: 'How regular the pattern is', min: 0, max: 1, step: 0.05, default: 0.6,
        meaning: 'How steady and repeatable the pattern is from cycle to cycle.', fromData: 'Compare the same month in two years of your value column; closer means more regular.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, TimesFM' },
    // Illustrative: the plain miss is exact. The cut is a made-up weight that grows with the regularity of the pattern and the share of the swing that is season.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.8 * q.regular * (0.35 + 0.65 * seasonShare(q)) * history(q.n, 18)),
  },
};
export default detail;
