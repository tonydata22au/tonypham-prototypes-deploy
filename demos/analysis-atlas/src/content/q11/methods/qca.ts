import type { MethodDetail } from '../../types';
import { gainLabels, gainRules, qcaRun, slider } from '../sim';

const detail: MethodDetail = {
  id: 'qca',
  analogy: 'Suppose ten companies launched a new product, and some succeeded. Success rarely has one cause. Maybe it took a strong team and a good launch date together, or a big budget alone. QCA lays the cases out in a table of yes and no conditions and finds the shortest combinations that go with success.',
  formula: {
    latex: '\\text{consistency}(\\sym{X}{X} \\Rightarrow \\sym{Y}{Y}) = \\frac{\\sum \\min(x_i, y_i)}{\\sum x_i}, \\qquad \\text{coverage} = \\frac{\\sum \\min(x_i, y_i)}{\\sum y_i}',
    symbols: {
      X: 'A condition or a combination of conditions, scored from 0 to 1 for each case',
      Y: 'The outcome, scored from 0 to 1 for each case',
    },
    substituted: (o) => `\\text{best single condition} = ${o.values.baseline.toFixed(0)}\\%`,
  },
  howToUse: {
    inputs: ['A modest number of cases, usually 10 to 50, that you know well', 'A short list of conditions that may matter, usually 3 to 6', 'A clear yes or no (or 0 to 1 score) for the outcome and each condition in each case'],
    steps: [
      'Score every case on every condition and on the outcome. Write down the rule for each score.',
      'Build a truth table: one row for each combination of conditions, with the cases that fall in it and whether they have the outcome.',
      'Keep the rows that reliably lead to the outcome (high consistency) and reduce them to the shortest combinations.',
      'Check how many cases each combination explains (coverage) and read the cases to see why it makes sense.',
    ],
  },
  keyMetrics: [
    { name: 'Consistency', range: '0 to 1', meaning: 'Among cases with the condition combination, how many have the outcome. Above about 0.8 is usually taken as reliable.' },
    { name: 'Coverage', range: '0 to 1', meaning: 'Of all cases with the outcome, how many the combination explains.' },
    { name: 'Number of paths', range: '1 or more', meaning: 'The different combinations that lead to the outcome. More than one path is common and is a finding in itself.' },
  ],
  benefits: [
    'It finds combinations of conditions, which a one-factor-at-a-time analysis can miss.',
    'It allows several different routes to the same outcome.',
    'It works with few cases, where a regression has too little data.',
  ],
  interpretingResults: {
    rules: gainRules('the combined conditions explain far more cases than the best single condition', 'one condition on its own already explains most cases, so combining conditions adds little', 10),
    answerTheQuestion: 'Each path is a combination of conditions that goes together with the outcome. It tells you what usually has to be true at once, not what causes the outcome.',
    nextAction: 'Read two or three cases for each path to see whether the story makes sense, then check whether the paths hold for new cases.',
  },
  fitsWhen: [
    'You suspect several conditions must be true together.',
    'More than one route may lead to the same outcome.',
    'You have too few cases for a regression.',
  ],
  assumptions: [
    { text: 'Use at least about 10 cases, usually 10 to 50, that you know well.' },
    { text: 'Keep to 3 to 6 conditions: many conditions with few cases give solutions that fit by luck.' },
    { text: 'Scoring rules are written down, because small changes in the cut-offs can change the answer.' },
    { text: 'Every case has a score for the outcome and each condition, with few gaps.', check: 'few-missing' },
    { text: 'Results show what goes together with the outcome, not proof of cause.' },
  ],
  alternatives: [
    { id: 'logistic-regression', pickWhen: 'When you have hundreds of cases and want the effect of each factor.' },
    { id: 'thematic-analysis', pickWhen: 'When your cases are interviews and you want themes, not condition combinations.' },
  ],
  cues: { tool: 'Build the truth table in a spreadsheet, with a COUNTIFS for each combination of conditions.' },
  watchOutFor: [
    'Scoring cases involves judgement, and small changes in the cut-offs can change the answer. Test other cut-offs.',
    'With many conditions and few cases, you can get "solutions" that fit by luck.',
    'It finds combinations that go together with the outcome. It does not prove cause.',
    'It needs well-known cases. Without case knowledge, the table is just numbers.',
  ],
  python: {
    snippet: `import itertools
import numpy as np

rng = np.random.default_rng(42)
n = 30
A, B, C = (rng.random(n) < 0.5 for _ in range(3))
outcome = (A & B) ^ (rng.random(n) < 0.1)       # success needs A and B together, with 10% exceptions

rows = {}
for a, b, c, y in zip(A, B, C, outcome):
    rows.setdefault((int(a), int(b), int(c)), []).append(int(y))
print("A B C | cases | consistency")
for combo, ys in sorted(rows.items()):
    print(*combo, "|", len(ys), "|", round(sum(ys) / len(ys), 2))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'World Bank Group, Independent Evaluation Group',
      question: 'Which combinations of conditions let countries scale up renewable energy investment?',
      whatTheyDid: 'The evaluation group studied the Bank Group\'s support for renewable energy and chose qualitative comparative analysis as one of its methods. It applied QCA to the results of in-depth country case studies, to check its theory of change and to find different pathways for scaling up renewable energy.',
      sourceTitle: 'Using Qualitative Comparative Analysis to Explore Causal Links in Scaling Up Investments, chapter 2',
      sourceUrl: 'https://ieg.worldbankgroup.org/evaluations/using-qualitative-comparative-analysis-explore-causal-links-scaling-investments/2-0',
      year: 2020,
    },
  ],
  repos: [
    { fullName: 'dusadrian/QCA', role: 'implements', module: 'truthTable() and minimize() in the R package QCA' },
  ],
  sandbox: {
    prep: [
      'Score every case on every condition and the outcome, and write down each cut-off.',
      'Fill the gaps or drop the case; do not leave blank scores.',
      'Remove duplicate cases.',
    ],
    sliderHelp: {
      cases: { meaning: 'How many cases you compare in the table.', fromData: 'Count the rows in your table, one per case.' },
      noise: { meaning: 'Share of cases that have the outcome without the usual conditions, or the reverse.', fromData: 'Count the cases that contradict your main rule, then divide by all cases.' },
      shareA: { meaning: 'How often condition A is present across the cases.', fromData: 'Count the cases scored yes on condition A and divide by all cases.' },
      threshold: { meaning: 'The minimum consistency a combination needs before you call it reliable.', fromData: 'Pick a cut-off such as 0.8, then count the combinations in your truth table that reach it.' },
    },
    kind: 'qca', mode: 'illustrative', headline: 'gain',
    params: [
      slider('cases', 'Cases compared', 8, 40, 4, 20),
      slider('noise', 'Share of cases that break the rule', 0, 0.3, 0.05, 0.1),
      slider('shareA', 'Share of cases that have condition A', 0.3, 0.8, 0.1, 0.5),
      slider('threshold', 'Consistency cut-off you accept', 0.6, 1, 0.1, 0.8),
    ],
    labels: gainLabels('Best single condition', 'QCA solution'),
    // Illustrative: the best single condition's accuracy is counted on the simulated cases; the QCA solution score is a made-up weight, not a minimisation.
    compute: qcaRun,
  },
};
export default detail;
