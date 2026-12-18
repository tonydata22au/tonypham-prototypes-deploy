import type { MethodDetail } from '../../types';
import { cloud, cloudRules, cloudSliders } from '../sim-c';

const detail: MethodDetail = {
  id: 'autoencoder-anomaly',
  analogy: 'Ask a student to summarise a page in one sentence and then rebuild the page from that sentence. They will rebuild the pages they have seen before well, and a page in a style they have never seen badly. An autoencoder does this with rows of numbers, and the size of the rebuild error is the oddness score.',
  formula: {
    latex: '\\sym{err}{e(x)} = \\lVert \\sym{x}{x} - \\sym{xhat}{\\hat{x}} \\rVert^2,\\qquad \\hat{x} = \\text{decode}(\\text{encode}(x))',
    symbols: {
      err: 'The reconstruction error of one row: the bigger it is, the odder the row',
      x: 'The original row',
      xhat: 'The row rebuilt from a squeezed-down summary of itself',
    },
    substituted: (o) => `\\text{caught} = ${o.values.caught} \\text{ of } ${o.values.planted}`,
  },
  howToUse: {
    inputs: ['Several numeric columns, scaled to comparable ranges', 'Mostly normal rows to train on', 'Enough rows to train a small neural network, typically thousands'],
    steps: [
      'Scale the columns and train a small network that squeezes each row into a few numbers and then rebuilds it.',
      'Train it on rows that are mostly normal, so it learns to rebuild normal well.',
      'Rebuild every row and measure the error between the original and the rebuild.',
      'Flag rows whose error is above a cut-off, such as the 99th percentile of the training errors.',
    ],
  },
  keyMetrics: [
    { name: 'Reconstruction error', range: '0 or more', meaning: 'How badly a row was rebuilt. High means the network has not seen anything like it.' },
    { name: 'Bottleneck size', range: '1 up to fewer than the number of columns', meaning: 'How tightly the row is squeezed. Too wide and everything is rebuilt well, odd rows included.' },
    { name: 'Error cut-off', range: 'for example the 99th percentile', meaning: 'Rows above it are flagged.' },
  ],
  benefits: [
    'Can learn complex, curved patterns of normal that simple distance rules miss.',
    'Works on raw signals, such as sensor windows, with little hand-made feature work.',
    'Needs no labelled odd rows.',
    'The error can be broken down by column to show where a row is odd.',
  ],
  interpretingResults: {
    rules: cloudRules('some odd rows slipped through: try a tighter bottleneck or a lower error cut-off', 'every planted odd row was rebuilt worse than almost all normal rows'),
    answerTheQuestion: 'An autoencoder answers "which rows can my model of normal not rebuild?".',
    nextAction: 'Sort by error, then look at which columns carry most of the error for the top rows.',
  },
  fitsWhen: [
    'Normal data follows complex, curved patterns that simple distance rules miss.',
    'You work on raw signals, such as sensor windows, with little hand-made feature work.',
    'You have no labelled odd rows.',
  ],
  assumptions: [
    { text: 'You have thousands of rows, enough to train a small network.' },
    { text: 'Columns are scaled to comparable ranges, and most training rows are normal.' },
    { text: 'The bottleneck is narrow. A network that is too big can rebuild anything, odd rows included.' },
  ],
  alternatives: [
    { id: 'isolation-forest', pickWhen: 'When you have only hundreds of rows or want fewer settings.' },
    { id: 'one-class-svm', pickWhen: 'When you have fewer rows and want a boundary around normal data.' },
  ],
  watchOutFor: [
    'A network that is too big can rebuild anything, odd rows included. Keep the bottleneck narrow.',
    'Training rows that contain many odd rows teach it that odd is normal. Clean the training data.',
    'It needs more data and tuning than simple rules, and results vary with the random seed.',
    'It says which rows are odd, not why. Break the error down by column.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.neural_network import MLPRegressor
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(42)
X = rng.normal(0, 1, (400, 4))
X[:, 2:] = X[:, :2] + rng.normal(0, 0.1, (400, 2))    # columns 3 and 4 follow columns 1 and 2
X[:3] = [[3, -3, -3, 3], [-3, 3, 3, -3], [3, 3, -3, -3]]  # three rows that break the pattern
Xs = StandardScaler().fit_transform(X)
ae = MLPRegressor(hidden_layer_sizes=(2,), max_iter=3000, random_state=42).fit(Xs, Xs)  # squeeze to 2 numbers, rebuild
err = ((Xs - ae.predict(Xs)) ** 2).sum(axis=1)
cut = np.percentile(err, 99)
print(f"flagged rows = {np.flatnonzero(err > cut).tolist()}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Edge Impulse', year: 2026,
      question: 'How can anomaly detection work on raw sensor signals without hand-made features?',
      whatTheyDid: 'Edge Impulse\'s applied research team built a 1D convolutional autoencoder, trained only on normal sensor data, and used its reconstruction error as the anomaly signal. They tested it on an ECG dataset and a hydraulic press dataset, then made it a built-in anomaly detection option in their platform.',
      outcome: 'On the ECG data it significantly outperformed their k-means and Gaussian mixture detectors, and it matched them on the hydraulic data.',
      sourceTitle: 'A Convolutional Autoencoder for Time-Series Data Anomaly Detection (Edge Impulse)',
      sourceUrl: 'https://www.edgeimpulse.com/blog/a-convolutional-autoencoder-for-time-series-data-anomaly-detection/',
    },
  ],
  repos: [
    { fullName: 'yzhao062/pyod', role: 'implements', module: 'pyod.models.auto_encoder' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.neural_network.MLPRegressor' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in every column.', 'Scale each column to a comparable range.', 'Remove obvious odd rows from the training data.'],
    sliderHelp: {
      bottleneck: { meaning: 'How many numbers the network keeps to summarise each row.', fromData: 'Pick fewer than the count of columns you feed in; about half is a common start.' },
    },
    kind: 'autoencoder-anomaly', mode: 'illustrative', headline: 'caught',
    params: cloudSliders({ key: 'bottleneck', label: 'Bottleneck size (numbers kept)', min: 1, max: 8, step: 1, default: 2 }),
    labels: { caught: 'Planted odd rows caught', planted: 'Odd rows planted', missed: 'Missed', falseAlarms: 'False alarms' },
    // Illustrative: the score is a noisy distance from the centre; the noise is lowest for a narrow bottleneck.
    compute: (p, rng) => cloud(rng, p, 1 - Math.min(1, Math.abs(p.bottleneck - 2) / 5), p.share),
  },
};
export default detail;
