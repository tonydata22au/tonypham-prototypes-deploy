import { wilcoxonSignedRank } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'wilcoxon-signed-rank',
  analogy: 'Ten people try a new diet. You list how much each person changed, then sort the changes from smallest to largest, ignoring up or down. Now add up the places held by the gains and the places held by the losses. If the gains hold nearly all the high places, the diet probably does something.',
  formula: {
    latex: '\\sym{t}{T} = \\min\\left(\\sym{wp}{W^{+}},\\ \\sym{wm}{W^{-}}\\right)',
    symbols: {
      t: 'The test score: the smaller of the two rank totals. A very small T means the changes lean strongly one way',
      wp: 'The total of the place numbers of the changes that went up',
      wm: 'The total of the place numbers of the changes that went down',
    },
    substituted: (o) => `T = ${tex(o.values.t, 1)}\\ \\text{from}\\ ${tex(o.values.n, 0)}\\ \\text{non-zero changes}`,
  },
  howToUse: {
    inputs: ['Two columns measured on the same people or items, such as before and after', 'The change for each pair, which can be lopsided or have wild values', 'At least about 6 pairs that actually changed'],
    steps: [
      'Subtract before from after for each pair. Drop pairs with no change.',
      'Rank the changes by size, ignoring the sign. Tied sizes share the average place.',
      'Add the places of the increases and of the decreases. T is the smaller total; a small T gives a small p-value.',
    ],
  },
  keyMetrics: [
    { name: 'T', range: '0 up to about half of n(n+1)/2', meaning: 'The smaller rank total. Near 0 means almost all changes went one way.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a T this small. Below 0.05 is the usual bar.' },
    { name: 'Pairs used', range: '0 to the number of pairs', meaning: 'Pairs with no change are dropped, so this can be smaller than your sample.' },
  ],
  benefits: [
    'The paired answer when changes are lopsided or have wild values and the paired t-test would be shaky.',
    'Uses the size of each change as well as its direction, so it is stronger than the sign test.',
    'A single huge change moves only one place number.',
  ],
  interpretingResults: {
    rules: pRules(
      'the changes lean one way by more than luck usually explains: values shifted between the two measurements',
      'no clear shift: the ups and downs are about what luck produces',
    ),
    answerTheQuestion: 'Yes, there was a shift when the p-value is small. Check the sign of the typical change to see whether it was up or down.',
    nextAction: 'Report the median change next to the p-value. If the changes are roughly bell-shaped, the paired t-test gives the same answer with an average.',
  },
  watchOutFor: [
    'It assumes the changes are spread evenly around their middle. Strongly one-sided changes can mislead it.',
    'Pairs with a change of exactly zero are dropped, which shrinks your sample.',
    'It tests a shift in the middle of the changes, not the average change.',
    'For fewer than about 10 non-zero pairs, use the exact version of the p-value.',
  ],
  fitsWhen: [
    "Your paired changes are lopsided or have wild values.",
    "The paired t-test would be shaky on your data.",
    "You want to use the size of each change, not just its direction.",
  ],
  assumptions: [
    { text: "Few pairs show a change of exactly zero. Zero-change pairs are dropped, which shrinks the sample.", check: 'not-many-zeros' },
    { text: "At least about 6 pairs actually changed; with fewer than about 10 use the exact version." },
    { text: "Changes spread fairly evenly around their middle. Strongly one-sided changes can mislead." },
    { text: "Each row is the same person or item in both columns." },
  ],
  alternatives: [
    { id: "paired-t-test", pickWhen: "When the changes are roughly bell-shaped with no wild values." },
    { id: "sign-test", pickWhen: "When you only know whether each person went up or down." },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
before = rng.normal(50, 10, 18)
after = before + rng.normal(3, 5, 18)
res = stats.wilcoxon(after - before)
print(f"T = {res.statistic:.1f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Did a training course change how long agents take to close a ticket, when a few tickets take far longer than the rest?',
      whatTheyDid: 'A team measures the same agents before and after the course and runs the Wilcoxon signed-rank test on the change in minutes per ticket.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.wilcoxon' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.wilcoxon' },
  ],
  sandbox: {
    prep: ["Match each row to one person or item and drop rows missing either value.", "Add a column holding after minus before for every row.", "Count how many rows have a change of exactly zero."],
    kind: 'wilcoxon', mode: 'real', headline: 'p',
    params: [
      { key: 'shift', label: 'Typical change (after − before)', min: 0, max: 10, step: 0.5, default: 3, meaning: "The typical change from the first to the second reading.", fromData: "The median of the after-minus-before column." },
      { key: 'sd', label: 'Spread of the changes', min: 1, max: 15, step: 0.5, default: 6, meaning: "How much the changes vary from pair to pair.", fromData: "The standard deviation of the after-minus-before column." },
      { key: 'n', label: 'Number of pairs', min: 3, max: 60, step: 1, default: 16, meaning: "How many pairs you measured.", fromData: "Count the rows with both a before and an after value." },
      { key: 'extremes', label: 'Wild changes added', min: 0, max: 4, step: 1, default: 1, meaning: "How many wild changes are added.", fromData: "Count changes far from the rest, for example beyond 1.5 times the IQR." },
    ],
    labels: { p: 'p-value', t: 'T', n: 'Pairs used' },
    compute: (p, rng) => {
      const d = take(pools(rng, 1)[0], p.n, p.shift, p.sd).map(Math.round); // whole numbers, so ties and no-change pairs happen as in real data
      for (let i = 0; i < Math.min(Math.round(p.extremes), d.length); i++) d[i] = Math.round(p.shift + 8 * p.sd);
      const r = wilcoxonSignedRank(d);
      return { values: { p: r.p, t: r.t, n: r.n }, chart: groupsChart([['Change per pair', d]]) };
    },
  },
};
export default detail;
