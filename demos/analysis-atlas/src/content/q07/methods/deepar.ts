import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonShare, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'deepar',
  analogy: 'A new shop assistant learns faster by working next to ten experienced ones than by working alone. DeepAR trains one model on many related series at once, such as every product. A new or slow product borrows what the model learned from similar ones.',
  formula: {
    latex: '\\sym{y}{y_{i,t}} \\sim \\operatorname{Dist}\\big(\\sym{q}{\\theta_{i,t}}\\big),\\qquad \\theta_{i,t} = f\\big(\\sym{h}{h_{i,t}}\\big),\\quad h_{i,t} = \\operatorname{RNN}\\big(h_{i,t-1},\\, y_{i,t-1},\\, x_{i,t}\\big)',
    symbols: {
      y: 'The value of series i (one product) at time t',
      q: 'The settings of the forecast range for that step (for sales counts, a count distribution)',
      h: 'The memory of a neural network that reads the series one step at a time, with the same weights for every series',
    },
  },
  howToUse: {
    inputs: ['Many related series in time order, such as all products or all stores', 'Extra columns known ahead of time, such as holidays or price (optional)', 'The number of periods to forecast'],
    steps: [
      'Put all series in one table with an id, a time and a value.',
      'Train one DeepAR model on all of them. Hold back the last periods of each series.',
      'Forecast the held-back periods and read the median and the range for each series.',
      'Compare with a simple per-series baseline, and keep DeepAR only if it wins.',
    ],
  },
  keyMetrics: [
    { name: 'Weighted quantile loss', range: '0 or more', meaning: 'How well the whole forecast range fits what happened. Lower is better.' },
    { name: 'Median forecast miss', range: 'same unit as the series', meaning: 'The typical gap between the middle forecast and the actual value.' },
    { name: 'Range coverage', range: '0 to 100%', meaning: 'How often actual values fall inside the stated range. An 80% range should cover about 80%.' },
  ],
  benefits: [
    'Forecasts a new item that has little history by borrowing from similar items.',
    'Gives a full range of futures for every series, so you can plan for risk.',
    'One model replaces thousands of per-series models.',
  ],
  interpretingResults: {
    rules: liftRules(
      'the shared model cuts the forecast miss clearly below repeating the last value: it learned from similar series',
      'the shared model misses by more than repeating the last value: the series are too different or too few',
      'the shared model is about as good as repeating the last value: it found little to share',
      'lift'),
    answerTheQuestion: 'Yes, you can forecast thousands of related series with ranges, including new ones, from a single model.',
    nextAction: 'Back-test on held-back weeks against a per-series baseline. Roll it out to the new and slow-selling items first.',
  },
  fitsWhen: [
    'You have a new item with little history and need to borrow from similar items.',
    'You need a full range of futures for every series, to plan for risk.',
    'One model should replace thousands of per-series models.',
  ],
  assumptions: [
    { text: 'Give each series at least 36 periods of history.', check: 'min-rows-per-group' },
    { text: 'Use many related series, at least 50; with only 5 or 10 a simpler model may do as well.' },
    { text: 'The series follow similar rules; a launch and a normal item can mislead it.' },
  ],
  alternatives: [
    { id: 'holt-winters', pickWhen: 'When you have only a handful of series and a simple model for each is enough.' },
    { id: 'chronos', pickWhen: 'When you have no time to train and want a pretrained model.' },
  ],
  watchOutFor: [
    'It needs many related series. With 5 or 10 series a simpler model may do as well.',
    'Training takes time and a good setup; it is not a one-click method.',
    'Series that follow different rules (for example, a launch versus a normal item) can mislead it.',
    'Check that the stated range really covers the stated share of results.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from gluonts.dataset.pandas import PandasDataset
from gluonts.dataset.split import split
from gluonts.torch import DeepAREstimator

rng = np.random.default_rng(42)
months = pd.date_range("2018-01-01", periods=60, freq="MS")
t = np.arange(60)
sales = 100 + 0.8 * t + 12 * np.sin(2 * np.pi * t / 12) + rng.normal(0, 3, 60)
df = pd.DataFrame({"sales": sales}, index=months)

dataset = PandasDataset(df, target="sales")
training_data, test_gen = split(dataset, offset=-12)
test_data = test_gen.generate_instances(prediction_length=6, windows=2)

model = DeepAREstimator(prediction_length=6, freq="M", trainer_kwargs={"max_epochs": 5}).train(training_data)
forecasts = list(model.predict(test_data.input))
print("median forecast, first window:", forecasts[0].quantile(0.5).round(1))
`,
    packages: ['numpy', 'pandas', 'gluonts'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Amazon', year: 2018,
      question: 'How can Amazon forecast demand for products that have little or no sales history?',
      whatTheyDid: 'Amazon says it uses forecasting to drive business decisions, such as product and labour demand in its fulfilment centres around Prime Day, Black Friday and Cyber Monday, and the scaling of AWS capacity. In January 2018 it released DeepAR, which it describes as driving mission-critical decisions inside Amazon, as a built-in algorithm of Amazon SageMaker.',
      outcome: 'The announcement says DeepAR can forecast more accurately than ARIMA or exponential smoothing, and that it handles new products with little history because one model shares information across items.',
      sourceTitle: 'Now available in Amazon SageMaker: DeepAR algorithm for more accurate time series forecasting (AWS Machine Learning Blog)',
      sourceUrl: 'https://aws.amazon.com/blogs/machine-learning/now-available-in-amazon-sagemaker-deepar-algorithm-for-more-accurate-time-series-forecasting/',
    },
  ],
  repos: [
    { fullName: 'awslabs/gluonts', role: 'implements', module: 'gluonts.torch.DeepAREstimator' },
  ],
  keyPaper: { title: 'DeepAR: Probabilistic Forecasting with Autoregressive Recurrent Networks', authors: 'David Salinas et al.', year: 2017, url: 'https://arxiv.org/abs/1704.04110' },
  sandbox: {
    prep: ['Put all series in one long table with an ID column.', 'Keep one row per series and period, and drop duplicates.', 'List extra columns known ahead of time, such as holidays or price.'],
    kind: 'deepar', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(36, 120, 60), trendSlider(), seasonSlider(), noiseSlider(),
      { key: 'similar', label: 'How many similar series it learns from', min: 1, max: 200, step: 1, default: 50,
        meaning: 'How many related series the network trains on.', fromData: 'Count the distinct product or store IDs that share a similar pattern.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, DeepAR' },
    // Illustrative: the plain miss is exact. The cut is a made-up weight that grows with the number of similar series and the share of the swing that is season.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.8 * history(q.similar, 40) * (0.35 + 0.65 * seasonShare(q)) * history(q.n, 30)),
  },
};
export default detail;
