import type { MethodDetail } from '../../types';
import { barsChart, tex, unifPool } from '../sim';

/** Illustrative: 2 traits (young or old, urban or rural). Respondents come from fixed uniforms so no slider reshuffles them. */
const YOUNG_SATISFIED = 0.7, OLD_SATISFIED = 0.4;

const detail: MethodDetail = {
  id: 'survey-weighting',
  analogy: 'Imagine a class vote where the front row sent twice as many people as the back row. To get a fair result, you count each front-row vote as a little less than one and each back-row vote as a little more. Raking does that for several traits at once.',
  formula: {
    latex: '\\sym{w}{w_i} \\leftarrow w_i \\times \\dfrac{\\sym{T}{T_g}}{\\sym{S}{S_g}} \\qquad \\sym{neff}{n_{\\text{eff}}} = \\dfrac{\\left(\\sum w_i\\right)^2}{\\sum w_i^2}',
    symbols: {
      w: 'The weight of respondent i: how many people in the population this respondent stands for',
      T: 'The share of group g in the real population, from a census or a trusted source',
      S: 'The share of group g in your weighted sample right now',
      neff: 'The effective sample size: how many equally weighted answers your weighted sample is worth',
    },
    substituted: (o) => `n_{\\text{eff}} = ${tex(o.values.ess, 0)}\\ \\text{of}\\ ${tex(o.values.n, 0)}\\ \\text{answers}`,
  },
  howToUse: {
    inputs: ['One row per respondent, with the traits you weight on, such as age band and region', 'Population shares for each of those traits from a census or another trusted source', 'At least about 200 respondents'],
    steps: [
      'Start every respondent at a weight of 1.',
      'For one trait, multiply each weight by the population share divided by the current weighted sample share of that respondent\'s group.',
      'Repeat for the next trait, and keep cycling through the traits until every share matches its target.',
      'Check the largest weight and the effective sample size, then report percentages using the weights.',
    ],
  },
  keyMetrics: [
    { name: 'Weighted estimate', range: '0% to 100% for a share', meaning: 'Your reported percentage after each respondent counts by their weight.' },
    { name: 'Effective sample size', range: '1 up to your row count', meaning: 'How many equally weighted answers the weighted sample is worth. It falls as the weights grow uneven.' },
    { name: 'Largest weight', range: '1 or more in practice', meaning: 'How many people the most-stretched respondent speaks for. A very large one means a few answers carry the result.' },
  ],
  benefits: [
    'Fixes the bias that comes from some groups answering more often than others.',
    'Needs only the population share of each trait, not the full cross of traits.',
    'Works on any survey, from a customer panel to an opinion poll.',
    'Shows its own cost through the effective sample size.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, weighting cut the effective sample to under half your rows', metric: 'essShare', op: 'lt', value: 50, means: 'the weights are uneven: widen your margin of error and consider fewer traits or a cap on weights' },
      { when: 'as a rough guide, weighting kept at least half the effective sample', metric: 'essShare', op: 'gte', value: 50, means: 'the weights are fairly even: report the weighted figures with a modest margin of error' },
    ],
    answerTheQuestion: 'Weighting answers "what would this percentage be if our respondents had the same mix as the population?".',
    nextAction: 'Report the weighted percentage with the weighting traits, the source of the targets and the effective sample size.',
  },
  fitsWhen: [
    'Your respondents over-represent some groups, such as older or urban customers.',
    'You know the true share of each group from a census or your customer file.',
    'You are about to report percentages that should speak for the whole population.',
  ],
  assumptions: [
    { text: 'Within each group, people who answered resemble people who did not. Weighting cannot fix a group that is missing entirely.' },
    { text: 'The population shares you rake to (adjust the weights until the sample matches them) are correct and use the same group definitions as your survey.' },
    { text: 'Use at least about 200 respondents, so every group holds enough people.', check: 'min-rows' },
    { text: 'Few blanks in the weighting traits. A respondent with a blank trait cannot be weighted.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'logistic-regression', pickWhen: 'When you have many traits and want to model each person\'s chance of answering, then weight by its inverse.' },
    { id: 'mean', pickWhen: 'When your sample already matches the population, and a plain unweighted figure is enough.' },
  ],
  cues: {
    tool: 'In R, run survey::rake() or anesrake::anesrake(); in Python, use the ipfn package to rake a table to target margins.',
  },
  fixedConstants: [],
  watchOutFor: [
    'Raking matches each trait on its own, not combinations of traits. Young rural people can still be off.',
    'Very uneven weights shrink the effective sample size and widen the true margin of error. Cap or trim extreme weights.',
    'Weighting fixes who answered, not how they answered. It cannot cure leading questions.',
    'Weight on traits that relate to the answers you report. Weighting on unrelated traits only adds noise.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n = 400
young = rng.random(n) < 0.25          # sample: 25% young
urban = rng.random(n) < np.where(young, 0.55, 0.45)
satisfied = rng.random(n) < np.where(young, 0.7, 0.4)
target = {"young": 0.40, "urban": 0.60}   # population shares from a census

w = np.ones(n)
for _ in range(50):                    # rake until the margins settle
    for flag, key in ((young, "young"), (urban, "urban")):
        share = w[flag].sum() / w.sum()
        w = np.where(flag, w * target[key] / share, w * (1 - target[key]) / (1 - share))
ess = w.sum() ** 2 / (w ** 2).sum()
print(f"unweighted {satisfied.mean():.1%}, weighted {np.average(satisfied, weights=w):.1%}")
print(f"effective sample {ess:.0f} of {n}, largest weight {w.max() / w.mean():.2f}x the average")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Pew Research Center',
      question: 'How should survey data be weighted so that a sample speaks for the US adult population?',
      whatTheyDid: 'Pew compared raking, matching and propensity weighting on three large surveys of over 10,000 respondents each, fielded in June and July of 2016. It describes raking, also called iterative proportional fitting, as its standard method: the weights are adjusted until the sample shares match known population shares.',
      sourceTitle: 'How different weighting methods work',
      sourceUrl: 'https://www.pewresearch.org/methods/2018/01/26/how-different-weighting-methods-work/',
      year: 2018,
    },
  ],
  repos: [
    { fullName: 'Dirguis/ipfn', role: 'implements', module: 'ipfn' },
  ],
  sandbox: {
    prep: ['Find the population share for each trait you weight on, with the same group definitions as your survey.', 'Fill or drop blank cells in the weighting traits.', 'Merge tiny groups so every group holds at least a handful of respondents.'],
    sliderHelp: {
      n: { meaning: 'How many people answered the survey.', fromData: 'Count the rows in your survey file, not counting the header.' },
    },
    kind: 'survey-weighting', mode: 'illustrative', headline: 'weighted',
    params: [
      { key: 'n', label: 'How many respondents', min: 100, max: 2000, step: 100, default: 1000 },
      { key: 'sampleYoung', label: 'Young share in your sample (%)', min: 5, max: 80, step: 1, default: 25,
        meaning: 'The share of your respondents who are young.', fromData: 'Count the young respondents and divide by all respondents.' },
      { key: 'popYoung', label: 'Young share in the population (%)', min: 5, max: 80, step: 1, default: 40,
        meaning: 'The share of the real population that is young.', fromData: 'Look it up in a census table or in your customer file.' },
      { key: 'sampleUrban', label: 'Urban share in your sample (%)', min: 5, max: 95, step: 1, default: 50,
        meaning: 'The share of your respondents who live in urban areas.', fromData: 'Count the urban respondents and divide by all respondents.' },
      { key: 'popUrban', label: 'Urban share in the population (%)', min: 5, max: 95, step: 1, default: 60,
        meaning: 'The share of the real population that lives in urban areas.', fromData: 'Look it up in a census table or in your customer file.' },
    ],
    labels: { weighted: 'Weighted satisfied (%)', raw: 'Unweighted satisfied (%)', truth: 'Population satisfied (%)', ess: 'Effective sample size', essShare: 'Effective sample as share of rows (%)', n: 'Respondents' },
    // Illustrative: each respondent's traits and answer come from fixed uniforms; satisfaction depends on age only, so the truth is known.
    compute: (p, rng) => {
      const n = Math.round(p.n), [u1, u2, u3] = [unifPool(rng, 2000), unifPool(rng, 2000), unifPool(rng, 2000)];
      const sy = p.sampleYoung / 100, ty = p.popYoung / 100, su = p.sampleUrban / 100, tu = p.popUrban / 100;
      const young = u1.slice(0, n).map((u) => u < sy);
      const urban = u2.slice(0, n).map((u, i) => u < Math.min(1, Math.max(0, su + (young[i] ? 0.1 : -0.1 * (sy / (1 - sy))))));
      const sat: number[] = u3.slice(0, n).map((u, i) => (u < (young[i] ? YOUNG_SATISFIED : OLD_SATISFIED) ? 1 : 0));
      let w = Array<number>(n).fill(1);
      for (let it = 0; it < 50; it++) {
        for (const [flag, target] of [[young, ty], [urban, tu]] as [boolean[], number][]) {
          const tot = w.reduce((a, b) => a + b, 0), yes = w.reduce((a, b, i) => a + (flag[i] ? b : 0), 0), s = yes / tot;
          if (s <= 0 || s >= 1) continue;
          w = w.map((b, i) => (flag[i] ? (b * target) / s : (b * (1 - target)) / (1 - s)));
        }
      }
      const sw = w.reduce((a, b) => a + b, 0), ess = (sw * sw) / w.reduce((a, b) => a + b * b, 0);
      const raw = (100 * sat.reduce((a, b) => a + b, 0)) / n, weighted = (100 * w.reduce((a, b, i) => a + b * sat[i], 0)) / sw;
      const truth = 100 * (ty * YOUNG_SATISFIED + (1 - ty) * OLD_SATISFIED);
      return {
        values: { weighted, raw, truth, ess, essShare: (100 * ess) / n, n },
        chart: barsChart([['Unweighted', raw], ['Weighted', weighted], ['Population', truth]]),
      };
    },
  },
};
export default detail;
