import type { MethodDetail, Outputs, Params, Rng, VerdictRule } from '../../types';
import { cohenKappa } from '../../../lib/stats/rb6c';
import { barsChart } from '../../q02/sim';
import { tex } from '../sim';

const POOL = 500;
/** n items with a hidden true label (category 0 is the main one). Each coder gives the true label with their own hit rate, else a random wrong one. Kappa is then computed on the two label columns. */
function kappaRun(p: Params, rng: Rng): Outputs {
  const u = Array.from({ length: POOL * 6 }, () => rng.next()), n = Math.round(p.n), k = Math.round(p.k);
  const wrong = (t: number, x: number) => { const i = Math.floor(x * (k - 1)); return i >= t ? i + 1 : i; };
  const truth: number[] = [], a: number[] = [], b: number[] = [];
  for (let i = 0; i < n; i++) {
    const [t1, t2, a1, a2, b1, b2] = u.slice(i * 6, i * 6 + 6), t = t1 < p.share ? 0 : 1 + Math.floor(t2 * (k - 1));
    truth.push(t); a.push(a1 < p.accA ? t : wrong(t, a2)); b.push(b1 < p.accB ? t : wrong(t, b2));
  }
  const r = cohenKappa(a, b);
  return { values: { kappa: r.kappa, po: r.po, pe: r.pe }, chart: barsChart([['Observed agreement (%)', 100 * r.po], ['Agreement expected by chance (%)', 100 * r.pe]]) };
}

// First match wins, from best to worst. The cut-offs are rules of thumb, not measured facts.
const rules: VerdictRule[] = [
  { when: 'as a rule of thumb, kappa is 0.8 or more', metric: 'kappa', op: 'gte', value: 0.8,
    means: 'The coders agree well beyond chance. The labels are safe to count, if the label set and the sample are sound.' },
  { when: 'as a rule of thumb, kappa is 0.4 to 0.8', metric: 'kappa', op: 'between', value: [0.4, 0.8],
    means: 'The coders agree beyond chance, but not strongly. Find the labels they split on, tighten those definitions and re-check.' },
  { when: 'as a rule of thumb, kappa is 0.2 to 0.4', metric: 'kappa', op: 'between', value: [0.2, 0.4],
    means: 'Agreement is only a little above chance. The label definitions are probably unclear. Do not count these labels yet.' },
  { when: 'as a rule of thumb, kappa is within 0.2 of zero, either side', metric: 'kappa', op: 'abs-lt', value: 0.2,
    means: 'The coders agree no more than luck would. Treat the labels as unreliable and rewrite the guide.' },
  { when: 'as a rule of thumb, kappa is below -0.2', metric: 'kappa', op: 'lt', value: -0.2,
    means: 'The coders agree less than luck would. They read a label in opposite ways: look for a swapped or misread definition.' },
];

