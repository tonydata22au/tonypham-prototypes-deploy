import type { MethodDetail } from '../../types';
import { closerRules } from '../sim';

const detail: MethodDetail = {
  id: 'synthetic-did',
  analogy: 'Plain before-and-after comparison treats every untouched store as equally good. This method first gives more say to the stores whose past ups and downs looked like yours, and more say to the weeks that look most like the weeks after, then compares.',
  formula: {
    latex: '(\\hat{\\tau}, \\hat{\\mu}, \\hat{\\alpha}, \\hat{\\beta}) = \\arg\\min \\sum_{i,t} \\big(Y_{it} - \\mu - \\alpha_i - \\beta_t - \\sym{tau}{\\tau}\\, W_{it}\\big)^2\\, \\sym{wu}{\\hat{\\omega}_i}\\, \\sym{wt}{\\hat{\\lambda}_t}',
    symbols: {
      tau: 'The effect of the change (the number you want)',
      wu: 'The weight given to each place, higher for places that moved like the changed one',
      wt: 'The weight given to each period, higher for periods that resemble the ones after the change',
    },
  },
  howToUse: {
    inputs: ['A table of one result for each place and period, with several places that never got the change', 'A clear start date for the places that did', 'Many periods before the change, ideally 10 or more'],
    steps: [
      'Choose place weights so the weighted untouched places follow the changed places before the change.',
      'Choose period weights so the weighted before-periods predict the after-periods for the untouched places.',
      'Run a weighted before-and-after comparison, and get its error range by re-running on random re-draws of the data.',
    ],
  },
  keyMetrics: [
    { name: 'SDID effect', range: 'any number, in the units of your result', meaning: 'The estimated effect of the change after weighting places and periods.' },
    { name: 'Standard error', range: '0 upwards', meaning: 'How much the estimate would move from one re-draw of the data to the next.' },
    { name: 'Weights', range: '0 to 1 for each place and period', meaning: 'Which places and periods the estimate leans on. A single place with nearly all the weight is a warning sign.' },
  ],
  benefits: [
    'More robust than plain Difference-in-Differences when the groups were not alike before the change.',
    'Works better than Synthetic control when the stand-in does not match levels exactly, because it allows a fixed gap.',
    'Handles a handful of changed places against many untouched ones.',
  ],
  interpretingResults: {
    rules: closerRules(
      'the weighted comparison lands closer to the truth than plain DiD, because the groups were not alike',
      'plain DiD lands closer here: the weighting did not help on this draw',
      'both methods agree: the groups were alike enough that the plain method is fine'),
    answerTheQuestion: 'Yes, the change likely moved the numbers if the SDID effect is clearly away from 0 and agrees in direction with plain DiD and Synthetic control. If they disagree, the groups are hard to compare.',
    nextAction: 'Run Difference-in-Differences and SDID side by side. If they differ a lot, report SDID and show the weights.',
  },
  watchOutFor: [
    'It needs untouched places for the whole period and many periods before the change.',
    'If a few places take nearly all the weight, the result is only as good as those few places.',
    'It still cannot fix a second event that hit only the changed places.',
    'Error ranges need many places. With very few untouched places, treat them as rough.',
  ],
  fitsWhen: ["The groups were not alike before the change.","Several places never got the change and you have many periods before it.","A stand-in that matches levels exactly is not realistic."],
  assumptions: [
    {text: "Untouched places stay untouched for the whole period."},
    {text: "No second event hit only the changed places."},
    {text: "Each place and period appears once.", check: "no-duplicates"},
    {text: "The result is a number you can average, such as sales.", check: "interval-scale"},
  ],
  alternatives: [
    { id: "synthetic-control", pickWhen: "When the stand-in can match the level exactly and you want a simpler method." },
    { id: "difference-in-differences", pickWhen: "When the groups were already moving alike before the change." },
  ],
  python: {
    snippet: `import numpy as np
from scipy.optimize import nnls

rng = np.random.default_rng(42)
N0, T0, T1 = 15, 20, 5                       # 15 untouched places, 20 periods before, 5 after
t = np.arange(T0 + T1)
slopes = rng.normal(0, 0.2, (N0, 1))
controls = slopes * t + rng.normal(0, 1, (N0, T0 + T1))
treated = 0.3 * t + rng.normal(0, 1, T0 + T1)
treated[T0:] += 4                            # the planted effect

# Simplified: place weights from the "before" periods (time weights left equal).
c = controls - controls[:, :T0].mean(axis=1, keepdims=True)
y = treated - treated[:T0].mean()
w, _ = nnls(c[:, :T0].T, y[:T0])
w = w / w.sum()

weighted = w @ controls
sdid = (treated[T0:].mean() - treated[:T0].mean()) - (weighted[T0:].mean() - weighted[:T0].mean())
plain = (treated[T0:].mean() - treated[:T0].mean()) - (controls[:, T0:].mean() - controls[:, :T0].mean())
print(f"plain DiD = {plain:.2f}, weighted (SDID-style) = {sdid:.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Stanford University (Arkhangelsky, Athey, Hirshberg, Imbens, Wager)', year: 2018,
      question: 'How much did California Proposition 99, the cigarette tax increase, cut cigarette sales per person?',
      whatTheyDid: 'The paper applies synthetic difference-in-differences to 39 US states from 1970 to 2000, where California raised cigarette taxes in 1989. It compares the result with plain difference-in-differences and synthetic control on the same data.',
      sourceTitle: 'Synthetic Difference in Differences (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1812.09970',
    },
    {
      kind: 'typical',
      question: 'Did opening a new fulfilment centre speed up deliveries in the 3 regions it serves?',
      whatTheyDid: 'An analyst has 60 regions over 40 weeks. She weights the untouched regions that moved like the three served ones before the opening, then compares before and after to estimate the effect.',
    },
  ],
  repos: [
    { fullName: 'synth-inference/synthdid', role: 'implements', module: 'synthdid::synthdid_estimate (R)' },
    { fullName: 'MasaAsami/pysynthdid', role: 'implements', module: 'pysynthdid (Python)' },
  ],
  keyPaper: {
    title: 'Synthetic Difference in Differences',
    authors: 'Dmitry Arkhangelsky et al.',
    year: 2018,
    url: 'https://arxiv.org/abs/1812.09970',
  },
  sandbox: {
    kind: 'synthetic-did', mode: 'illustrative', headline: 'sdid',
    prep: ["Mark which places got the change and from which date.","Make one row per place and period with no gaps.","Remove places that were partly touched by the change."],
    params: [
      { key: 'effect', label: 'True effect of the change', min: -10, max: 10, step: 0.5, default: 4, meaning: "The real lift or drop caused by the change.", fromData: 'Use the result column: compare changed and untouched places after the change date, adjusted for before.' },
      { key: 'mismatch', label: 'How differently the groups moved before', min: 0, max: 10, step: 0.5, default: 4, meaning: "How differently the groups were moving before the change.", fromData: "Gap between the two group trends over the before periods in your table." },
      { key: 'noise', label: "Swings from period to period", min: 0, max: 4, step: 0.25, default: 1, meaning: "Swings in each place from one period to the next", fromData: "Spread of a place result around its own average across periods." },
      { key: 'places', label: 'Untouched places', min: 3, max: 40, step: 1, default: 15, meaning: "How many untouched places you can use.", fromData: "Count of places in your table that never got the change." },
      { key: 'pre', label: 'Periods before the change', min: 6, max: 40, step: 1, default: 20, meaning: "How many periods you have before the change.", fromData: "Count of periods before the change date in your date column." },
    ],
    labels: { sdid: 'weighted effect', did: 'Plain DiD', closer: 'Closer to truth than plain DiD' },
    compute: (p, rng) => {
      const N = Math.round(p.places), T0 = Math.round(p.pre), T1 = 5, T = T0 + T1;
      const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
      const slopes = Array.from({ length: N }, () => 0.3 * rng.normal());
      const tSlope = 0.05 * p.mismatch;
      const controls = slopes.map((s) => Array.from({ length: T }, (_, t) => s * t + p.noise * rng.normal()));
      const treated = Array.from({ length: T }, (_, t) => tSlope * t + p.noise * rng.normal() + (t >= T0 ? p.effect : 0));
      // Illustrative weights: places whose before-period average slope is close to the changed place's slope count for more.
      const slopeOf = (y: number[]) => { const h = y.slice(0, T0); return (h[T0 - 1] - h[0]) / (T0 - 1); };
      const raw = controls.map((c) => Math.exp(-Math.abs(slopeOf(c) - slopeOf(treated)) * 12));
      const tot = raw.reduce((s, v) => s + v, 0), w = raw.map((v) => v / tot);
      const path = (wt: number[]) => Array.from({ length: T }, (_, t) => controls.reduce((s, c, i) => s + wt[i] * c[t], 0));
      const gain = (y: number[]) => mean(y.slice(T0)) - mean(y.slice(0, T0));
      const did = gain(treated) - gain(path(controls.map(() => 1 / N)));
      const sdid = gain(treated) - gain(path(w));
      const closer = Math.abs(did - p.effect) - Math.abs(sdid - p.effect);
      return { values: { sdid, did, closer }, chart: { type: 'bars', bars: [{ label: 'True effect', value: p.effect }, { label: 'Plain DiD', value: did }, { label: 'Weighted', value: sdid }] } };
    },
  },
};
export default detail;
