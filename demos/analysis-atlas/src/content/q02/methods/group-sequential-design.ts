import type { MethodDetail } from '../../types';
import { normPool, tex } from '../sim';

/** Stopping lines for a two-sided 5% test with K equally spaced looks. Pocock: one flat line. O'Brien-Fleming: strict early, relaxed late. */
const POCOCK: Record<number, number> = { 2: 2.178, 3: 2.289, 4: 2.361, 5: 2.413 };
const OBRIEN_FLEMING: Record<number, number> = { 2: 1.977, 3: 2.004, 4: 2.024, 5: 2.04 };

const detail: MethodDetail = {
  id: 'group-sequential-design',
  analogy: 'A drug trial is planned with four check-ups. At each one, a safety board may stop the trial early if the drug is clearly working. If the board used the usual 1.96 bar at every check-up, it would stop for luck far too often. So it sets a tougher bar for each check-up, sized so that over all four the chance of a false "it works" stays at 5%. That plan of looks and bars is a group sequential design.',
  formula: {
    latex: '\\begin{aligned} \\sym{z}{Z_k} &= \\dfrac{\\text{effect seen so far}}{\\text{its error bar}} \\\\ \\text{stop at look } k \\text{ if } |Z_k| &\\ge \\sym{c}{c_k} \\end{aligned}',
    symbols: {
      z: 'The usual test score, worked out from the data seen up to look k',
      c: 'The stopping bar for look k. Pocock keeps it flat. O\'Brien-Fleming starts high and falls toward the usual 1.96',
    },
    substituted: (o) => `Z = ${tex(o.values.finalZ)}\\ \\text{at the last look},\\ \\ \\text{stopped at look } ${tex(o.values.stopLook, 0)}`,
  },
  howToUse: {
    inputs: ['The number of looks you plan, and roughly when they happen (equal steps is simplest)', 'The false-alarm level for the whole trial (usually 5%)', 'A choice of stopping style: flat (Pocock) or strict-early (O\'Brien-Fleming)'],
    steps: [
      'Before the test starts, choose the number of looks and the style. A design tool turns that into one stopping bar per look.',
      'At each look, compute the usual test score from all the data so far.',
      'If the score beats that look\'s bar, stop and report. If not, carry on to the next look. At the last look, use that look\'s bar to decide.',
    ],
  },
  keyMetrics: [
    { name: 'Stopping bar per look', range: 'about 1.96 to 5', meaning: 'The test score you must beat at each look. Early bars are higher in the strict-early style.' },
    { name: 'Overall false-alarm rate', range: '5% by design', meaning: 'The chance of a false "it works" over all the looks together.' },
    { name: 'Expected sample size', range: 'below a fixed-size test when the effect is real', meaning: 'How many people you use on average. Early stopping saves people when the effect is big.' },
  ],
  benefits: [
    'Allows early stopping for strong results while keeping false alarms at the level you chose.',
    'Saves time and people when the effect is large.',
    'Fits data that arrives in batches (days or weeks), which is how most platforms deliver it.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the score crossed the bar at a planned look', metric: 'crossed', op: 'gte', value: 1, means: 'the score crossed the stopping bar: stop and report a real effect' },
      { when: 'the score stayed under every bar', metric: 'crossed', op: 'lt', value: 1, means: 'no look beat its bar: there is no clear effect, and the test can run to the end' },
    ],
    answerTheQuestion: 'Yes, there is a real effect if the score beat the bar at any planned look. The bar is the whole point: use the planned bar, not 1.96.',
    nextAction: 'If a look crosses its bar, stop and report. Otherwise carry on to the next look. Adjust the estimate for the early stop if you report the effect size.',
  },
  watchOutFor: [
    'Looks must be planned before the test. Adding extra looks or changing the bars after seeing the data breaks the 5% guarantee.',
    'The effect size at an early stop tends to be too big. Correct for it or report it with care.',
    'Strict early bars make an early stop rare. A flat design stops sooner but gives up some power at the end.',
    'If looks are unequally spaced or happen at unplanned times, you need a spending-function design, not a fixed table.',
  ],
  fitsWhen: [
    "You want to stop for strong results while keeping false alarms at your chosen level.",
    "Your data arrives in batches, such as days or weeks.",
    "You want to save time and people when the effect is large.",
  ],
  assumptions: [
    { text: "You plan the number and timing of looks before the test starts." },
    { text: "Looks are about equally spaced. Unequal or unplanned looks need a spending-function design." },
    { text: "You accept that an effect measured at an early stop tends to look too big." },
  ],
  alternatives: [
    { id: "always-valid-p-values", pickWhen: "When you cannot plan the looks and want to check at any moment." },
    { id: "sprt", pickWhen: "When results arrive one person at a time and you test one rate against another." },
  ],
  fixedConstants: [
    {
      key: "z196",
      value: "1.96",
      kind: "convention",
      promise: "Explain why the usual 1.96 bar is too easy to pass when you look more than once.",
      whatItIs: "If you test once, a result counts as clear when its test score passes 1.96 in either direction. That number cuts off the middle 95% of the bell curve, so luck alone crosses it 5% of the time. Each extra look gives luck another chance, so the early bars must rise.",
      appliesWhen: ["Do you test once, with the sample size fixed in advance?", "Is your test score roughly bell-shaped, as it is with large samples?", "Do you want a 5% false-alarm rate with a two-sided test?"],
      example: "With four equal looks and a bar of 1.96 at each, luck alone triggers a false stop far more often than the 5% you planned for.",
      takeaway: "When you look more than once, do not use 1.96 at each look. Use the planned bar for each look, so the total false-alarm chance stays at 5%. For 90% or 99% confidence, the single-look number changes too.",
      sourceUrl: "https://en.wikipedia.org/wiki/97.5th_percentile_point",
    },
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
K, sims = 4, 200_000
steps = rng.standard_normal((sims, K))                      # no real effect: each batch adds noise
z = np.cumsum(steps, axis=1) / np.sqrt(np.arange(1, K + 1))  # test score at each look
pocock = np.quantile(np.abs(z).max(axis=1), 0.95)            # one flat bar for all looks
obf = np.quantile((np.abs(z) * np.sqrt(np.arange(1, K + 1) / K)).max(axis=1), 0.95)  # strict early, relaxed late
print(f"Pocock bar: {pocock:.2f} at every look")
print("O'Brien-Fleming bars:", np.round(obf * np.sqrt(K / np.arange(1, K + 1)), 2).tolist())
print("false-alarm rate with the usual 1.96 bar at every look:", round(float((np.abs(z) > 1.96).any(axis=1).mean()), 3))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Spotify', year: 2023,
      question: 'How can an experimentation platform let teams check results while the test runs, without inflating false alarms?',
      whatTheyDid: 'Spotify\'s engineering blog says its Experimentation Platform uses group sequential tests, with alpha spending as proposed by Lan and DeMets (1983). It chose them because they were designed for medical studies where data arrives in batches, much like its data infrastructure.',
      sourceTitle: 'Choosing a Sequential Testing Framework: Comparisons and Discussions (Spotify Engineering, 2023)',
      sourceUrl: 'https://engineering.atspotify.com/2023/03/choosing-sequential-testing-framework-comparisons-and-discussions',
    },
  ],
  repos: [
    { fullName: 'keaven/gsDesign', role: 'implements', module: 'gsDesign::gsDesign' },
    { fullName: 'spotify/confidence', role: 'implements', module: 'spotify_confidence.analysis.frequentist.sequential_bound_solver' },
  ],
  sandbox: {
    prep: ["Decide the number of looks and the dates of each before the test starts.", "Write down the false-alarm level for the whole test, such as 5%.", "Choose a flat style or a strict-early style for the stopping bars."],
    kind: 'group-sequential-design', mode: 'illustrative', headline: 'stopLook',
    params: [
      { key: 'looks', label: 'Number of planned looks', min: 2, max: 5, step: 1, default: 4, meaning: "How many planned looks you take at the data.", fromData: "Count the planned review dates in your test plan." },
      { key: 'effect', label: 'How strong the real effect is', min: 0, max: 4, step: 0.5, default: 2.5, meaning: "How strong the real effect is, in standard errors.", fromData: "Use the column of past test results: take each gap between groups and divide by its error bar." },
      { key: 'style', label: 'Style (0 = flat, 1 = strict early)', min: 0, max: 1, step: 1, default: 1, meaning: "Whether the stopping bar is flat or strict early.", fromData: 'Count the planned looks at your result column; pick the style before the test starts.' },
      { key: 'wobble', label: 'How noisy the data is', min: 0, max: 2, step: 0.5, default: 1, meaning: "How much results bounce between looks.", fromData: "The spread of daily or weekly results in your past data." },
    ],
    labels: { stopLook: 'Stopped at look (0 = never)', crossed: 'Crossed the bar (1 = yes)', finalZ: 'Score at the last look' },
    compute: (p, rng) => {
      const g = normPool(rng, 5), K = Math.round(p.looks), flat = Math.round(p.style) === 0;
      let walk = 0;
      const bar = (k: number) => (flat ? POCOCK[K] : OBRIEN_FLEMING[K] * Math.sqrt(K / k));
      const looks = Array.from({ length: K }, (_, i) => {
        const k = i + 1, t = k / K;
        walk += (p.wobble * g[i]) / Math.sqrt(K);
        return { k, z: (p.effect * t + walk) / Math.sqrt(t), bar: bar(k) };
      });
      const stop = looks.find((l) => Math.abs(l.z) >= l.bar);
      return {
        values: { stopLook: stop?.k ?? 0, crossed: stop ? 1 : 0, finalZ: looks[K - 1].z },
        chart: { type: 'line', marker: stop?.k, series: [
          { label: 'Score at each look', points: looks.map((l): [number, number] => [l.k, l.z]) },
          { label: 'Stopping bar', points: looks.map((l): [number, number] => [l.k, l.bar]) },
        ] },
      };
    },
  },
};
export default detail;
