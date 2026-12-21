import { alphaParts, cronbachAlpha, meanItemCorr } from '../../../lib/stats/rb5d';
import type { MethodDetail } from '../../types';
import { tableChart } from '../../q02/sim';
import { tex } from '../sim';

const ITEMS_MAX = 10, ROWS_MAX = 300;

const detail: MethodDetail = {
  id: 'cronbachs-alpha',
  analogy: 'Five friends each guess your weight. If their guesses rise and fall together from one day to the next, you can average them into one trustworthy number. If one friend always guesses the opposite way, the average means nothing. Cronbach\'s alpha is the score for how well a set of survey questions agree, so it is safe to average them.',
  formula: {
    latex: '\\sym{alpha}{\\alpha} = \\dfrac{\\sym{k}{k}}{k - 1}\\left(1 - \\dfrac{\\sum \\sym{si}{s_i^2}}{\\sym{st}{s_T^2}}\\right), \\qquad \\text{as a rule of thumb, aim for } \\alpha \\ge \\fixed{cut70}{0.70}',
    symbols: {
      alpha: 'Cronbach\'s alpha: how well the questions agree. It is 1 at most and it can be below 0',
      k: 'How many questions you plan to average into one score',
      si: 'The variance of the answers to question i: how widely people\'s answers to that one question spread',
      st: 'The variance of each person\'s total score, found by adding up their answers to all k questions',
    },
    substituted: (o) => `\\alpha = \\dfrac{${tex(o.values.k, 0)}}{${tex(o.values.k - 1, 0)}}\\left(1 - \\dfrac{${tex(o.values.itemVarSum)}}{${tex(o.values.totalVar)}}\\right) = ${tex(o.values.alpha)}`,
  },
  howToUse: {
    inputs: ['A table with one row per respondent and one column per question', 'Questions that all use the same rating scale, such as 1 to 5', 'Questions you expect to measure one idea, such as "satisfaction"'],
    steps: [
      'Recode any reverse-worded question first, so that a high answer always means "more" of the idea. On a 1 to 5 scale, turn 1 into 5, 2 into 4, and so on.',
      'Work out the spread (variance) of each question and add those spreads up. Work out the spread of each person\'s total score.',
      'Put both into the formula. Alpha is high when the total varies far more than the questions do on their own, because the questions are moving together.',
      'If alpha is low, look at which question pulls it down, fix or drop it, and run it again before you average the questions into one score.',
    ],
  },
  keyMetrics: [
    { name: 'Alpha', range: '1 at most; it can be below 0 (no fixed lower limit)', meaning: 'How closely the questions move together. As a rule of thumb, 0.70 or more is acceptable for a score you will average. A negative value means the questions disagree, often because a reverse-worded one was not recoded.' },
    { name: 'Average link between two questions', range: '-1 to 1', meaning: 'The average of how closely each pair of questions rises and falls together. Alpha climbs when this climbs, and when you add more questions.' },
    { name: 'Number of questions', range: '2 or more', meaning: 'More questions push alpha up even when each pair agrees only a little, so a long scale can look good without being sharp.' },
  ],
  benefits: [
    'Tells you in one number whether a set of survey questions can be averaged into a single score.',
    'Catches a reverse-worded question that was never recoded: alpha drops sharply, and can go below zero.',
    'Needs only the answers themselves: no outside data and no second survey wave.',
    'Easy to rerun after you drop or reword a question, to see whether the score improves.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rule of thumb, alpha is 0.70 or more', metric: 'alpha', op: 'gte', value: 0.7, means: 'the questions agree well enough to average into one score' },
      { when: 'as a rule of thumb, alpha is from 0 up to 0.70', metric: 'alpha', op: 'between', value: [0, 0.7], means: 'the questions agree only weakly: add or reword questions, or report them one by one, before you average them' },
      { when: 'alpha is below 0', metric: 'alpha', op: 'lt', value: 0, means: 'the questions pull against each other: check for a reverse-worded question that was not recoded, or questions that measure different things' },
    ],
    answerTheQuestion: 'A high alpha says your questions move together, so averaging them into one score is reasonable. It does not prove the questions measure the idea you meant, or that they measure only one idea.',
    nextAction: 'If alpha is low or negative, recode reverse-worded questions, then rerun with each question left out in turn. If one drops out and alpha jumps, reword or remove it. To test whether there is one idea or several, run a factor analysis.',
  },
  watchOutFor: [
    'A high alpha does not prove the questions measure one idea. Two separate ideas with several questions each can still give a high alpha. Check with a factor analysis.',
    'Alpha rises as you add questions. A 20-question scale can pass 0.70 even when each pair of questions agrees only a little.',
    'Questions worded the opposite way must be recoded before you calculate. Left as they are, alpha falls and can go below 0.',
    'Do not read 0.70 as a pass mark for every purpose. It is a rule of thumb from survey research: a score used for important decisions about one person needs a stricter bar.',
  ],
  fitsWhen: [
    'You have several survey questions that should measure one idea, such as satisfaction or trust.',
    'You want to average them into one score and need to know whether that is fair.',
    'All the questions use the same rating scale.',
  ],
  assumptions: [
    { text: 'You have at least 20 respondents in the file. With fewer, alpha jumps around too much to read (the sandbox starts at 20).', check: 'min-rows' },
    { text: 'Every question uses the same numeric rating scale, and a higher answer means more of the same idea.', check: 'interval-scale' },
    { text: 'Few answers are blank. Alpha needs a full row of answers for each person, so drop or fill gaps first.', check: 'few-missing' },
    { text: 'The questions are meant to measure one idea. For a survey that covers several ideas, work out alpha for each group of questions separately.' },
  ],
  alternatives: [
    { id: 'factor-analysis', pickWhen: 'When you want to find out whether your questions measure one idea or several.' },
    { id: 'pca', pickWhen: 'When you want to boil many columns down to a few scores without caring whether they share one idea.' },
    { id: 'irt', pickWhen: 'When your questions differ in difficulty and you want to score each person on a common scale.' },
  ],
  fixedConstants: [
    {
      key: 'cut70',
      value: '0.70',
      kind: 'convention',
      promise: 'Explain where 0.70 comes from and when to ask for more.',
      whatItIs: 'A rule of thumb in survey research: an alpha of 0.70 or higher is called "acceptable". It is a habit of the field, not a law of nature, and no formula produces it.',
      appliesWhen: ['Are you averaging several survey questions into one score for group-level reporting?', 'Do the questions use the same rating scale?', 'Is the score for comparing groups, not for a high-stakes decision about one person?'],
      example: 'The UCLA statistics help page reports an alpha of 0.839 for four questions and notes that a value of .70 or higher is considered "acceptable" in most social science research situations.',
      takeaway: 'Use 0.70 as a rough floor. For a decision about one person, ask for a higher alpha. For an early draft of a new scale, a lower value can still tell you which questions to fix.',
      sourceUrl: 'https://stats.oarc.ucla.edu/spss/faq/what-does-cronbachs-alpha-mean/',
    },
  ],
  cues: { tool: 'Python: the formula in the snippet below, or pingouin.cronbach_alpha(data=df). SPSS: Analyze > Scale > Reliability Analysis. Excel: use VAR.S on each question column and on a column of row totals, then apply the formula.' },
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n, k = 100, 5
trait = rng.normal(size=n)                                   # the one idea every question tries to measure
items = np.column_stack([0.9 * trait + rng.normal(size=n) for _ in range(k)])

