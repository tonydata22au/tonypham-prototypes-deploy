import type { MethodDetail } from '../../types';
import { normPool } from '../sim';

const detail: MethodDetail = {
  id: 'matrix-profile',
  analogy: 'Cut a long recording into overlapping clips. For each clip, find the other clip that sounds most like it. A clip with a near-twin is part of the usual pattern. A clip whose best match is still far off is the odd one out. That "distance to the best match" for every clip is the matrix profile.',
  formula: {
    latex: '\\sym{P}{P_i} = \\min_{j\\,\\ne\\,i}\\ \\sym{d}{d(T_{i,m},\\,T_{j,m})}',
    symbols: {
      P: 'The matrix profile value at position i: how far the clip starting at i is from its closest match',
      d: 'The distance between two clips after each is rescaled to the same height and spread',
    },
    substituted: (o) => `\\max P / \\text{median } P = ${Number.isFinite(o.values.strength) ? o.values.strength.toFixed(1) : '\\text{n/a}'}`,
  },
  howToUse: {
    inputs: ['One series of readings in time order', 'A window length: about the length of the pattern you care about, such as one day', 'At least a few windows\' worth of data'],
    steps: [
      'Choose the window length, for example 24 hours of hourly readings.',
      'Slide the window along the series, and for every position find the distance to the closest other window.',
      'Positions with the largest distances are discords: stretches that look like nothing else. Positions with the smallest are motifs: stretches that repeat.',
      'Inspect the top discords and motifs against what happened on those days.',
    ],
  },
  keyMetrics: [
    { name: 'Profile value', range: '0 or more', meaning: 'Distance from a clip to its best match. Low means it repeats, high means it is unique.' },
    { name: 'Discord', range: 'the highest profile value', meaning: 'The stretch that looks least like any other.' },
    { name: 'Motif', range: 'the lowest profile value', meaning: 'The stretch that repeats most closely.' },
  ],
  benefits: [
    'Finds odd shapes, not only odd values.',
    'Needs no labels, no training and no forecast.',
    'Has one setting: the window length.',
    'Also finds repeating patterns, which are useful for understanding the series.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the odd stretch scores far above the median', metric: 'strength', op: 'gte', value: 2.5, means: 'one odd stretch looks like nothing else: check what happened there' },
      { when: 'the top score is close to the median', metric: 'strength', op: 'lt', value: 2.5, means: 'nothing stands out: every stretch has a close match' },
    ],
    answerTheQuestion: 'The matrix profile answers "which stretch of this series repeats, and which stretch looks like nothing else?".',
    nextAction: 'Plot the top discord next to its closest match and read what happened in the business that day.',
  },
  fitsWhen: [
    'You need to find odd shapes, not only odd values.',
    'You have no labels, training data or forecast.',
    'You also want to find repeating patterns that explain the series.',
  ],
  assumptions: [
    { text: 'The readings are in time order, with at least a few windows of data.' },
    { text: 'The window length matches the pattern you care about, such as one day. Try a few.' },
    { text: 'If the odd shape also appears a second time, each copy matches the other and neither shows up.' },
  ],
  alternatives: [
    { id: 'data-drift-detection', pickWhen: 'When you compare a recent period with a reference period instead of hunting inside one series.' },
    { id: 'z-score', pickWhen: 'When you only need single unusual values, not odd shapes.' },
  ],
  watchOutFor: [
    'The window length matters. Pick one that matches the pattern you care about and try a few.',
    'If the odd shape also appears a second time, each copy matches the other and neither shows up as a discord.',
    'On long series it can be slow without a fast library.',
    'It finds odd shapes, not wrong values. A flat line may look odd or normal depending on the window.',
  ],
  python: {
    snippet: `import numpy as np
import stumpy

rng = np.random.default_rng(42)
t = np.arange(240)
T = np.sin(2 * np.pi * t / 20) + rng.normal(0, 0.2, 240)
T[140:150] -= 2.0                                     # one odd dip
mp = stumpy.stump(T, m=20)                            # window of 20 readings
profile = mp[:, 0].astype(float)
print(f"discord (oddest stretch) starts at {int(np.argmax(profile))}")
print(f"motif (closest repeat) starts at {int(np.argmin(profile))}")
`,
    packages: ['numpy', 'stumpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Sentry', year: 2025,
      question: 'How can an alerting product catch subtle shape changes in a customer\'s metric without fixed thresholds?',
      whatTheyDid: 'Sentry\'s AI/ML team built time-series anomaly alerts that pair the Matrix Profile, which flags discords (anomalous shapes), with Meta\'s Prophet forecast, which accounts for trend and seasonality. An alert fires when both flag an anomaly, or when one flags it with high confidence. They chose the Matrix Profile because it needs no pre-training and has only one setting, the window size.',
      sourceTitle: 'Robust Time Series Monitoring: Anomaly Detection Using Matrix Profile and Prophet (Sentry Blog)',
      sourceUrl: 'https://blog.sentry.io/time-series-monitoring-anomaly-detection-matrix-profile-prophet/',
    },
  ],
  repos: [
    { fullName: 'stumpy-dev/stumpy', role: 'implements', module: 'stumpy.stump' },
  ],
  keyPaper: { title: 'Matrix Profile I: All Pairs Similarity Joins for Time Series: A Unifying View That Includes Motifs, Discords and Shapelets', authors: 'Chin-Chia Michael Yeh et al.', year: 2016, url: 'https://doi.org/10.1109/ICDM.2016.0179' },
  sandbox: {
    prep: ['Sort the readings in time order and fill gaps.', 'Choose a window length about the size of the pattern you care about.', 'Try two or three window lengths and compare.'],
    sliderHelp: {
      length: { meaning: 'How many readings the series holds.', fromData: 'Count the rows in your time series.' },
      period: { meaning: 'How many readings one usual cycle lasts.', fromData: 'Count the readings in one day, shift or cycle, such as 24 for hourly data.' },
      noise: { meaning: 'How much readings wobble at random around the usual pattern.', fromData: 'Compare two normal cycles side by side. Bigger differences mean more wobble.' },
      dent: { meaning: 'How deep the odd dip is compared with the usual pattern.', fromData: 'Find the lowest odd reading and compare it with the usual low point.' },
      position: { meaning: 'How far through the series the odd dip happens, as a percentage.', fromData: 'Divide the row number of the odd stretch by the total number of rows.' },
    },
    kind: 'matrix-profile', mode: 'illustrative', headline: 'strength',
    params: [
      { key: 'length', label: 'How many readings', min: 100, max: 200, step: 10, default: 160 },
      { key: 'period', label: 'Length of the usual pattern', min: 8, max: 30, step: 1, default: 20 },
      { key: 'noise', label: 'Random wobble in the readings', min: 0, max: 1, step: 0.05, default: 0.3 },
      { key: 'dent', label: 'Size of the odd dip', min: 0, max: 6, step: 0.5, default: 3 },
      { key: 'position', label: 'Where the dip happens (%)', min: 20, max: 90, step: 5, default: 60 },
    ],
    labels: { strength: 'Oddest stretch vs typical (times)', where: 'Oddest stretch starts at', found: 'Dip located (1 = yes)' },
    // Illustrative: each clip is compared only with the clips exactly one or two usual patterns away, not with every clip as the real matrix profile does.
    compute: (p, rng) => {
      const n = Math.round(p.length), m = Math.round(p.period), z = normPool(rng, 200), at = Math.round((p.position / 100) * (n - m));
      const x = Array.from({ length: n }, (_, t) => Math.sin((2 * Math.PI * t) / m) + p.noise * z[t] - (t >= at && t < at + m / 2 ? p.dent : 0));
      const dist = (a: number, b: number) => Math.sqrt(x.slice(a, a + m).reduce((s, v, i) => s + (v - x[b + i]) ** 2, 0) / m);
      const prof = Array.from({ length: n - m + 1 }, (_, s) => Math.min(...[-2 * m, -m, m, 2 * m].map((d) => s + d).filter((o) => o >= 0 && o <= n - m).map((o) => dist(s, o))));
      const top = Math.max(...prof), where = prof.indexOf(top), med = [...prof].sort((a, b) => a - b)[Math.floor(prof.length / 2)];
      return {
        values: { strength: med > 1e-9 ? top / med : NaN, where, found: p.dent > 0 && Math.abs(where - at) <= m ? 1 : 0 },
        chart: { type: 'line', series: [{ label: 'Readings', points: x.map((v, t) => [t, v] as [number, number]) }], marker: where },
      };
    },
  },
};
export default detail;
