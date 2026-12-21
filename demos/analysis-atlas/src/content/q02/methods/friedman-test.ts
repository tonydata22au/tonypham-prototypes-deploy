import { friedman } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, tex } from '../sim';

const detail: MethodDetail = {
  id: 'friedman-test',
  analogy: 'Twelve tasters each try three recipes and rank them from best to worst. Some tasters score everything high and some score everything low, but that does not matter: each person only ranks the three recipes against each other. If one recipe keeps coming first across tasters, it is genuinely better.',
  formula: {
    latex: '\\sym{chi}{\\chi^2_F} = \\dfrac{12}{n\\,k\\,(k+1)} \\sum_{j=1}^{k} \\sym{r}{R_j}^{2} - 3\\,n\\,(k+1)',
    symbols: {
      chi: 'The test score: large when the conditions\' average places are far apart',
      r: 'The total of the places condition j gets, when each person ranks the k conditions',
    },
    substituted: (o) => `\\chi^2_F = ${tex(o.values.chi)}\\ \\text{on}\\ ${tex(o.values.df, 0)}\\ \\text{df}`,
  },
  howToUse: {
    inputs: ['One row per person (or block) and one column per condition', 'The same people measured under three or more conditions', 'Any shape of data, including ordered ratings'],
    steps: [
      'Within each row, rank the conditions from lowest to highest. Ties share the average place.',
      'Add up the places each condition earned across all rows.',
      'Compute the score and read the p-value. If it is small, follow up with a paired test such as the Wilcoxon signed-rank test with a multiple-comparison correction.',
    ],
  },
  keyMetrics: [
    { name: 'Friedman χ²', range: '0 upwards', meaning: 'How far apart the conditions\' average places are. Large values mean the conditions differ.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a score this large. Below 0.05 is the usual bar.' },
    { name: 'Kendall\'s W', range: '0 to 1', meaning: 'An effect size: χ² divided by n(k − 1). Near 1 means everyone ranked the conditions the same way.' },
  ],
  benefits: [
    'Removes differences between people automatically, because each person is ranked against themselves.',
    'No bell-shaped data needed, so it works for ratings and lopsided measurements.',
    'The standard stand-in for repeated-measures ANOVA with three or more conditions.',
  ],
  interpretingResults: {
    rules: pRules(
      'at least one condition ranks higher or lower than the others by more than luck usually explains',
      'no clear difference between the conditions: the rankings look like luck',
    ),
    answerTheQuestion: 'Yes, at least one condition differs when the p-value is small. The test does not say which condition, so a follow-up comes next.',
    nextAction: 'Run paired follow-up tests with a correction for the number of pairs. If the conditions are only two, use the Wilcoxon signed-rank test instead.',
  },
  watchOutFor: [
    'Every person must have a value under every condition. Rows with a missing value must be dropped.',
    'It ignores how big the gaps are within a row, only their order, so it has less power than a repeated-measures ANOVA on bell-shaped data.',
    'It says "at least one condition differs", not which one.',
    'With very few people (under about 8) the usual p-value is only a rough guide.',
  ],
  fitsWhen: [
    "The same people tried three or more options, so each person acts as their own comparison.",
    "Your data is ordered ratings or lopsided measurements.",
    "You need a stand-in for repeated-measures ANOVA.",
  ],
  assumptions: [
    { text: "Every person has a value under every condition. Drop rows with a missing value.", check: 'few-missing' },
    { text: "You have at least about 8 people; with fewer the p-value is only a rough guide." },
    { text: "The test uses only the order within each row, so it has less power than ANOVA on bell-shaped data." },
  ],
  alternatives: [
    { id: "cochrans-q-test", pickWhen: "When each answer is yes or no rather than a score." },
    { id: "kruskal-wallis", pickWhen: "When the groups hold different people, not the same people." },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
person = rng.normal(0, 8, (12, 1))  # some people score high on everything
scores = 50 + person + np.array([0, 3, 6]) + rng.normal(0, 4, (12, 3))
res = stats.friedmanchisquare(*scores.T)
print(f"chi2 = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do users rate three versions of an app screen differently, when each user tried all three?',
      whatTheyDid: 'A design team has 15 users each rate all three versions from 1 to 10 and runs the Friedman test, because ratings are ordered and each user has their own scale.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.friedmanchisquare' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.friedman' },
  ],
  sandbox: {
    prep: ["Lay the data out with one row per person and one column per condition.", "Drop rows that miss a value under any condition.", "Check that each column holds the same kind of score."],
    kind: 'friedman', mode: 'real', headline: 'p',
    params: [
      { key: 'gap', label: 'Gap between neighbouring conditions', min: 0, max: 10, step: 0.5, default: 3, meaning: "How much higher each condition scores than the one before.", fromData: "Differences between neighbouring condition averages across your rows." },
      { key: 'subjectSd', label: 'How much people differ from each other', min: 0, max: 20, step: 0.5, default: 8, meaning: "How much people differ from each other overall.", fromData: "The standard deviation of each person's average across conditions." },
      { key: 'noise', label: 'Noise within a person', min: 1, max: 15, step: 0.5, default: 5, meaning: "How much one person's score bounces between conditions.", fromData: "The spread of one person's values across conditions, after removing their own average." },
      { key: 'n', label: 'Number of people', min: 3, max: 40, step: 1, default: 12, meaning: "How many people tried every condition.", fromData: "Count the rows with a value in every condition column." },
      { key: 'k', label: 'Number of conditions', min: 3, max: 6, step: 1, default: 3, meaning: "How many conditions each person tried.", fromData: "Count the condition columns in your table." },
    ],
    labels: { p: 'p-value', chi: 'Friedman χ²', df: 'Conditions − 1' },
    compute: (p, rng) => {
      const z = pools(rng, 7), n = Math.round(p.n), k = Math.round(p.k); // z[0] is each person, z[1..6] are the noise per condition
      const data = Array.from({ length: k }, (_, j) => Array.from({ length: n }, (_, i) => 50 + p.subjectSd * z[0][i] + p.gap * j + p.noise * z[j + 1][i]));
      const r = friedman(data);
      return { values: { p: r.p, chi: r.chi, df: r.df }, chart: groupsChart(data.map((g, j) => [`Condition ${j + 1}`, g])) };
    },
  },
};
export default detail;
