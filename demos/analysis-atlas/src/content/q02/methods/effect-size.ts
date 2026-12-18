import { effectSize } from '../../../lib/stats/rb2';
import type { MethodDetail } from '../../types';
import { groupsChart, pools, take, tex } from '../sim';

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

const detail: MethodDetail = {
  id: 'effect-size',
  analogy: 'Two runners finish 3 seconds apart. In a 100-metre sprint that is a huge gap. In a marathon it is nothing. The seconds alone do not tell you whether the gap matters: you need to compare it with how much runners normally differ from each other. Effect size does exactly that. It measures the gap in units of the usual spread.',
  formula: {
    latex: '\\sym{d}{d} = \\dfrac{\\sym{mB}{\\bar{x}_B} - \\sym{mA}{\\bar{x}_A}}{\\sym{sp}{s_p}}, \\quad s_p = \\sqrt{\\dfrac{(\\sym{nA}{n_A} - 1)\\,\\sym{sA}{s_A}^2 + (\\sym{nB}{n_B} - 1)\\,\\sym{sB}{s_B}^2}{n_A + n_B - 2}}, \\quad \\sym{g}{g} = \\sym{J}{J}\\,d',
    symbols: {
      d: 'Cohen\'s d: the gap between the two averages, counted in units of the usual spread. It is negative when group B is lower than group A',
      mB: 'The average of group B',
      mA: 'The average of group A',
      sp: 'The spread of the numbers inside the groups, pooled from both groups',
      nA: 'How many rows are in group A',
      sA: 'The spread of the numbers in group A',
      nB: 'How many rows are in group B',
      sB: 'The spread of the numbers in group B',
      g: 'Hedges\' g: Cohen\'s d shrunk a little to correct for small samples',
      J: 'The small-sample shrink factor. It is a little below 1 for small groups and close to 1 for large ones',
    },
    substituted: (o) => `d = ${tex(o.values.d)}\\ (\\bar{x}_B - \\bar{x}_A = ${tex(o.values.gap)}), \\quad g = ${tex(o.values.J, 3)} \\times ${tex(o.values.d)} = ${tex(o.values.g)}`,
  },
  howToUse: {
    inputs: ['A number column (such as order value or time on page)', 'A column that puts each row in group A or group B'],
    steps: [
      'Work out the average and the spread of the number in each group.',
      'Pool the two spreads into one, giving the bigger group more weight.',
      'Divide the gap between the averages by the pooled spread. That is d. Apply the small-sample shrink for g.',
      'Report d or g next to the gap in real units, such as "5 euros higher (d = 0.4)".',
    ],
  },
  keyMetrics: [
    { name: "Cohen's d", range: 'any number, negative when B is lower than A', meaning: 'The gap in units of spread. Zero means no gap. The sign shows direction and the size shows how big the gap is.' },
    { name: "Hedges' g", range: 'same as d, slightly closer to zero', meaning: 'Cohen\'s d with a small-sample correction. Use it when your groups are small.' },
    { name: 'Gap in real units', range: 'any number, negative when B is lower than A', meaning: 'The plain difference of averages. Report it beside d so readers can see both the raw gap and the scaled one.' },
  ],
  benefits: [
    'Says how big a gap is, not only whether it is real. A tiny gap can be real in a huge sample.',
    'Puts different measures on one scale, so you can compare a gap in euros with a gap in minutes.',
    'Is not changed by the sample size, so it is a fair way to plan the next test.',
    'Is quick to compute from the numbers you already have for a t-test.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, the gap is 0.8 spreads or more in either direction', metric: 'd', op: 'abs-gte', value: 0.8, means: 'a large gap: the two groups still overlap a fair amount (about two thirds at 0.8), but the typical person in one sits clearly apart from the typical person in the other' },
      { when: 'as a rough guide, the gap is 0.5 to 0.8 spreads in either direction', metric: 'd', op: 'abs-gte', value: 0.5, means: 'a medium gap: as a rough guide, one you might notice by eye in a chart' },
      { when: 'as a rough guide, the gap is 0.2 to 0.5 spreads in either direction', metric: 'd', op: 'abs-gte', value: 0.2, means: 'a small gap: real in a large sample, but many people in the two groups look alike' },
      { when: 'as a rough guide, the gap is under 0.2 spreads in either direction', metric: 'd', op: 'abs-lt', value: 0.2, means: 'a tiny gap: the groups look almost the same, even if a test calls it real' },
    ],
    answerTheQuestion: 'The gap between the groups equals this many spreads. The labels small, medium and large (0.2, 0.5 and 0.8) are conventions from Cohen, who said himself they are only rough guides, so judge the gap against what matters in your business.',
    nextAction: 'Report d or g with the gap in real units. Then ask whether a gap of that size is worth acting on: a small gap on a very valuable number can still pay off.',
  },
  watchOutFor: [
    'The 0.2, 0.5 and 0.8 labels are a rule of thumb, not a law. A "small" effect on revenue can be worth a lot, and a "large" one on a vanity number worth nothing.',
    'The sign depends on which group you call A. Say which way you subtracted, and read the size without the sign when direction does not matter.',
    'Extreme values inflate the spread and shrink d. Check for outliers before you trust it.',
    'The formula pools the spreads, so it assumes both groups have a similar spread. If one group is far more spread out, d can mislead.',
  ],
  fitsWhen: [
    'You compare a number between two groups and want to know how big the gap is.',
    'You want to put gaps in different units on one scale.',
    'You are planning a follow-up test and need to guess the size of the gap.',
  ],
  assumptions: [
    { text: 'You have at least 10 rows in each group. With fewer, d jumps around too much to read.', check: 'min-rows-per-group' },
    { text: 'The number is on a true scale with equal steps, such as money, time or weight.', check: 'interval-scale' },
    { text: 'Both groups have a similar spread, and neither has a few extreme values that dominate it.' },
  ],
  alternatives: [
    { id: 'two-sample-t-test', pickWhen: 'When you want to know whether the gap is real, not only how big it is. Report both.' },
    { id: 'mann-whitney-u-test', pickWhen: 'When the numbers are very skewed or have extreme values, and you want a method that ignores them.' },
  ],
  cues: { tool: 'Excel or Sheets: =(AVERAGE(B)-AVERAGE(A))/SQRT(((COUNT(A)-1)*VAR.S(A)+(COUNT(B)-1)*VAR.S(B))/(COUNT(A)+COUNT(B)-2)) gives Cohen\'s d.' },
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
a = rng.normal(50, 10, 30)               # group A
b = rng.normal(55, 10, 30)               # group B, 5 higher on average

