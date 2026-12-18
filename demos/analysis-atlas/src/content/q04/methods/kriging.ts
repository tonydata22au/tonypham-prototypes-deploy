import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'kriging',
  analogy: 'You want to guess the rainfall at a spot with no gauge. Gauges close by are a better clue than gauges far away, and two gauges next to each other tell you nearly the same thing. Kriging works out how fast "looks alike" fades with distance, then weighs the nearby gauges that way, and tells you how unsure it is.',
  formula: {
    latex: '\\sym{z}{\\hat{Z}(s_0)} = \\sum_{i=1}^{n} \\sym{l}{\\lambda_i}\\, \\sym{zi}{Z(s_i)}',
    symbols: {
      z: 'The predicted value at the new spot',
      l: 'The weight on known spot i. Weights are bigger for spots that are close and not crowded together, and add up to 1',
      zi: 'The value measured at known spot i',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['Measured values with a location for each (map x and y, or a single line)', 'At least 20 to 30 measured spots, more for a wiggly surface', 'The spots to predict, with their locations'],
    steps: [
      'Plot the measured spots on a map and look for a pattern: do nearby spots look alike?',
      'Measure how the difference between two values grows with the distance between them. This is the variogram.',
      'Fit a smooth curve to it. Its range says how far "looks alike" reaches, and its floor at distance 0 is the measurement error.',
      'Predict each new spot as a weighted blend of the known ones, and map both the prediction and its uncertainty.',
    ],
  },
  keyMetrics: [
    { name: 'Range', range: 'a distance', meaning: 'How far apart two spots can be and still look alike. Beyond it, they tell you nothing about each other.' },
    { name: 'Nugget', range: '0 and up', meaning: 'The jump at distance 0: measurement error and tiny-scale change.' },
    { name: 'Prediction sd', range: '0 and up', meaning: 'How unsure the prediction is at a spot. It is small near known spots and large far away.' },
  ],
  benefits: [
    'Gives a prediction and how unsure it is at every spot.',
    'Does not take weights from fixed distance bands: it learns how fast things stop looking alike.',
    'Reproduces known spots and handles crowded spots sensibly.',
  ],
  interpretingResults: {
    rules: closerRules(
      'kriging landed clearly closer to the true surface than a single straight trend',
      'a single straight trend landed closer: the surface is plain, or there are too few spots',
      'both land about equally close: the surface is close to flat or straight'),
    answerTheQuestion: 'Yes, kriging helps when spots close together look alike and you have enough of them. The map of its uncertainty tells you where to measure next.',
    nextAction: 'Check the variogram, then hold out some measured spots and predict them. If the misses are small, map the whole area. Put new gauges where uncertainty is highest.',
  },
  fitsWhen: ['You need a prediction and an uncertainty at every spot on a map.', 'You want the model to learn how fast nearby spots stop looking alike.', 'You must reproduce the known spots exactly.'],
  assumptions: [
    { text: 'You have at least 20 to 30 measured spots, more for a wiggly surface.' },
    { text: 'The same "looks alike" pattern holds across the whole area, with no coastline or ridge.' },
  ],
  alternatives: [
    { id: 'gwr', pickWhen: 'When the link between inputs and outcome changes from place to place.' },
    { id: 'loess', pickWhen: 'When you only have one line of points and want a simple smooth curve.' },
  ],
  watchOutFor: [
    'Too few measured spots give a shaky variogram, and a shaky variogram gives shaky maps.',
    'It assumes the same "looks alike" pattern across the whole area. A coastline or a ridge breaks that.',
    'It blends smoothly, so it hides sharp edges such as a fault line.',
    'The uncertainty is only as good as the variogram behind it.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import RBF, WhiteKernel

rng = np.random.default_rng(42)
x = rng.uniform(0, 10, 25).reshape(-1, 1)
y = np.sin(x).ravel() + rng.normal(0, 0.1, 25)

gp = GaussianProcessRegressor(RBF(length_scale=1.0) + WhiteKernel(0.01), random_state=0).fit(x, y)
new = np.array([[2.5], [5.0], [9.5]])
mean, sd = gp.predict(new, return_std=True)
for xi, m, s in zip(new.ravel(), mean, sd):
    print(f"at {xi}: {m:.2f} +/- {s:.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Technical University of Crete', year: 2024,
      question: 'Where in a Greek mining area is the groundwater contaminated with cadmium and manganese, between the wells that were sampled?',
      whatTheyDid: 'The team used ordinary kriging on log-transformed groundwater measurements, after removing a linear trend and fitting variograms, to map contamination across the mining area. They compared several variogram models, including the Spartan model.',
      outcome: 'Cross-validation gave a correlation of 65% for cadmium and 52% for manganese; the Spartan variogram performed better for manganese.',
      sourceTitle: 'Geostatistical Analysis of Groundwater Data in a Mining Area in Greece (Hydrology)',
      sourceUrl: 'https://www.mdpi.com/2306-5338/11/7/102',
    },
    {
      kind: 'typical',
      question: 'What is the air quality at a street with no monitor?',
      whatTheyDid: 'A city has 25 monitors and wants a pollution map. They fit a variogram to the readings, krige a surface across the city, and mark the streets where the prediction is least sure as the places for the next monitors.',
    },
  ],
  repos: [
    { fullName: 'GeoStat-Framework/PyKrige', role: 'implements', module: 'pykrige.ok.OrdinaryKriging' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.gaussian_process.GaussianProcessRegressor' },
  ],
  sandbox: {
    prep: ['Check each measured spot has a valid location (x and y, or a position on a line).', 'Remove repeated readings at the same spot, or average them first.', 'Plot the spots on a map to see where coverage is thin.'],
    sliderHelp: {
      n: { meaning: 'How many spots were measured on the ground.', fromData: 'Count of rows in your file that have both a location and a measured value.' },
      noise: { meaning: 'How much repeat readings at the same spot differ.', fromData: 'Spread between repeated readings taken at the same location, if you have any.' },
    },
    kind: 'kriging', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(2),
      noiseSlider(0.5, 3, 'Measurement noise at each spot'),
      nSlider(5, 60, 20, 'Number of measured spots'),
      { key: 'range', label: 'How far apart spots still look alike', min: 1, max: 10, step: 0.5, default: 4, meaning: 'How far apart two spots can be and still look alike.', fromData: 'Distance at which pairs of your measured spots stop resembling each other.' },
    ],
    labels: { closer: 'Error cut vs a straight trend', olsErr: 'Straight trend error', methodErr: 'Kriging error' },
    // Illustrative: the kriged surface is a made-up blend toward the truth. The straight trend and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.45 + 0.02 * q.n - 0.08 * q.noise - 0.05 * q.bend - 0.015 * Math.abs(q.range - 4)),
  },
};
export default detail;
