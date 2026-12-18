import type { MethodDetail } from '../../types';
import { zOf, zRules } from '../sim';

const detail: MethodDetail = {
  id: 'synthetic-control',
  analogy: 'No single city is like Berlin, so you blend a bit of Hamburg, a bit of Munich and a bit of Cologne until the blend moves like Berlin did. After a change in Berlin, any gap between Berlin and its blend is the effect.',
  formula: {
    latex: '\\sym{tau}{\\hat{\\tau}_t} = \\sym{y1}{Y_{1t}} - \\sum_{j=2}^{J+1} \\sym{w}{w_j}\\, \\sym{yj}{Y_{jt}}, \\quad w_j \\ge 0, \; \\sum_j w_j = 1',
    symbols: {
      tau: 'The estimated effect at time t',
      y1: 'The result for the place that got the change',
      w: 'The weight given to comparison place j',
      yj: 'The result for comparison place j',
    },
  },
  howToUse: {
    inputs: ['One place (or a few) that got the change, plus a pool of places that did not', 'The same result for every place over many periods before the change, and some after', 'Enough "before" periods to match the trend, ideally 10 or more'],
    steps: [
      'Pick weights for the comparison places so their blend matches the changed place\'s results before the change.',
      'Check the blend tracks the changed place closely before the date. If it does not, do not use it.',
      'After the date, read the gap between the changed place and its blend. Repeat the method on the untouched places to see how big a gap chance alone can make.',
    ],
  },
  keyMetrics: [
    { name: 'Gap after the change', range: 'any number, in the units of your result', meaning: 'The average distance between the changed place and its blend afterwards.' },
    { name: 'Before-fit error', range: '0 upwards', meaning: 'How closely the blend followed the changed place before the date. Smaller is better.' },
    { name: 'Placebo gaps', range: 'a spread of gaps', meaning: 'Gaps you get by pretending an untouched place got the change. Your real gap should stand out from them.' },
  ],
  benefits: [
    'Works with just one changed place, where a plain comparison group does not exist.',
    'The weights are visible, so you can see which places the stand-in is made of.',
    'The before-fit gives an honest check on whether the comparison is any good.',
  ],
  interpretingResults: {
    rules: zRules('ratio',
      'the changed place ended up clearly above its blended twin, by far more than the usual before-gap',
      'the changed place ended up clearly below its blended twin, by far more than the usual before-gap',
      'the gap after the change is no bigger than the usual before-gap: no clear effect', 3),
    answerTheQuestion: 'Yes, the change likely moved the numbers if the blend tracked the place closely before the date and the gap afterwards is much bigger than the placebo gaps.',
    nextAction: 'Run the same method on each untouched place and see where the real gap ranks. If the before-fit is poor, add more places or use Synthetic Difference-in-Differences.',
  },
  watchOutFor: [
    'A poor before-fit means the blend is not a real stand-in and the gap proves nothing.',
    'If another event hit only the changed place, it is counted as the effect.',
    'Places that were also affected by the change (spill-over) make the blend wrong.',
    'With few "before" periods the weights can fit noise rather than the real pattern.',
  ],
  fitsWhen: ["Only one place, or a few, got the change.","You have a pool of untouched places and many periods before the change.","You want to see which places make up the stand-in."],
  assumptions: [
    {text: "The blend of untouched places tracks the changed place well before the change. A poor fit means the gap proves nothing."},
    {text: "The untouched places were not affected by the change."},
    {text: "Each place and period appears once.", check: "no-duplicates"},
    {text: "The result is a number you can blend, such as sales.", check: "interval-scale"},
  ],
  alternatives: [
    { id: "synthetic-did", pickWhen: "When the stand-in cannot match the level exactly and you want to allow a fixed gap." },
    { id: "difference-in-differences", pickWhen: "When you have a whole group of changed places and a similar untouched group." },
  ],
  python: {
    snippet: `import numpy as np
from scipy.optimize import nnls

rng = np.random.default_rng(42)
T, T0, J = 30, 20, 10                        # 30 periods, change at period 20, 10 comparison places
common = np.cumsum(rng.normal(0.3, 1, T))    # the pattern shared by all places
donors = common[:, None] + rng.normal(0, 1.5, (T, J))
treated = common + rng.normal(0, 0.5, T)
treated[T0:] += 5                            # the planted effect

w, _ = nnls(donors[:T0], treated[:T0])       # weights that fit the "before" periods
w = w / w.sum()                              # make the weights add up to 1
gap = treated[T0:] - donors[T0:] @ w
print(f"average gap after the change = {gap.mean():.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Netflix', year: 2022,
      question: 'How much viewing did titles lose when pandemic shutdowns delayed their dubbed versions?',
      whatTheyDid: 'Netflix used synthetic control to simulate what viewing would have been without the delays, then compared the simulation with observed viewing at launch (dubs missing) and after launch (dubs added). It repeated the analysis on titles with no delay as a placebo test.',
      outcome: 'The analysis let Netflix estimate the effect of delayed dubs on viewing, to guide choices if production shuts down again.',
      sourceTitle: 'A Survey of Causal Inference Applications at Netflix (Netflix TechBlog)',
      sourceUrl: 'https://netflixtechblog.com/a-survey-of-causal-inference-applications-at-netflix-b62d25175e6f',
    },
  ],
  repos: [
    { fullName: 'OscarEngelbrektson/SyntheticControlMethods', role: 'implements', module: 'SyntheticControlMethods.Synth' },
    { fullName: 'microsoft/SparseSC', role: 'implements', module: 'SparseSC.fit' },
  ],
  sandbox: {
    kind: 'synthetic-control', mode: 'illustrative', headline: 'gap',
    prep: ["Put the result in one column per place and one row per period.","Keep only places with no gaps over the whole period.","Remove places that were also touched by the change."],
    params: [
      { key: 'effect', label: 'Effect of the change', min: -10, max: 10, step: 0.5, default: 5, meaning: "The real lift or drop in the changed place.", fromData: 'Use the result column: read the gap between the changed place and its stand-in after the change date.' },
      { key: 'noise', label: "Swings from period to period", min: 0, max: 4, step: 0.25, default: 1, meaning: "Swings in each place from one period to the next", fromData: "Spread of each place result around its own average across periods." },
      { key: 'donors', label: 'Comparison places', min: 2, max: 30, step: 1, default: 10, meaning: "How many untouched places you can borrow from.", fromData: "Count of places in your table that never got the change." },
      { key: 'pre', label: 'Periods before the change', min: 6, max: 40, step: 1, default: 20, meaning: "How many periods you have before the change.", fromData: "Count of periods before the change date in your date column." },
      { key: 'alike', label: 'How alike the places are', min: 0, max: 1, step: 0.05, default: 0.7, meaning: "How closely the untouched places resemble the changed one.", fromData: "Correlation between the changed place series and each untouched place over the before periods." },
    ],
    labels: { gap: 'gap after the change', preError: 'Before-fit error', ratio: 'Gap ÷ before-fit error' },
    compute: (p, rng) => {
      const J = Math.round(p.donors), T0 = Math.round(p.pre), T = T0 + 10;
      const common: number[] = []; let level = 0;
      for (let t = 0; t < T; t++) { level += 0.3 + rng.normal(); common.push(level); }
      const donors = Array.from({ length: J }, () => {
        const off = (1 - p.alike) * 3 * rng.normal();
        return common.map((c) => c + off + (1 - p.alike) * 2 * rng.normal() + p.noise * 0.5 * rng.normal());
      });
      const treated = common.map((c, t) => c + p.noise * 0.5 * rng.normal() + (t >= T0 ? p.effect : 0));
      // Illustrative stand-in: equal weights, shifted to match the before-period average.
      const blend = common.map((_, t) => donors.reduce((s, d) => s + d[t], 0) / J);
      const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
      const shift = mean(treated.slice(0, T0)) - mean(blend.slice(0, T0));
      const twin = blend.map((v) => v + shift);
      const preError = Math.sqrt(mean(treated.slice(0, T0).map((v, t) => (v - twin[t]) ** 2)));
      const gap = mean(treated.slice(T0).map((v, i) => v - twin[T0 + i]));
      return {
        values: { gap, preError, ratio: zOf(gap, preError) },
        chart: { type: 'line', marker: T0, series: [
          { label: 'Place that got the change', points: treated.map((v, t) => [t, v] as [number, number]) },
          { label: 'Blended twin', points: twin.map((v, t) => [t, v] as [number, number]) },
        ] },
      };
    },
  },
};
export default detail;
