import type { ChartData, MethodDetail, Outputs, Params, Rng, VerdictRule } from '../../types';
import { maxdiffScores, pearsonR, spearman } from '../../../lib/stats/rb6d';
import type { BwTask } from '../../../lib/stats/rb6d';
import { slider, tex } from '../sim';

const gumbel = (rng: Rng) => -Math.log(-Math.log(Math.min(1 - 1e-12, Math.max(1e-12, rng.next())))); // standard Gumbel error: variance pi^2/6
const argBy = (ids: number[], f: (j: number) => number, sign: 1 | -1) => ids.reduce((a, b) => (sign * f(b) > sign * f(a) ? b : a));

/**
 * Balanced random design (each question takes the items shown least so far for that person, ties broken at random) and simulated picks:
 * best = highest (utility + noise x Gumbel error); worst = lowest of the remaining items. Hidden utilities run evenly from +1.5 (item 1) to -1.5.
 */
function maxdiffRun(p: Params, rng: Rng): Outputs {
  const items = Math.round(p.items), k = Math.min(Math.round(p.perQ), items), q = Math.round(p.q), n = Math.round(p.n);
  const u = Array.from({ length: items }, (_, j) => 1.5 - (3 * j) / (items - 1));
  const tasks: BwTask[] = [];
  for (let i = 0; i < n; i++) {
    const seen = Array(items).fill(0);
    for (let t = 0; t < q; t++) {
      const key = seen.map((s) => s + rng.next());
      const shown = Array.from({ length: items }, (_, j) => j).sort((a, b) => key[a] - key[b]).slice(0, k);
      shown.forEach((j) => seen[j]++);
      const noisy = new Map(shown.map((j) => [j, u[j] + p.noise * gumbel(rng)]));
      const best = argBy(shown, (j) => noisy.get(j)!, 1);
      const rest = shown.filter((j) => j !== best), noisy2 = new Map(rest.map((j) => [j, u[j] + p.noise * gumbel(rng)]));
      tasks.push({ shown, best, worst: argBy(rest, (j) => noisy2.get(j)!, -1) });
    }
  }
  const s = maxdiffScores(tasks, items);
  const chart: ChartData = { type: 'bars', bars: s.score.map((v, j) => ({ label: `Item ${j + 1}`, value: v })) };
  return { values: { corr: pearsonR(s.score, u), spearman: spearman(s.score, u), rows: tasks.length, perItem: (q * k) / items, errVar: (Math.PI ** 2 / 6) * p.noise ** 2 }, chart };
}

const rules: VerdictRule[] = [
  { when: 'as a rough guide, the correlation with the hidden utilities is 0.9 or more', metric: 'corr', op: 'gte', value: 0.9,
    means: 'The count scores follow the true appeal of the items closely. Items that are close in appeal may still swap places.' },
  { when: 'as a rough guide, the correlation is 0.7 to 0.9', metric: 'corr', op: 'gte', value: 0.7,
    means: 'The count scores get the broad order right, but neighbouring items are not reliably separated. Add respondents or questions before you rank closely matched items.' },
  { when: 'as a rough guide, the correlation is below 0.7 (a negative value means the scores run the wrong way)', metric: 'corr', op: 'lt', value: 0.7,
    means: 'The count scores are a poor guide to the true order. Picks are too random or too few: add respondents, questions or items shown per question.' },
];

