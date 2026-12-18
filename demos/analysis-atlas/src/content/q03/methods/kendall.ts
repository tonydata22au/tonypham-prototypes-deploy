import { kendallTau } from '../../../lib/stats/correlation';
import type { MethodDetail } from '../../types';
import { scatterData, scatterParams, tex } from '../scatter';

const detail: MethodDetail = {
  id: 'kendall',
  analogy: 'Take every pair of rows. If the row that is higher on X is also higher on Y, the pair agrees. If not, it disagrees. Kendall is the share of agreeing pairs minus the share of disagreeing ones.',
  formula: {
    latex: '\\sym{tau}{\\tau} = \\dfrac{\\sym{C}{C} - \\sym{D}{D}}{\\sym{n}{n}(n-1)/2}',
    symbols: {
      tau: 'The tau score, from −1 to +1',
      C: 'Pairs of rows that agree: both X and Y are higher in the same row',
      D: 'Pairs of rows that disagree: X is higher in one row, Y in the other',
      n: 'The number of rows',
    },
    substituted: (o) => `\\tau = \\dfrac{${tex(o.values.concordant, 0)} - ${tex(o.values.discordant, 0)}}{${tex(o.values.pairs, 0)}} = ${tex(o.values.tau)}`,
  },
  howToUse: {
    inputs: ['Two columns of numbers, scores or ranks, one value of each per row', 'Works from about 5 rows; small samples and many repeated values are fine'],
    steps: [
      'Compare every pair of rows and mark each pair as agreeing, disagreeing or tied.',
      'Subtract disagreeing pairs from agreeing pairs and divide by the number of pairs. A tie-aware version adjusts the divisor when values repeat.',
      'Read the sign for direction and the size for strength, then check the p-value.',
    ],
  },
  keyMetrics: [
    { name: 'τ (tau)', range: '−1 to +1', meaning: '+1 means every pair agrees, −1 means every pair disagrees, 0 means as many agree as disagree.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often pure chance would give a τ this far from 0. Below 0.05 is the usual bar.' },
    { name: 'Agreeing and disagreeing pairs', range: '0 to n(n−1)/2', meaning: 'The raw counts behind τ, which you can explain to a non-expert.' },
  ],
  benefits: [
    'Has a plain meaning: the share of agreeing pairs minus disagreeing pairs.',
    'Holds up with small samples and with many tied values.',
    'Extreme values barely move it, because only the order counts.',
  ],
  interpretingResults: {
    rules: [
      { when: 'τ is 0.5 or higher', metric: 'tau', op: 'gte', value: 0.5, means: 'strong upward trend: most pairs agree, so as X rises, Y mostly rises' },
      { when: 'τ is 0.2 to 0.5', metric: 'tau', op: 'gte', value: 0.2, means: 'moderate upward trend: agreeing pairs outnumber disagreeing ones' },
      { when: 'τ is between −0.2 and 0.2', metric: 'tau', op: 'abs-lt', value: 0.2, means: 'no clear trend: about as many pairs agree as disagree' },
      { when: 'τ is −0.5 to −0.2', metric: 'tau', op: 'gt', value: -0.5, means: 'moderate downward trend: disagreeing pairs outnumber agreeing ones' },
      { when: 'τ is −0.5 or lower', metric: 'tau', op: 'lte', value: -0.5, means: 'strong downward trend: most pairs disagree, so as X rises, Y mostly falls' },
    ],
    answerTheQuestion: 'Yes, the two columns order the rows alike when τ is clearly above 0 and the p-value is small. Use the bands on this page, not Pearson\'s: τ runs lower than ρ for the same data, so 0.5 is already strong.',
    nextAction: 'Report τ with the number of rows. If you also have lots of data, compare with Spearman\'s ρ to see if the two tell the same story.',
  },
  watchOutFor: [
    'τ is usually smaller than ρ or r for the same data. Do not hold it to the same cut-offs.',
    'Pairs are compared one by one, so the work grows fast with the number of rows. Tens of thousands of rows can be slow.',
    'Several versions exist. This page uses tau-b, which allows ties. Say which one you used.',
    'A strong trend does not prove cause. A third factor can move both columns.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
judge_a = rng.integers(1, 6, 12)                                  # scores 1-5, so ties are common
judge_b = np.clip(judge_a + rng.integers(-1, 2, 12), 1, 5)        # a second judge, mostly similar

tau, p = stats.kendalltau(judge_a, judge_b)
print(f"tau = {tau:.2f}, p = {p:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'The MITRE Corporation', year: 2000,
      question: 'Can an automatic scorer rank question-answering systems in the same order that human judges would?',
      whatTheyDid: 'MITRE built Qaviar, an automatic evaluator, and used it to rank 41 question-answering systems. They compared that ranking with the human assessors\' ranking using Kendall\'s Tau.',
      outcome: 'The two rankings correlated at 0.920 by Kendall\'s Tau, against 0.956 between human assessors on the same data.',
      sourceTitle: 'How to Evaluate your Question Answering System Every Day and Still Get Real Work Done (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/cs/0004008',
    },
    {
      kind: 'typical',
      question: 'Do two reviewers rank ten job candidates in the same order?',
      whatTheyDid: 'An HR analyst has two rankings with a few ties. They compute Kendall\'s τ to report how often the reviewers agree on which candidate is stronger.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.kendalltau' },
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'DataFrame.corr(method="kendall")' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.corr' },
  ],
  fitsWhen: ["You have a small sample, from about 5 rows.", "Many values repeat, as with ratings.", "You want a score you can explain as the share of agreeing pairs."],
  assumptions: [
    { text: "Both columns can be put in order, such as numbers, scores or ranks." },
    { text: "Tau is usually smaller than rho or r for the same data, so do not use the same cut-offs." },
    { text: "Tens of thousands of rows can be slow, because every pair of rows is compared." },
  ],
  alternatives: [
    { id: "spearman", pickWhen: "When you have many rows and want a faster score." },
    { id: "pearson", pickWhen: "When the link is a straight line and the values are clean numbers." },
  ],
  sandbox: {
    prep: ["Remove rows where either column is blank.", "Keep repeated values; the tie-aware version handles them.", "Say which version of tau you used when you report it."],
    kind: 'correlation', mode: 'real', headline: 'tau', params: scatterParams(),
    labels: { tau: 'τ', p: 'p-value', n: 'Points' },
    compute: (p, rng) => {
      const { x, y, points } = scatterData(p, rng);
      const s = kendallTau(x, y);
      return { values: { tau: s.tau, p: s.p, n: s.n, concordant: s.concordant, discordant: s.discordant, pairs: s.pairs }, chart: { type: 'scatter', points } };
    },
  },
};
export default detail;
