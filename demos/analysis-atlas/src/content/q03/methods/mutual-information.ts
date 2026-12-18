import { mutualInformation } from '../../../lib/stats/association';
import type { MethodDetail } from '../../types';
import { barsOf, labelParams, tex, twoLabels } from '../sim';

const detail: MethodDetail = {
  id: 'mutual-information',
  analogy: 'Play twenty questions. If you already know the region, how many fewer yes-or-no questions do you need to guess the plan? That saving, counted in bits, is the mutual information between region and plan.',
  formula: {
    latex: '\\sym{I}{I(X;Y)} = \\sum_{x,y} \\sym{pxy}{p(x,y)} \\log_2 \\dfrac{p(x,y)}{\\sym{px}{p(x)}\\,\\sym{py}{p(y)}}',
    symbols: {
      I: 'The mutual information, in bits',
      pxy: 'How often value x of the first column and value y of the second show up together',
      px: 'How often value x shows up in the first column',
      py: 'How often value y shows up in the second column',
    },
    substituted: (o) => `I(X;Y) = ${tex(o.values.bits, 3)} \\text{ bits},\\ \\text{normalised} = ${tex(o.values.nmi)}`,
  },
  howToUse: {
    inputs: ['Two columns, each with a modest number of distinct values (or numbers cut into bins)', 'Enough rows that each pair of values shows up several times', 'A choice of normalised or raw bits'],
    steps: [
      'Count how often each value of each column appears, and how often each pair appears together.',
      'For every pair, compare the real joint frequency with what independence would give, and add up the weighted log of that ratio.',
      'Divide by the average entropy of the two columns if you want a score from 0 to 1.',
      'Rank candidate columns by this score, or check it against a shuffled version to see what chance alone gives.',
    ],
  },
  keyMetrics: [
    { name: 'MI (bits)', range: '0 or more', meaning: '0 means knowing one column tells you nothing about the other. Bigger means more shared information.' },
    { name: 'Normalised MI', range: '0 to 1', meaning: 'MI as a share of the information in the columns, so different pairs can be compared. 1 means one column fully decides the other.' },
    { name: 'Chance floor', range: 'above 0', meaning: 'With few rows or many categories, MI is above 0 even for unrelated columns. Compare with a shuffled run.' },
  ],
  benefits: [
    'Finds any kind of link, straight, curved or jumpy, not only straight lines.',
    'Works on categories as well as numbers, with no assumptions about shape.',
    'A handy way to rank many columns by how much they tell you about a target.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the normalised score is 0.5 or higher', metric: 'nmi', op: 'gte', value: 0.5, means: 'strong link: one column tells you most of what the other holds' },
      { when: 'the normalised score is 0.15 to 0.5', metric: 'nmi', op: 'gte', value: 0.15, means: 'some link: knowing one column narrows the other down noticeably' },
      { when: 'the normalised score is below 0.15', metric: 'nmi', op: 'lt', value: 0.15, means: 'little or no link: any score left is mostly chance' },
    ],
    answerTheQuestion: 'Yes, knowing one column tells you something about the other when the score is clearly above what a shuffled copy gives.',
    nextAction: 'Plot the pair to see the shape of the link. Keep the columns with the highest scores as candidates, and test them with a model.',
  },
  watchOutFor: [
    'It is always zero or above, even for unrelated columns, because of chance. Small samples make this bump bigger.',
    'It has no sign and no direction. It says there is a link, not whether more of X means more of Y.',
    'Numbers must be cut into bins first, and the answer can change with the bin choice.',
    'Raw bits are not comparable across columns with different numbers of categories. Use the normalised score for that.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.metrics import mutual_info_score, normalized_mutual_info_score

rng = np.random.default_rng(42)
region = rng.integers(0, 4, 400)
plan = np.where(rng.random(400) < 0.5, region, rng.integers(0, 4, 400))  # half follow their region

mi = mutual_info_score(region, plan)  # in nats
print(f"MI = {mi:.3f} nats = {mi / np.log(2):.3f} bits")
print(f"Normalised MI = {normalized_mutual_info_score(region, plan):.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Edouard Ribes and colleagues (IRSEM)', year: 2017,
      question: 'Which of the many employee attributes in HR records carry the most information about who will leave?',
      whatTheyDid: 'For an employee turnover model, the authors ranked candidate features with the mutual information criterion and kept only the most relevant ones, to limit model complexity and avoid overfitting.',
      sourceTitle: 'Employee turnover prediction and retention policies design: a case study (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1707.01377',
    },
    {
      kind: 'typical',
      question: 'Which of 200 columns tell us most about whether a customer will churn?',
      whatTheyDid: 'A data scientist computes the mutual information between each column and the churn flag (cutting numbers into bins first). They keep the top 20 columns as inputs for the first model, then check the ranking against a shuffled copy of the churn flag.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.feature_selection.mutual_info_classif' },
  ],
  fitsWhen: ["The link could have any shape, straight, curved or jumpy.", "Your columns are categories as well as numbers.", "You want to rank many columns by how much they tell you about a target."],
  assumptions: [
    { text: "Each column has a modest number of distinct values, or numbers cut into bins." },
    { text: "Each pair of values shows up several times, or the score is inflated." },
    { text: "Numbers are cut into bins first, and the answer can change with the bin choice." },
  ],
  alternatives: [
    { id: "cramers-v", pickWhen: "When both columns are categories and you want a 0 to 1 strength." },
    { id: "distance-correlation", pickWhen: "When both columns are numbers." },
    { id: "pearson", pickWhen: "When you only care about straight-line links." },
  ],
  sandbox: {
    prep: ["Cut number columns into a few bins, such as 5 to 10.", "Remove rows where either column is blank.", "Use the normalised score when you compare columns with different category counts."],
    kind: 'mutual-information', mode: 'real', headline: 'nmi', params: labelParams(),
    labels: { nmi: 'Normalised MI', bits: 'MI (bits)', n: 'People' },
    compute: (p, rng) => {
      const { a, b } = twoLabels(p, rng), m = mutualInformation(a, b);
      return {
        values: { nmi: m.nmi, bits: m.bits, nats: m.nats, n: a.length, hA: m.hA / Math.LN2, hB: m.hB / Math.LN2 },
        chart: barsOf([['Information in column A (bits)', m.hA / Math.LN2], ['Information in column B (bits)', m.hB / Math.LN2], ['Shared: mutual information (bits)', m.bits]]),
      };
    },
  },
};
export default detail;
