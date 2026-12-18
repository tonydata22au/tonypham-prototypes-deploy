import { pointBiserial } from '../../../lib/stats/association';
import type { MethodDetail } from '../../types';
import { tex } from '../scatter';

const detail: MethodDetail = {
  id: 'point-biserial',
  analogy: 'Split people into "renewed" and "left", then compare their average spend. Point-biserial turns that gap into a score from −1 to +1, scaled by how much spend varies. A big gap and a small spread give a score near 1.',
  formula: {
    latex: '\\sym{r}{r_{pb}} = \\dfrac{\\sym{M1}{M_1} - \\sym{M0}{M_0}}{\\sym{s}{s_n}} \\sqrt{\\dfrac{\\sym{n1}{n_1}\\,\\sym{n0}{n_0}}{\\sym{n}{n}^2}}',
    symbols: {
      r: 'The point-biserial score, from −1 to +1',
      M1: 'The average number for the "yes" group (coded 1)',
      M0: 'The average number for the "no" group (coded 0)',
      s: 'The spread of the number across everyone, groups mixed',
      n1: 'How many people are in the "yes" group',
      n0: 'How many people are in the "no" group',
      n: 'The total number of people',
    },
    substituted: (o) => `r_{pb} = \\dfrac{${tex(o.values.mean1, 1)} - ${tex(o.values.mean0, 1)}}{${tex(o.values.sd, 1)}} \\sqrt{\\dfrac{${tex(o.values.n1, 0)} \\times ${tex(o.values.n0, 0)}}{${tex(o.values.n, 0)}^2}} = ${tex(o.values.r)}`,
  },
  howToUse: {
    inputs: ['One column of numbers, such as spend or score', 'One yes-or-no column, coded 1 and 0, such as renewed or not', 'At least a handful of people in each group'],
    steps: [
      'Code the yes-or-no column as 1 and 0.',
      'Work out the average of the number column in each group, and its spread across everyone.',
      'Plug the gap between the averages, the spread and the group sizes into the formula. The result is the same as Pearson\'s r between the two columns.',
      'Read the sign for direction and the size for strength, then check the p-value.',
    ],
  },
  keyMetrics: [
    { name: 'r (point-biserial)', range: '−1 to +1', meaning: '+1 means every "yes" has a higher number than every "no", −1 the reverse, 0 means the groups look alike.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often pure chance would give an r this far from 0. Below 0.05 is the usual bar.' },
    { name: 'Gap in averages', range: 'any', meaning: 'The plain-number size of the difference. Always look at it next to r, because r alone hides the size.' },
  ],
  benefits: [
    'Answers "does this number go with a yes-or-no outcome?" in one score.',
    'It is just Pearson\'s r with a 0/1 column, so any stats tool already has it.',
    'The sign tells you which group has the higher numbers.',
  ],
  interpretingResults: {
    rules: [
      { when: 'r is 0.5 or higher', metric: 'r', op: 'gte', value: 0.5, means: 'strong link: the "yes" group clearly has higher numbers' },
      { when: 'r is 0.3 to 0.5', metric: 'r', op: 'gte', value: 0.3, means: 'moderate link: the "yes" group tends to have higher numbers, with plenty of overlap' },
      { when: 'r is between −0.3 and 0.3', metric: 'r', op: 'abs-lt', value: 0.3, means: 'weak or no link: the two groups look much alike' },
      { when: 'r is −0.5 to −0.3', metric: 'r', op: 'gt', value: -0.5, means: 'moderate link: the "yes" group tends to have lower numbers, with plenty of overlap' },
      { when: 'r is −0.5 or lower', metric: 'r', op: 'lte', value: -0.5, means: 'strong link: the "yes" group clearly has lower numbers' },
    ],
    answerTheQuestion: 'Yes, the number goes with the outcome when |r| is clearly above 0 and the p-value is small. Check the gap in averages to see whether it matters in real terms.',
    nextAction: 'Plot the number for each group side by side. If the link holds and you want to predict the outcome, try logistic regression. If the numbers are very skewed, try Mann-Whitney U.',
  },
  watchOutFor: [
    'The yes-or-no column must be a genuine two-way split. If it was made by cutting a number at some point, use the original number instead.',
    'One extreme value in either group can swing r a lot.',
    'The score depends on the group sizes. A 95 / 5 split gives a smaller r than a 50 / 50 split for the same gap.',
    'A link does not prove cause. People who renew may differ from those who leave in other ways too.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
renewed = (rng.random(120) < 0.4).astype(int)
spend = 50 + 8 * renewed + rng.normal(0, 10, 120)

r, p = stats.pointbiserialr(renewed, spend)
print(f"r_pb = {r:.2f} (p = {p:.4g})")
print(f"Average spend: renewed {spend[renewed == 1].mean():.1f}, left {spend[renewed == 0].mean():.1f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Norwegian University of Science and Technology (NTNU)', year: 2015,
      question: 'Does a physics concept test work as a reliable, discriminating test for engineering students at our university?',
      whatTheyDid: 'J.R. Persson analysed Force Concept Inventory results from first- and second-year engineering students. For each test item he computed the point-biserial coefficient, the correlation between getting the item right and the student\'s total score, alongside difficulty and discrimination indices.',
      outcome: 'The paper concludes the test is reliable and discriminating in most cases, with some exceptions.',
      sourceTitle: 'Evaluating the Force Concept Inventory for different student groups at NTNU (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1504.06099',
    },
    {
      kind: 'typical',
      question: 'Does a customer\'s monthly spend go with whether they renew?',
      whatTheyDid: 'A subscription team codes "renewed" as 1 and "left" as 0, then computes the point-biserial correlation with last month\'s spend. A clearly positive score tells them to dig into spend before building a full renewal model.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.pointbiserialr' },
  ],
  fitsWhen: ["You want to know whether a number goes with a yes-or-no outcome.", "You want a score whose sign shows which group has the higher numbers.", "You already use Pearson's r and want a result that matches it."],
  assumptions: [
    { text: "The yes-or-no column is a genuine split, not a number cut at some point." },
    { text: "The number column is a measured amount, such as spend or score.", check: "interval-scale" },
    { text: "The numbers are roughly bell-shaped inside each group.", check: "roughly-normal" },
    { text: "No extreme value sits in either group, because one can swing r a lot.", check: "no-extreme-outliers" },
    { text: "Each group has at least a handful of people. A 95 / 5 split lowers r for the same gap.", check: "min-rows-per-group" },
  ],
  alternatives: [
    { id: "welchs-t-test", pickWhen: "When you want the size of the gap in averages with a margin of error." },
    { id: "mann-whitney-u-test", pickWhen: "When the numbers are skewed or have extreme values." },
    { id: "pearson", pickWhen: "When both columns are numbers." },
  ],
  cues: {"sql": "SELECT CORR(spend, renewed::int) FROM customers;", "tool": "In Excel or Sheets, code yes as 1 and no as 0, then use =CORREL."},
  sandbox: {
    prep: ["Code the yes-or-no column as 1 and 0.", "Remove rows where either column is blank.", "Check each group has enough people and look for one extreme value."],
    kind: 'point-biserial', mode: 'real', headline: 'r',
    params: [
      { key: 'gap', label: 'Gap between the two group averages', min: 0, max: 30, step: 1, default: 10, meaning: "How much higher the yes group's average is than the no group's.", fromData: "The average of the number column for yes rows minus the average for no rows." },
      { key: 'share', label: 'Share of people in the "yes" group (%)', min: 10, max: 90, step: 5, default: 40, meaning: "The share of rows with a yes outcome.", fromData: "Count the yes rows and divide by all rows, for example the renewed share." },
      { key: 'n', label: 'Number of people', min: 6, max: 200, step: 2, default: 60, meaning: "How many people are in the data.", fromData: "The row count of your file after you remove blanks." },
      { key: 'spread', label: 'Spread inside each group', min: 5, max: 20, step: 1, default: 10, meaning: "How much individual values differ within each group.", fromData: "The standard deviation of the number column, worked out for yes rows and no rows separately." },
      { key: 'extreme', label: 'Add one extreme value (0 = none)', min: 0, max: 10, step: 1, default: 0, meaning: "One unusual value far above everyone else, such as a data-entry error.", fromData: "Sort the number column and check whether the top value sits far from the next ones." },
    ],
    labels: { r: 'r', p: 'p-value', n: 'People', mean1: 'Average, yes group', mean0: 'Average, no group' },
    compute: (p, rng) => {
      // Fixed draws per person, so moving one slider never reshuffles who is in which group.
      const u = Array.from({ length: 200 }, () => rng.next()), z = Array.from({ length: 200 }, () => rng.normal());
      const n = Math.round(p.n), bin: number[] = [], val: number[] = [];
      for (let i = 0; i < n; i++) { const b = u[i] < p.share / 100 ? 1 : 0; bin.push(b); val.push(50 + p.gap * b + p.spread * z[i]); }
      if (p.extreme > 0) { bin.push(0); val.push(50 + 10 * p.extreme); } // one "no" person far above everyone
      const s = pointBiserial(bin, val), m = val.reduce((a, v) => a + v, 0) / val.length;
      const sd = Math.sqrt(val.reduce((a, v) => a + (v - m) ** 2, 0) / val.length);
      const groups = [['No (0)', 0], ['Yes (1)', 1]] as const;
      return {
        values: { r: s.r, p: s.p, n: s.n, n1: s.n1, n0: s.n0, mean1: s.mean1, mean0: s.mean0, sd },
        chart: { type: 'groups', groups: groups.map(([label, g]) => ({ label, values: val.filter((_, i) => bin[i] === g) })) },
      };
    },
  },
};
export default detail;