const detail: MethodDetail = {
  id: 'maxdiff',
  analogy: 'Show a short list of features and ask: which one matters most to you, and which matters least? Because everyone must pick a loser, nothing can score "very important" by default. After many short lists, the items that win often and lose rarely rise to the top.',
  formula: {
    latex: '\\sym{score}{\\text{score}_j} = \\dfrac{\\sym{b}{B_j} - \\sym{w}{W_j}}{\\sym{s}{S_j}},\\qquad \\text{logit model: } P(\\text{best}=j) = \\dfrac{e^{\\sym{u}{u_j}}}{\\sum_k e^{u_k}},\\ \\ \\text{error variance} = \\fixed{gumbel}{\\pi^2/6}',
    symbols: {
      score: 'The count score for item j, from -1 (always worst) to +1 (always best)',
      b: 'How many times item j was picked as best',
      w: 'How many times item j was picked as worst',
      s: 'How many times item j was shown',
      u: 'The hidden appeal (utility) of item j that a logit model estimates. Only the gaps between items mean anything',
    },
    substituted: (o) => `\\text{correlation with hidden utilities} = ${tex(o.values.corr)}`,
  },
  howToUse: {
    inputs: [
      'One row per question shown to one person: the items shown, the item picked as best and the item picked as worst',
      'At least 200 rows in total (this atlas\'s working floor, not a published rule)',
      'A design where each item is shown about equally often, and in different company',
    ],
    steps: [
      'Build a balanced design: each person sees several short lists, and each item appears about equally often.',
      'Count, for each item, how often it was shown, picked best and picked worst.',
      'Score each item as (best minus worst) divided by times shown, and rank the items by score.',
      'For a more rigorous answer, fit a logit model to the same picks to get a utility for each item, with a range around it.',
    ],
  },
  keyMetrics: [
    { name: 'Count score', range: '-1 to +1', meaning: 'Best picks minus worst picks, divided by times shown. +1 means the item was picked best every time it appeared. Higher means more appealing.' },
    { name: 'Times each item is shown', range: 'Above 0', meaning: 'Questions per person times items per question, divided by the number of items. Items shown more often get steadier scores.' },
    { name: 'Match with true order (this page\'s sandbox)', range: '-1 to +1', meaning: 'Correlation between count scores and the hidden true utilities. Real data has no hidden truth, so this only shows how well the scoring recovers a known answer.' },
  ],
  benefits: [
    'Forcing a best and a worst pick stops every item from scoring high, which rating scales often allow.',
    'Each item gets a score on one common scale, so differences between items are easy to read.',
    'The count score needs only addition and division, so it works in a spreadsheet.',
    'Every question is short, so people answer without fatigue from long grids.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Items with the highest count scores are the ones respondents most often pick as best and least often as worst. The gaps between scores show how far apart the items sit in appeal.',
    nextAction: 'Rank the items by count score, then fit a logit model to the same picks to confirm the order and to get a range around each item. Compare groups of respondents only with enough rows in each group.',
  },
  watchOutFor: [
    'Count scores are a quick summary. The more rigorous way is a logit model, which gives each item a utility with an error range.',
    'Logit-based MaxDiff and conjoint fix the scale of the random error: a Gumbel error has variance pi squared over 6. Utilities only compare within one model, not across models.',
    'An unbalanced design (some items shown more, or always together) distorts count scores. Check the times-shown column first.',
    'MaxDiff ranks items against each other. It does not say whether any item is worth building, buying or paying for.',
  ],
  fitsWhen: [
    'You have many features, claims or messages and need to know which matter most.',
    'Rating scales leave everything scored "important" and you need people to make trade-offs.',
    'You can show short lists (3 to 5 items) many times to each person.',
  ],
  assumptions: [
    { text: 'There are at least 200 rows, one per question shown to one person.' },
    { text: 'Each item is shown about equally often and not always alongside the same other items.' },
    { text: 'A person\'s best and worst picks reflect one stable preference for each item.' },
  ],
  alternatives: [
    { id: 'choice-based-conjoint', pickWhen: 'When you must trade features off against price and want to estimate what people will pay.' },
    { id: 'ordinal-logistic-regression', pickWhen: 'When people rated each item on an ordered scale and you want to model the ratings themselves.' },
  ],
  fixedConstants: [
    {
      key: 'gumbel',
      value: 'π²/6 ≈ 1.64',
      kind: 'math',
      promise: 'See why MaxDiff and conjoint utilities from a logit model sit on a fixed scale.',
      whatItIs: 'A logit model for picks assumes each choice has a hidden random error that follows a standard Gumbel (type I extreme value) curve. The variance of that curve is π²/6, about 1.64. Fixing it pins down the scale of the utilities, which would otherwise be unknown.',
      appliesWhen: ['Do you fit a logit model to best and worst picks?', 'Do you compare utilities from MaxDiff with utilities from a conjoint study?', 'Do you compare utilities across models fitted on different data?'],
      example: 'Utilities from one logit fit can be read against each other. Two fits with different error assumptions put utilities on different scales, so the raw numbers do not line up.',
      takeaway: 'Compare utilities within one model. Across models, compare shares of preference or rankings, not raw utilities.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Gumbel_distribution',
    },
  ],
  cues: { tool: 'In Excel, count best, worst and times shown per item with COUNTIF, then divide. The R package support.BWS builds balanced designs and calculates count-based scores.' },
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
items, k, q, n, noise = 10, 4, 10, 200, 1.0
truth = np.linspace(1.5, -1.5, items)                      # hidden utilities: item 1 is the best
shown, best, worst = np.zeros(items), np.zeros(items), np.zeros(items)

for _ in range(n):
    seen = np.zeros(items)
    for _ in range(q):
        pick = np.lexsort((rng.random(items), seen))[:k]   # least-shown items first, random ties: a balanced random design
        seen[pick] += 1
        b = pick[np.argmax(truth[pick] + noise * rng.gumbel(size=k))]
        rest = pick[pick != b]
        w = rest[np.argmin(truth[rest] + noise * rng.gumbel(size=k - 1))]
        shown[pick] += 1
        best[b] += 1
        worst[w] += 1

score = (best - worst) / shown                             # count score per item
print("count scores:", np.round(score, 2))
print("correlation with hidden utilities:", round(np.corrcoef(score, truth)[0, 1], 3))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Riot Games', year: 2025,
      question: 'Which player frustrations should we fix first?',
      whatTheyDid: 'A Riot Games senior researcher reported that surveys with rating scales showed little difference between options. Riot switched to MaxDiff, which let researchers separate the most frustrating issues across dozens of game updates.',
      outcome: 'Riot found strong links between major frustrations and lower playtime, which let it prioritise the biggest issues affecting player retention.',
      sourceTitle: '5 Examples of MaxDiff Analysis (Sawtooth Software)',
      sourceUrl: 'https://sawtoothsoftware.com/resources/blog/posts/maxdiff-analysis-examples',
    },
    {
      kind: 'typical',
      question: 'Which of 16 possible app features should we build first?',
      whatTheyDid: 'A product team shows each customer 8 short lists of 4 features and asks for the best and the worst in each. It scores every feature as best minus worst over times shown, and builds the top four.',
    },
  ],
  repos: [
    { fullName: 'pymc-labs/pymc-marketing', role: 'implements', module: 'pymc_marketing.customer_choice.maxdiff' },
    { fullName: 'cnchapman/choicetools', role: 'implements', note: 'R tools for conjoint and MaxDiff analysis of best-worst surveys' },
  ],
  sandbox: {
    prep: ['Put one row per question shown to one person.', 'Record the items shown, the best pick and the worst pick.', 'Count how often each item was shown, picked best and picked worst.'],
    kind: 'maxdiff', mode: 'real', headline: 'corr',
    params: [
      slider('items', 'Items to rank', 4, 30, 1, 10, 'How many features or claims you are ranking. Their hidden appeal runs evenly from best (item 1) to worst.', 'Count the different items in your item column.'),
      slider('perQ', 'Items per question', 3, 5, 1, 4, 'How many items appear in each short list. It cannot exceed the number of items.', 'Count the items listed in one question (one row).'),
      slider('q', 'Questions per person', 4, 20, 1, 10, 'How many short lists each person answers.', 'Count the rows for one respondent id.'),
      slider('n', 'Respondents', 20, 1000, 20, 200, 'How many people answered.', 'Count the different respondent ids.'),
      slider('noise', 'How random the picks are', 0.2, 3, 0.1, 1, 'How unpredictable each pick is. At 1 the error follows the standard logit curve; higher means people pick less consistently.', 'Check how often the best pick in a question is the item with the highest overall score. A low share means a high setting.'),
    ],
    labels: { corr: 'Match with hidden utilities (correlation)', spearman: 'Match in rank order (rank correlation)', rows: 'Rows (one per question per person)', perItem: 'Times each item is shown per person', errVar: 'Error variance in the simulated picks (π²/6 at setting 1)' },
    compute: maxdiffRun,
  },
};
export default detail;
