import { signTest } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { barsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'sign-test',
  analogy: 'You flip a fair coin 20 times. If it lands heads 19 times you get suspicious. The sign test treats every before-and-after pair as a coin flip: "did it go up or down?". If nearly every pair goes the same way, the change is not luck.',
  formula: {
    latex: '\\sym{p}{p} = 2\\sum_{i=0}^{\\min(\\sym{k}{k},\\ \\sym{m}{m}-k)} \\binom{m}{i} \\left(\\tfrac{1}{2}\\right)^{m}',
    symbols: {
      p: 'The chance of a split at least this lopsided if ups and downs were equally likely',
      k: 'How many pairs went up',
      m: 'How many pairs changed at all (pairs with no change are left out)',
    },
    substituted: (o) => `k = ${tex(o.values.up, 0)}\\ \\text{up},\\ m = ${tex(o.values.up + o.values.down, 0)}\\ \\text{changed}`,
  },
  howToUse: {
    inputs: ['Two measurements on the same people or items, or any paired comparison where you can only say "better" or "worse"', 'Pairs can be lopsided, have wild values or be only ranked', 'At least about 6 pairs that changed'],
    steps: [
      'For each pair, write + if it went up, − if it went down, and drop it if there was no change.',
      'Count the pluses (k) and the pairs left (m).',
      'Ask how likely a split this lopsided is for a fair coin. That is the p-value.',
    ],
  },
  keyMetrics: [
    { name: 'Pairs up and down', range: 'whole numbers', meaning: 'The count of increases and decreases. The test only uses these two numbers.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would split the pairs this unevenly. Below 0.05 is the usual bar.' },
    { name: 'Pairs left out', range: '0 or more', meaning: 'Pairs with no change are dropped, which reduces the sample.' },
  ],
  benefits: [
    'The simplest paired test: you only need to know the direction of each change.',
    'Immune to wild values and to a lopsided shape.',
    'Works when you cannot measure the size of a change, only that one side was better.',
  ],
  interpretingResults: {
    rules: pRules(
      'the changes go one way more often than luck usually explains: the middle change is not zero',
      'no clear lean: ups and downs are about as common as heads and tails',
    ),
    answerTheQuestion: 'Yes, the changes lean one way when the p-value is small. Look at whether most pairs went up or down to see which way.',
    nextAction: 'If you also know the size of each change, the Wilcoxon signed-rank test uses that extra information and is more sensitive.',
  },
  watchOutFor: [
    'It ignores how big each change is. A huge gain and a tiny gain count the same.',
    'It has less power than the Wilcoxon signed-rank test or the paired t-test when those apply.',
    'Many no-change pairs shrink the sample a lot. Report how many were dropped.',
    'It needs the pairs to be independent of each other.',
  ],
  fitsWhen: [
    "You only know the direction of each change, or only that one side was better.",
    "Your changes are lopsided or have wild values.",
    "You want the simplest possible paired check.",
  ],
  assumptions: [
    { text: "Few pairs show no change. Pairs with no change drop out, so report how many you dropped.", check: 'not-many-zeros' },
    { text: "At least about 6 pairs changed." },
    { text: "The pairs are independent of each other." },
  ],
  alternatives: [
    { id: "wilcoxon-signed-rank", pickWhen: "When you can rank the size of each change, not just its direction." },
    { id: "paired-t-test", pickWhen: "When the changes are roughly bell-shaped and you have real measurements." },
  ],
  cues: { sql: "SELECT SUM(CASE WHEN after > before THEN 1 ELSE 0 END) AS ups, SUM(CASE WHEN after < before THEN 1 ELSE 0 END) AS downs FROM pairs;" },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
diff = rng.normal(2, 6, 25)  # after minus before, for 25 pairs
k = int((diff > 0).sum())  # pairs that went up
m = int((diff != 0).sum())  # pairs that changed at all
res = stats.binomtest(k, m, 0.5)
print(f"{k} of {m} went up, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do shoppers prefer the new packaging to the old, when each shopper only says which of the two they like better?',
      whatTheyDid: 'A brand team shows 40 shoppers both packs, records "new" or "old" for each, and uses the sign test to check whether the split is more lopsided than a coin flip.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.descriptivestats.sign_test' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.binomtest' },
  ],
  sandbox: {
    prep: ["Match each row to one person or item and drop rows missing either value.", "Mark each pair as up, down or no change.", "Set aside the no-change pairs and count how many you set aside."],
    kind: 'sign-test', mode: 'real', headline: 'p',
    params: [
      { key: 'shift', label: 'Typical change (after − before)', min: 0, max: 10, step: 0.5, default: 3, meaning: "The typical change from the first to the second reading.", fromData: "The median of the after-minus-before column." },
      { key: 'sd', label: 'Spread of the changes', min: 1, max: 15, step: 0.5, default: 6, meaning: "How much the changes vary from pair to pair.", fromData: "The standard deviation of the after-minus-before column." },
      { key: 'n', label: 'Number of pairs', min: 3, max: 60, step: 1, default: 20, meaning: "How many pairs you measured.", fromData: "Count the rows with both a before and an after value." },
      { key: 'unchanged', label: 'Share of pairs with no change', min: 0, max: 0.6, step: 0.05, default: 0.1, meaning: "The share of pairs that did not change at all.", fromData: "Pairs with after equal to before, divided by all pairs." },
    ],
    labels: { p: 'p-value', up: 'Pairs up', down: 'Pairs down', same: 'No change' },
    compute: (p, rng) => {
      const d = take(pools(rng, 1)[0], p.n, p.shift, p.sd).map(Math.round);
      for (let i = 0; i < Math.round(p.unchanged * d.length); i++) d[i] = 0;
      const up = d.filter((v) => v > 0).length, down = d.filter((v) => v < 0).length;
      return { values: { p: signTest(up, up + down).p, up, down, same: d.length - up - down }, chart: barsChart([['Up', up], ['Down', down], ['No change', d.length - up - down]]) };
    },
  },
};
export default detail;