def cronbach_alpha(x):
    k = x.shape[1]
    item_var = x.var(axis=0, ddof=1).sum()                  # sum of each question's variance
    total_var = x.sum(axis=1).var(ddof=1)                   # variance of each person's total score
    return k / (k - 1) * (1 - item_var / total_var)

print(f"alpha, 5 questions: {cronbach_alpha(items):.2f}")

uncoded = items.copy()
uncoded[:, -1] = -uncoded[:, -1]                             # last question worded the opposite way, never recoded
print(f"alpha, one reverse question not recoded: {cronbach_alpha(uncoded):.2f}")
print(f"alpha, after recoding it back: {cronbach_alpha(items):.2f}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'An HR team wrote six questions about "how supported do you feel by your manager". Can they average the six into one score?',
      whatTheyDid: 'They worked out alpha on the survey replies. It came out low because one question was worded negatively ("My manager ignores my ideas"). After they recoded that question, alpha rose above 0.70 and they used the average.',
    },
    {
      kind: 'typical',
      question: 'A product team asked five questions on ease of use after each trial. Are the five measuring one thing?',
      whatTheyDid: 'Alpha came out low. Removing one question about price lifted it, because price is a different idea from ease of use. They reported ease of use from four questions and price on its own.',
    },
  ],
  repos: [
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.cronbach_alpha', note: 'The same formula, written with the average covariance between questions.' },
  ],
  sandbox: {
    prep: ['Put one respondent per row and one question per column, all on the same rating scale.', 'Recode reverse-worded questions so a high answer always means more of the idea.', 'Drop respondents with blank answers, or fill them in, before you start.'],
    kind: 'cronbachs-alpha', mode: 'real', headline: 'alpha',
    params: [
      { key: 'items', label: 'Questions on the scale', min: 3, max: ITEMS_MAX, step: 1, default: 5, meaning: 'How many questions you average into one score.', fromData: 'The number of rating columns you plan to average.' },
      { key: 'signal', label: 'How strongly the questions share one idea', min: 0, max: 2, step: 0.1, default: 1, meaning: 'How much each answer comes from the one idea behind the questions. At 0 the questions are unrelated.', fromData: 'Pick two of your question columns: the more often people who rate one high also rate the other high, the higher this setting.' },
      { key: 'noise', label: 'How much each answer wobbles on its own', min: 0.5, max: 2, step: 0.1, default: 1, meaning: 'Random wobble in each answer: mood, misreading, or a slip of the finger. More wobble means less agreement.', fromData: 'Pick two of your question columns: the more rows where the two answers differ by 2 points or more, the higher this setting.' },
      { key: 'n', label: 'Respondents', min: 20, max: ROWS_MAX, step: 10, default: 100, meaning: 'How many people answered all the questions.', fromData: 'The number of rows in your file with no blank answers.' },
      { key: 'reverse', label: 'Last question is reverse-worded and not recoded (1 = yes)', min: 0, max: 1, step: 1, default: 0, meaning: 'Set to 1 if one question says the opposite of the rest and you leave its answers as they are.', fromData: 'Count the questions in your file worded in the opposite direction, such as "I find it hard to use" among "easy to use" questions.' },
    ],
    labels: { alpha: 'Cronbach\'s alpha', alphaRecoded: 'Alpha after recoding the reverse question', k: 'Questions', n: 'Respondents', meanCorr: 'Average link between two questions', itemVarSum: 'Sum of the question spreads', totalVar: 'Spread of the total score' },
    compute: (p, rng) => {
      const T = Array.from({ length: ROWS_MAX }, () => rng.normal()), E = Array.from({ length: ROWS_MAX * ITEMS_MAX }, () => rng.normal());
      const n = Math.round(p.n), k = Math.round(p.items), flip = p.reverse >= 0.5;
      const build = (reverse: boolean) => Array.from({ length: n }, (_, i) => Array.from({ length: k }, (_, j) => (reverse && j === k - 1 ? -1 : 1) * p.signal * T[i] + p.noise * E[i * ITEMS_MAX + j]));
      const shown = build(flip), recoded = build(false), a = cronbachAlpha(shown), b = cronbachAlpha(recoded);
      const { itemVarSum, totalVar } = alphaParts(shown);
      const verdict = (v: number) => (v >= 0.7 ? 'yes' : 'no');
      return {
        values: { alpha: a, alphaRecoded: b, k, n, meanCorr: meanItemCorr(shown), itemVarSum, totalVar },
        chart: tableChart(['Version', 'Alpha', 'At or above 0.70?'], [['As the data stands', tex(a), verdict(a)], ['Reverse question recoded', tex(b), verdict(b)]]),
      };
    },
  },
};
export default detail;
