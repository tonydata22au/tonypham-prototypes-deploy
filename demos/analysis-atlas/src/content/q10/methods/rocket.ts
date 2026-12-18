import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, slider, rocketRun, NOISE_VALUES } from '../sim';

const detail: MethodDetail = {
  id: "rocket",
  analogy: "Imagine scanning a recording with thousands of random magnifying glasses, each with its own size and tint, and noting what each one picks up. A simple classifier then learns which readings tell the types apart. You never train the glasses; you only keep the useful readings.",
  formula: { latex: "\\sym{f}{\\text{ppv}(k)} = \\frac{1}{\\sym{n}{n}} \\sum_{t} \\mathbb{1}\\left[ (x * \\omega_k)_t + b_k > 0 \\right]", symbols: {"f": "One feature from kernel k: the share of positions where the kernel's response is above zero", "n": "The number of positions in the series"} },
  howToUse: { inputs: ["A set of labelled time series, such as sensor recordings with known types", "Series of similar length, or a method to pad them", "A number of random kernels: ten thousand is the usual default"], steps: ["Create thousands of random kernels, each with its own length, weights, dilation and offset.", "Slide each kernel over every series and keep two numbers per kernel: the share of positive values and the largest value.", "Feed those numbers into a simple ridge classifier.", "Test on held-out series and compare with a plain baseline."] },
  keyMetrics: [{"name": "Accuracy", "range": "0 to 1", "meaning": "The share of held-out series labelled right. Compare with always guessing the most common type."}, {"name": "Number of kernels", "range": "hundreds to tens of thousands", "meaning": "How many random filters are used. More kernels usually raise accuracy until it levels off."}, {"name": "Training time", "range": "seconds to minutes", "meaning": "How long it takes to fit. It is much shorter than deep learning models."}],
  benefits: ["It reached top accuracy on a standard set of 85 benchmark data sets in under two hours in total.", "Training takes seconds or minutes on a laptop.", "There is little to tune: the default of 10,000 kernels works well.", "It works for series from sensors, ECG and machine logs."],
  interpretingResults: {
    rules: gainRules("ROCKET sorts series far better than guessing the most common type", "the types are too alike or the data too small: ROCKET adds little over guessing", 10),
    answerTheQuestion: "If ROCKET beats the most-common-type guess on held-out series, the shapes of the series carry the type. If not, check labels and data quality before trying heavier models.",
    nextAction: "Hold out whole series for testing, not points. If accuracy is good, check the confusion table to see which types it mixes up.",
  },
  watchOutFor: ["Random kernels vary from run to run. Fix the seed.", "It labels whole series, not events inside a series.", "Series from the same machine in both training and test sets inflate the score. Split by machine.", "It is hard to explain which part of a series drove a label."],
  python: { snippet: `import numpy as np
from sktime.classification.kernel_based import RocketClassifier

rng = np.random.default_rng(42)
n, length = 80, 100
t = np.linspace(0, 1, length)
labels = rng.integers(0, 2, n)
X = np.array([np.sin(2 * np.pi * (3 + 2 * y) * t) + 0.5 * rng.normal(size=length) for y in labels])
X = X[:, None, :]                                    # sktime wants (series, channels, readings)
clf = RocketClassifier(num_kernels=500, random_state=42).fit(X[:60], labels[:60])
print("held-out accuracy:", round(float((clf.predict(X[60:]) == labels[60:]).mean()), 2))
`, packages: ["numpy", "sktime"] },
  realWorldExamples: [
    { kind: 'case', org: "Dempster, Petitjean and Webb (academic researchers)", year: 2019, question: "Can time series be classified accurately without the heavy training cost of the best existing methods?", whatTheyDid: "The authors transformed series using a large set of random convolutional kernels and trained a simple linear classifier on the resulting features.", outcome: "The simple linear classifiers reached state-of-the-art accuracy at a fraction of the computational expense of existing methods.", sourceTitle: "ROCKET: Exceptionally fast and accurate time series classification using random convolutional kernels (arXiv)", sourceUrl: "https://arxiv.org/abs/1910.13051" },
    {"kind": "typical", "question": "Which activity is this wearable recording: walking, running or standing?", "whatTheyDid": "A health-tech team has 5,000 labelled recordings from wrist sensors. They run ROCKET with 10,000 kernels and a ridge classifier. Training takes minutes and the held-out accuracy beats their earlier neural network, so they ship it."}],
  repos: [{"fullName": "sktime/sktime", "role": "implements", "module": "sktime.classification.kernel_based.RocketClassifier"}, {"fullName": "aeon-toolkit/aeon", "role": "implements", "module": "aeon.classification.convolution_based.RocketClassifier"}],
  keyPaper: {"title": "ROCKET: Exceptionally fast and accurate time series classification using random convolutional kernels", "authors": "Angus Dempster et al.", "year": 2019, "url": "https://arxiv.org/abs/1910.13051"},
  fitsWhen: ['You have labelled recordings and need a fast, accurate classifier.', 'You want little tuning: the default of 10,000 filters works well.', 'You work with sensor, ECG or machine log series.'],
  assumptions: [
    { text: 'You need labelled recordings, such as sensor traces with known activity types.' },
    { text: 'Split training and test by machine or person, or the score is inflated.' },
    { text: 'Use at least about 100 labelled recordings, with some of each type.' },
  ],
  alternatives: [
    { id: 'dtw', pickWhen: 'When you have few labelled recordings and want to match each to its closest example.' },
    { id: 'xgboost', pickWhen: 'When you already have summary features for each recording in a table.' },
  ],
  sandbox: {
    prep: ['Make every recording the same length, or pad the short ones.', 'Remove duplicate recordings.', 'Split by machine or person before you train.'],
    sliderHelp: { noise: NOISE_VALUES },
    kind: "rocket", mode: "illustrative", headline: "gain",
    params: [
      slider("series", "Labelled series", 60, 300, 60, 180),
      slider("share", "Share of series in the first type", 0.1, 0.9, 0.1, 0.5),
      slider("kernels", "Random kernels", 50, 10000, 50, 500),
      noiseSlider(0.5, 'Random wobble in the readings'),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Accuracy when guessing the most common type (%)", "methodScore": "ROCKET accuracy (%)"},
    // Illustrative: the most-common-type accuracy is exact on the simulated labels. How much ROCKET adds is a made-up weight.
    compute: rocketRun,
  },
};
export default detail;