const detail: MethodDetail = {
  id: 'inter-rater-agreement',
  analogy: 'Two judges score the same 100 dishes. They will match on some by luck alone, especially if almost every dish is "good". Kappa counts only the matches beyond what luck would give, so a score of zero means no better than guessing.',
  formula: {
    latex: '\\sym{k}{\\kappa} = \\frac{\\sym{po}{p_o} - \\sym{pe}{p_e}}{1 - p_e}',
    symbols: {
      k: 'Cohen\'s kappa: agreement beyond chance, from -1 to 1. Zero means no better than chance, 1 means perfect, and below zero means they agree less than chance',
      po: 'Observed agreement: the share of items where both coders gave the same label',
      pe: 'Chance agreement: for each label, multiply the share of items coder A gave it by the share coder B gave it, then add these up over all labels',
    },
    substituted: (o) => `\\kappa = \\frac{${tex(o.values.po)} - ${tex(o.values.pe)}}{1 - ${tex(o.values.pe)}} = ${tex(o.values.kappa)}`,
  },
  howToUse: {
    inputs: ['One row per item, such as one comment, with the label coder A gave and the label coder B gave', 'The same set of labels for both coders, chosen before coding starts', 'At least 50 rows, and enough rows in each label to see disagreements'],
    steps: [
      'Have both coders label the same items on their own, without talking.',
      'Count how often they gave the same label (observed agreement), and how often chance alone would give a match from each coder\'s own label shares.',
      'Compute kappa, and list the pairs of labels where they disagree most.',
      'If kappa is low, tighten the label definitions, retrain the coders and re-check on fresh items before you count labels.',
    ],
  },
  keyMetrics: [
    { name: 'Cohen\'s kappa', range: '-1 to 1; 0 = chance level', meaning: 'Agreement beyond chance. A negative value means the coders agree less than chance would give.' },
    { name: 'Observed agreement', range: '0 to 1', meaning: 'The share of items with the same label from both coders. It looks high when one label dominates, even if the coders are guessing.' },
    { name: 'Chance agreement', range: '0 to 1', meaning: 'The match rate you would get if each coder kept their own label shares but picked labels at random. Kappa subtracts it.' },
  ],
  benefits: [
    'Corrects raw agreement for luck, so a dominant label cannot inflate the result.',
    'One number a reviewer or client can read and compare between coding rounds.',
    'Shows early that a label guide is vague, before you build charts on top of it.',
    'Works the same for two people, or for one person and a model.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Yes, the coders agree beyond chance when kappa is clearly above zero. How far above decides whether the labels are good enough to count. There is no universal cut-off, so choose one for your own stakes before you look.',
    nextAction: 'If kappa is high enough, count the labels. If not, read the items where the coders split, rewrite the label definitions, and have both coders try fresh items. Krippendorff\'s alpha is the usual choice for more than two coders or missing labels; this page does not compute it.',
  },
  fitsWhen: ['Two coders, or a coder and a model, give each item one label from a fixed list.', 'You must show a client or reviewer that your labels can be trusted before you count them.', 'You want to find which labels the coders confuse.'],
  assumptions: [
    { text: 'Both coders label the same items, each on their own and from the same label list.' },
    { text: 'Each item gets exactly one label from a fixed list. For several labels per item, check each label on its own.' },
    { text: 'Items are a fair sample of the texts you plan to count: at least 50 rows, and enough rows in each label for disagreements to show.' },
  ],
  alternatives: [
    { id: 'thematic-analysis', pickWhen: 'When the codes are still being found and you need to build the label list rather than check one.' },
    { id: 'llm-annotation', pickWhen: 'When one of the two "coders" is a language model: use kappa to check the model against a person.' },
    { id: 'keyword-coding', pickWhen: 'When a word list does the coding, so there is no second human coder to compare with.' },
  ],
  cues: { tool: 'In Excel, build a table of coder A\'s labels against coder B\'s with a pivot table. Add up the diagonal for observed agreement, then compute kappa in Python or R.' },
  watchOutFor: [
    'Kappa can look low even when most labels match, if one label is very common. Check observed agreement and the table of disagreements too.',
    'Kappa can be negative. That means the coders agree less than chance, which usually points to a swapped or misread label.',
    'Any cut-off for "good" agreement is a rule of thumb. Different fields use different ones, so choose yours before you look at the result.',
    'It measures whether coders agree, not whether they are right. Two coders can share the same wrong reading.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.metrics import cohen_kappa_score

rng = np.random.default_rng(42)
n, k = 200, 3
truth = rng.choice(k, size=n, p=[0.6, 0.2, 0.2])  # hidden true label
def code(hit):  # right label with chance 'hit', else a random label
    return np.where(rng.uniform(size=n) < hit, truth, rng.integers(0, k, n))
a, b = code(0.85), code(0.8)

po = np.mean(a == b)
pe = sum(np.mean(a == c) * np.mean(b == c) for c in range(k))
print(f"observed agreement = {po:.3f}, chance agreement = {pe:.3f}")
print(f"kappa by hand = {(po - pe) / (1 - pe):.3f}")
print(f"kappa from scikit-learn = {cohen_kappa_score(a, b):.3f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do two people read our customer comments the same way?',
      whatTheyDid: 'Two analysts each label the same 100 comments as "price", "service", "product" or "other". They compute kappa, find that "service" and "other" are often swapped, rewrite those two definitions and re-check on 100 new comments before they count anything.',
    },
    {
      kind: 'typical',
      question: 'Can a model replace one of the human coders?',
      whatTheyDid: 'A team has a person and a model label the same sample of survey comments. Kappa between the two is close to kappa between two people, so they let the model label the rest and keep checking a sample each month.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.metrics.cohen_kappa_score' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.inter_rater.cohens_kappa' },
  ],
  sandbox: {
    prep: ['Put the two coders\' labels in two columns, one row per item.', 'Use the same label names in both columns.', 'Drop rows where either coder left the label blank.'],
    kind: 'kappa', mode: 'real', headline: 'kappa',
    params: [
      { key: 'n', label: 'Items both coders label', min: 50, max: 500, step: 50, default: 100,
        meaning: 'How many items, such as comments, each coder labels.',
        fromData: 'Count the rows where both coders gave a label.' },
      { key: 'k', label: 'Number of labels', min: 2, max: 6, step: 1, default: 3,
        meaning: 'How many different labels the coders can choose from.',
        fromData: 'Count the different labels that appear in either coder\'s column.' },
      { key: 'accA', label: 'How often coder A gives the true label', min: 0.05, max: 1, step: 0.05, default: 0.85,
        meaning: 'The share of items where coder A matches the correct label. When wrong, they pick another label at random.',
        fromData: 'Settle the correct label by discussion for a sample of rows, then count how often coder A matches it.' },
      { key: 'accB', label: 'How often coder B gives the true label', min: 0.05, max: 1, step: 0.05, default: 0.8,
        meaning: 'The same for coder B. A very low value means coder B mostly picks a wrong label.',
        fromData: 'Settle the correct label by discussion for a sample of rows, then count how often coder B matches it.' },
      { key: 'share', label: 'How common the main label is', min: 0.2, max: 0.95, step: 0.05, default: 0.5,
        meaning: 'The share of items whose true label is the most common one. The rest split evenly between the other labels.',
        fromData: 'Count the rows with the most common label in coder A\'s column and divide by the number of rows.' },
    ],
    labels: { kappa: 'Cohen\'s kappa', po: 'Observed agreement (0 to 1)', pe: 'Chance agreement (0 to 1)' },
    compute: kappaRun,
  },
};
export default detail;