n1, n2 = len(a), len(b)
sp = np.sqrt(((n1 - 1) * a.var(ddof=1) + (n2 - 1) * b.var(ddof=1)) / (n1 + n2 - 2))
d = (b.mean() - a.mean()) / sp           # negative when B is lower than A
g = d * (1 - 3 / (4 * (n1 + n2) - 9))    # Hedges' g, the small-sample correction
print(f"gap = {b.mean() - a.mean():.2f}, d = {d:.2f}, g = {g:.2f}")
# pingouin.compute_effsize(a, b, eftype="hedges") gives the same size with the opposite sign
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A checkout redesign raised the average order by 1.20 euros, and the test said the gap is real. Is it big?',
      whatTheyDid: 'They divided the 1.20 euro gap by the usual spread of order values (about 30 euros). The effect size was about 0.04, a tiny gap, so they weighed it against the cost of the rollout.',
    },
    {
      kind: 'typical',
      question: 'Customers on a new support plan rate their experience higher than customers on the old plan. How much higher?',
      whatTheyDid: 'They reported the gap in rating points and as Hedges\' g, because each plan group had only 15 customers. The correction kept the small sample from overstating the gap.',
    },
  ],
  repos: [
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.compute_effsize (eftype="cohen" or "hedges")' },
  ],
  sandbox: {
    prep: ['Put the number in one column and the group label (A or B) in another.', 'Count the rows in each group.', 'Decide which group is A and which is B before you look at the gap, so the sign means the same thing each time.'],
    kind: 'effect-size', mode: 'real', headline: 'd',
    params: [
      { key: 'nA', label: 'Rows in group A', min: 10, max: 100, step: 5, default: 30, meaning: 'How many rows are in group A.', fromData: 'The number of rows with the group label A.' },
      { key: 'nB', label: 'Rows in group B', min: 10, max: 100, step: 5, default: 30, meaning: 'How many rows are in group B.', fromData: 'The number of rows with the group label B.' },
      { key: 'gap', label: 'True gap, B minus A', min: -20, max: 20, step: 1, default: 5, meaning: 'How much higher group B is than group A on average. Negative means B is lower.', fromData: 'The average of the numbers column in group B minus the average in group A.' },
      { key: 'spread', label: 'Usual spread inside each group', min: 5, max: 30, step: 1, default: 10, meaning: 'How far the numbers in a group usually sit from their group average.', fromData: 'The standard deviation of the number column, worked out for each group.' },
    ],
    labels: { d: "Cohen's d", g: "Hedges' g", gap: 'Gap of averages (B minus A)', J: 'Small-sample shrink factor' },
    compute: (p, rng) => {
      const [za, zb] = pools(rng, 2), a = take(za, p.nA, 50, p.spread), b = take(zb, p.nB, 50 + p.gap, p.spread);
      const e = effectSize(a, b);
      return {
        values: { d: e.d, g: e.g, gap: mean(b) - mean(a), J: 1 - 3 / (4 * (a.length + b.length) - 9) },
        chart: groupsChart([['Group A', a], ['Group B', b]]),
      };
    },
  },
};
export default detail;
