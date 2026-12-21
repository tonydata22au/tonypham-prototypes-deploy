import type { MethodDetail } from '../../types';
import { closerRules } from '../sim';

const detail: MethodDetail = {
  id: 'staggered-did',
  analogy: 'A chain opens self-checkout in a few stores each month. Comparing a store that got it in March with a store that got it in January mixes an old, mature effect into the comparison. This method only ever compares a store with stores that have not got it yet, or never will.',
  formula: {
    latex: '\\sym{att}{ATT(g,t)} = E[\\,Y_t - Y_{g-1} \\mid \\sym{g}{G=g}\\,] - E[\\,Y_t - Y_{g-1} \\mid \\sym{c}{\\text{not yet treated}}\\,]',
    symbols: {
      att: 'The effect at time t for the group that got the change at time g',
      g: 'The group of places that got the change at time g',
      c: 'Places that had not yet got the change at time t',
    },
  },
  howToUse: {
    inputs: ['A table of one result for each place and period', 'The date each place got the change (blank for never)', 'Places that never got it, or were last to get it, to serve as the comparison'],
    steps: [
      'For each start date and each later period, compare the group\'s change since the period before it started with the change in places not yet treated.',
      'Plot each group-and-period effect, and check the periods before the start are flat.',
      'Average the effects into one number, or by time since the start, and read it with its error range.',
    ],
  },
  keyMetrics: [
    { name: 'Average effect', range: 'any number, in the units of your result', meaning: 'The average of all group-and-period effects across everyone who got the change.' },
    { name: 'Effect by time since start', range: 'one number for each period after the start', meaning: 'Shows whether the effect builds, fades or holds.' },
    { name: 'Before-start effects', range: 'should sit near 0', meaning: 'A check that the comparison groups were moving in step beforehand.' },
  ],
  benefits: [
    'Gives a trustworthy answer when a change rolls out in waves, where the classic regression can even get the sign wrong.',
    'Shows how the effect differs by start date and by time since the start.',
    'Never uses places that already got the change as the comparison.',
  ],
  interpretingResults: {
    rules: closerRules(
      'the wave-by-wave comparison lands closer to the truth than the classic regression, which mixes in old effects',
      'the classic regression lands closer here: effects were steady, so mixing them did little harm',
      'both land about equally close: the effect was steady, so the classic regression is fine'),
    answerTheQuestion: 'Yes, the change likely moved the numbers if the average effect is clearly away from 0 and the periods before each start are flat.',
    nextAction: 'Plot the effects by time since the start. If the pre-start periods are not flat, rethink the comparison groups before you trust the average.',
  },
  watchOutFor: [
    'Effects that grow over time are exactly where the classic regression goes wrong, so this method matters most there.',
    'You need places that have not yet got the change, or never do. If everyone gets it, the last wave has no comparison.',
    'Parallel trends still apply: not-yet-treated places must have moved like the treated ones would have.',
    'Many tiny groups give noisy effects. Group the start dates into bigger waves.',
  ],
  fitsWhen: ["The change rolled out to different places on different dates.","The effect grows or fades over time.","You want the effect split by start date and time since the start."],
  assumptions: [
    {text: "Places not yet changed would have moved like the changed places did without the change."},
    {text: "Some places never get the change, or the last wave gives a comparison."},
    {text: "Each place and period appears once.", check: "no-duplicates"},
    {text: "The result is a number you can average, such as sales.", check: "interval-scale"},
  ],
  alternatives: [
    { id: "difference-in-differences", pickWhen: "When everyone changed on the same date and a plain comparison is enough." },
    { id: "event-study", pickWhen: "When you want the path of the effect and the dates do not differ much." },
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
T, per = 14, 20                                # 14 periods, 20 places per group
starts = [5, 8, 11, None]                      # three waves and a never-treated group
Y, group = [], []
for g in starts:
    for _ in range(per):
        y = rng.normal(0, 1) + 0.2 * np.arange(T) + rng.normal(0, 1, T)
        if g is not None:
            y = y + np.where(np.arange(T) >= g, 2 + 0.5 * (np.arange(T) - g), 0)
        Y.append(y); group.append(-1 if g is None else g)
Y, group = np.array(Y), np.array(group)

# ATT(g, t): the group's change since period g-1, minus the never-treated change over the same stretch.
effects = []
for g in [5, 8, 11]:
    for t in range(g, T):
        treated = (Y[group == g, t] - Y[group == g, g - 1]).mean()
        control = (Y[group == -1, t] - Y[group == -1, g - 1]).mean()
        effects.append(treated - control)
print(f"average effect = {np.mean(effects):.2f}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Callaway and Sant\'Anna (academic study)', year: 2018,
      question: 'Did raising the minimum wage reduce teen employment when states raised it in different years?',
      whatTheyDid: 'The authors built a difference-in-differences method for treatment that starts at different times in different groups. They applied it to the effect of the minimum wage on teen employment from 2001 to 2007.',
      sourceTitle: 'Difference-in-Differences with Multiple Time Periods (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1803.09015',
    },
    {
      kind: 'typical',
      question: 'Did a new in-app checkout raise orders when it rolled out to countries one wave at a time?',
      whatTheyDid: 'An analyst compares each wave of countries with countries that had not yet got it, for every month after launch, then averages those effects and plots them by months since launch.',
    },
  ],
  repos: [
    { fullName: 'bcallaway11/did', role: 'implements', module: 'did::att_gt (R)' },
    { fullName: 'd2cml-ai/csdid', role: 'implements', module: 'csdid.ATTgt (Python)' },
  ],
  keyPaper: {
    title: 'Difference-in-Differences with Multiple Time Periods',
    authors: 'Brantly Callaway et al.',
    year: 2018,
    url: 'https://arxiv.org/abs/1803.09015',
  },
  sandbox: {
    kind: 'staggered-did', mode: 'illustrative', headline: 'staggered',
    prep: ["Record each place start date, and leave it blank if it never started.","Make one row per place and period with the result.","Group very small start dates into bigger waves."],
    params: [
      { key: 'effect', label: 'Effect on the first day', min: -5, max: 10, step: 0.5, default: 2, meaning: "The lift in the first period after the change starts.", fromData: 'Use the result column and start-date column: compare each place just after its start date with just before.' },
      { key: 'growth', label: 'Growth of the effect over time', min: -1, max: 2, step: 0.1, default: 0.5, meaning: "How much the effect grows each period after the start.", fromData: "Change in the lift from one period to the next after a place start date." },
      { key: 'noise', label: "Swings from period to period", min: 0, max: 4, step: 0.25, default: 1, meaning: "Swings in each place from one period to the next", fromData: "Spread of a place result around its own average across periods." },
      { key: 'waves', label: 'Number of start dates', min: 2, max: 5, step: 1, default: 3, meaning: "How many different start dates the rollout has.", fromData: "Count of distinct start dates in your start-date column." },
      { key: 'size', label: 'Places per group', min: 3, max: 30, step: 1, default: 12, meaning: "How many places start on each date.", fromData: "Count of places per value of your start-date column." },
    ],
    labels: { staggered: 'wave-by-wave effect', classic: 'Classic regression', truth: 'Planted average effect', closer: 'Closer to truth than classic' },
    compute: (p, rng) => {
      const W = Math.round(p.waves), per = Math.round(p.size), T = 2 * W + 4;
      const starts = Array.from({ length: W }, (_, i) => 2 + 2 * i);
      const grp = [...starts, -1]; // -1 = never treated
      const units: { g: number; y: number[] }[] = [];
      for (const g of grp) for (let i = 0; i < per; i++) {
        const fe = rng.normal();
        units.push({ g, y: Array.from({ length: T }, (_, t) => fe + 0.2 * t + p.noise * rng.normal() + (g >= 0 && t >= g ? p.effect + p.growth * (t - g) : 0)) });
      }
      const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
      const avg = (g: number, t: number, base: number) => mean(units.filter((u) => u.g === g).map((u) => u.y[t] - u.y[base]));
      const effs: number[] = [], truths: number[] = [];
      for (const g of starts) for (let t = g; t < T; t++) { effs.push(avg(g, t, g - 1) - avg(-1, t, g - 1)); truths.push(p.effect + p.growth * (t - g)); }
      const staggered = mean(effs), truth = mean(truths);
      // Classic two-way regression on a balanced panel: demean the treatment dummy and the result by place and by period.
      const N = units.length, D = units.map((u) => Array.from({ length: T }, (_, t) => (u.g >= 0 && t >= u.g ? 1 : 0)));
      const twoWay = (m: number[][]) => {
        const rm = m.map((r) => mean(r)), cm = Array.from({ length: T }, (_, t) => mean(m.map((r) => r[t]))), gm = mean(rm);
        return m.map((r, i) => r.map((v, t) => v - rm[i] - cm[t] + gm));
      };
      const dd = twoWay(D), yy = twoWay(units.map((u) => u.y));
      let num = 0, den = 0;
      for (let i = 0; i < N; i++) for (let t = 0; t < T; t++) { num += dd[i][t] * yy[i][t]; den += dd[i][t] ** 2; }
      const classic = den > 1e-9 ? num / den : NaN;
      return { values: { staggered, classic, truth, closer: Math.abs(classic - truth) - Math.abs(staggered - truth) }, chart: { type: 'bars', bars: [{ label: 'Planted', value: truth }, { label: 'Classic', value: classic }, { label: 'Wave by wave', value: staggered }] } };
    },
  },
};
export default detail;
