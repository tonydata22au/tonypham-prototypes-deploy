import type { MethodDetail } from '../../types';
import { kalmanRun, liftRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'kalman-filter',
  analogy: 'Imagine finding a friend in a crowd with a shaky GPS dot. You do not jump to each new dot. You keep a best guess of where they are and move it part of the way toward each new reading. If the dot has been unreliable, you move it only a little. If it has been accurate, you move it a lot.',
  formula: {
    latex: '\\sym{x}{\\hat{x}_t} = \\hat{x}_{t-1} + \\sym{k}{K_t}\\,(\\sym{y}{y_t} - \\hat{x}_{t-1}),\\quad K_t = \\frac{P_{t-1} + \\sym{q}{q}}{P_{t-1} + q + \\sym{r}{r}}',
    symbols: {
      x: 'The filter\'s best guess of the true level at time t',
      k: 'The gain: how far to move toward the new reading, between 0 and 1',
      y: 'The noisy reading at time t',
      q: 'How much the true level is expected to drift each step',
      r: 'How noisy each reading is (its variance)',
    },
    substituted: (o) => `\\text{miss: } ${tex(o.values.rawMiss, 2)} \\to ${tex(o.values.kfMiss, 2)}`,
  },
  howToUse: {
    inputs: ['A series of noisy readings, in time order', 'An estimate of how noisy each reading is', 'An estimate of how fast the true level can drift'],
    steps: [
      'Choose the two noise sizes: reading noise (from the sensor spec or the scatter around a calm stretch) and drift noise.',
      'Run the filter forward. At each step it blends its previous guess with the new reading, weighted by how much it trusts each.',
      'Plot the estimate over the readings. If it lags real moves, raise the drift noise. If it jitters, raise the reading noise.',
    ],
  },
  keyMetrics: [
    { name: 'Gain (K)', range: '0 to 1', meaning: 'How far each new reading moves the estimate. It settles to a steady value when the noise sizes stay the same.' },
    { name: 'Estimate miss', range: '0 or more, in the units of the series', meaning: 'How far the estimate sits from the true level, when the truth is known (as in the sandbox).' },
    { name: 'Noise cut', range: 'below 0 to 100%', meaning: 'How much closer the estimate is to the true level than the raw readings.' },
  ],
  benefits: [
    'Updates one reading at a time, so it suits live streams and tiny memory.',
    'Weights each reading by how reliable it is, instead of treating all alike.',
    'Gives a measure of its own uncertainty with every estimate.',
  ],
  interpretingResults: {
    rules: liftRules(
      'the filter\'s estimate sits clearly closer to the true level than the raw readings',
      'the filter is clearly worse than the raw readings: it was told the wrong noise sizes',
      'the filter and the raw readings are about equally close, since the readings are already clean or the level moves too fast',
      'cut', 30),
    answerTheQuestion: 'Yes, you can track the true level behind noisy readings if you have a fair idea of how noisy they are and how fast the level can move.',
    nextAction: 'Check the noise sizes against a calm stretch of data. If the series has a trend or a season, use a model that carries them, such as a structural time series model.',
  },
  fitsWhen: [
    'Readings arrive live and memory is small.',
    'Some readings are more reliable than others and should count more.',
    'You need an uncertainty figure with every estimate.',
  ],
  assumptions: [
    { text: 'You can estimate how noisy each reading is and how fast the true level drifts.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'Few readings are wild; the noise is roughly symmetric and bell-shaped.', check: 'no-extreme-outliers' },
    { text: 'Each period appears once, with no duplicate dates.', check: 'no-duplicates' },
    { text: 'Use at least 20 readings, so the filter has time to settle.' },
  ],
  alternatives: [
    { id: 'moving-average', pickWhen: 'When you only need a simple smooth line and have no noise estimates.' },
    { id: 'stl-decomposition', pickWhen: 'When the series has a season to split out from the trend.' },
  ],
  watchOutFor: [
    'It trusts the two noise sizes you give it. Wrong sizes give an estimate that lags or jitters.',
    'The basic version assumes the level moves smoothly. A sudden jump is followed slowly.',
    'It assumes noise is symmetric and roughly bell-shaped. A few wild readings can pull the estimate off.',
    'Tuning the noise sizes on the same data you judge it on makes it look better than it is.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.statespace.structural import UnobservedComponents

rng = np.random.default_rng(42)
level = 50 + np.cumsum(rng.normal(0, 1, 60))      # the hidden level drifts
y = level + rng.normal(0, 3, 60)                  # we only see noisy readings

# local-level model; params are [reading noise variance, drift variance]
est = UnobservedComponents(y, "llevel").filter([9.0, 1.0]).filtered_state[0]
print(f"raw miss    = {np.sqrt(((y - level) ** 2).mean()):.2f}")
print(f"filter miss = {np.sqrt(((est - level) ** 2).mean()):.2f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'NASA Ames Research Center', year: 1969,
      question: 'How can a spacecraft combine several imperfect measurements to know where it is and how fast it is moving on the way to the Moon?',
      whatTheyDid: 'Stanley Schmidt at NASA Ames extended Kalman\'s linear filter to handle the nonlinear navigation problem, with equations light enough for the limited Apollo onboard computers. The resulting approach is now called the Schmidt-Kalman filter.',
      sourceTitle: 'Math Invented for Moon Landing Helps Your Flight Arrive on Time (NASA)',
      sourceUrl: 'https://www.nasa.gov/aeronautics/math-invented-for-moon-landing-helps-your-flight-arrive-on-time/',
    },
    {
      kind: 'typical',
      question: 'What is the true water level in a tank when two sensors give different, jumpy readings?',
      whatTheyDid: 'An engineer runs a Kalman filter on the readings. Each step it moves its estimate toward the new reading by an amount set by how noisy the sensor is, giving a steady level to drive alarms.',
    },
  ],
  repos: [
    { fullName: 'rlabbe/filterpy', role: 'implements', module: 'filterpy.kalman.KalmanFilter' },
    { fullName: 'pykalman/pykalman', role: 'implements', module: 'pykalman.KalmanFilter' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.statespace.structural.UnobservedComponents' },
  ],
  sandbox: {
    prep: ['Sort the readings by time and drop duplicate time stamps.', 'Remove readings you know came from a sensor fault.', 'Estimate the reading noise from a calm stretch of data.'],
    kind: 'kalman', mode: 'real', headline: 'cut',
    params: [
      { key: 'drift', label: 'How far the true level drifts per step', min: 0, max: 5, step: 0.25, default: 1,
        meaning: 'How far the true level moves between readings.', fromData: 'Take the typical change between neighbouring readings in a calm stretch of your column.' },
      { key: 'noise', label: 'How inaccurate each reading is', min: 0, max: 8, step: 0.5, default: 3,
        meaning: 'How far a single reading sits from the true level.', fromData: 'Use the spread of repeated readings of the same thing in your column.' },
      { key: 'trust', label: 'How much reading error the model assumes (1 = right)', min: 0.25, max: 4, step: 0.25, default: 1,
        meaning: 'Filter noise compared with real noise: 1 is right, 2 is double.', fromData: 'Divide the noise you give the filter by the spread of your repeated readings.' },
      { key: 'n', label: 'Number of readings', min: 20, max: 120, step: 10, default: 60,
        meaning: 'How many readings the series holds.', fromData: 'Count the rows in your readings column, after removing duplicate time stamps.' },
    ],
    labels: { cut: 'Noise cut (% closer to the true level)', rawMiss: 'Raw reading miss', kfMiss: 'Filter miss' },
    compute: kalmanRun,
  },
};
export default detail;
