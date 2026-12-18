import type { MethodDetail, Outputs, Params, Rng, VerdictRule } from '../../types';
import { keywordScore } from '../../../lib/stats/rb6c';
import { barsChart } from '../../q02/sim';
import { tex } from '../sim';

// Ten ways to say "price", most common first. The keyword list takes the first few. Neutral words fill the rest of each comment.
const WORDS = ['price', 'cost', 'expensive', 'pricey', 'cheap', 'overpriced', 'afford', 'steep', 'pricing', 'costly'];
const FILL = ['delivery', 'support', 'staff', 'colour', 'box', 'quality', 'app', 'website', 'service', 'packaging', 'size', 'speed'];
const POOL = 400, DRAWS = 9;

/**
 * Made-up comments built from word lists, with a hidden truth: is the comment about price?
 * A true price comment uses one of the ten wordings. A false-friend comment is not about price but uses one of the five common wordings (for example "cheap looking box").
 * The keyword list is matched word by word, and precision and recall are counted against the hidden truth.
 */
function keywordRun(p: Params, rng: Rng): Outputs {
  const u = Array.from({ length: POOL * DRAWS }, () => rng.next()), n = Math.round(p.n), size = Math.max(1, Math.round(p.cover * WORDS.length));
  const texts: string[] = [], truth: number[] = [];
  for (let i = 0; i < n; i++) {
    const [t, other, pick, ff, ffPick, f1, f2, f3, f4] = u.slice(i * DRAWS, (i + 1) * DRAWS), words = [f1, f2, f3, f4].map((x) => FILL[Math.floor(x * FILL.length)]);
    const topic = t < p.share;
    if (topic) words.splice(1, 0, WORDS[other < p.other ? 5 + Math.floor(pick * 5) : Math.floor(pick * 5)]);
    else if (ff < p.falseFriend) words.splice(1, 0, WORDS[Math.floor(ffPick * 5)]);
    texts.push(words.join(' ')); truth.push(topic ? 1 : 0);
  }
  const r = keywordScore(texts, WORDS.slice(0, size), truth), precision = 100 * r.precision, recall = 100 * r.recall;
  return {
    values: { precision, recall, weakest: Math.min(precision, recall), share: 100 * r.share, trueShare: (100 * truth.reduce((s, v) => s + v, 0)) / n, listSize: size },
    chart: barsChart([['Right when coded (precision %)', precision], ['Found of all price comments (recall %)', recall], ['Share coded as price (%)', 100 * r.share], ['True share about price (%)', (100 * truth.reduce((s, v) => s + v, 0)) / n]]),
  };
}

const rules: VerdictRule[] = [
  { when: 'as a rule of thumb, the weaker of the two scores is at least 80%', metric: 'weakest', op: 'gte', value: 80,
    means: 'The list catches most price comments and codes few wrong ones. Counts from it are a fair guide. Spot-check a sample before you report them.' },
  { when: 'as a rule of thumb, the weaker of the two scores is 50% to 80%', metric: 'weakest', op: 'between', value: [50, 80],
    means: 'The list is useful but leaky. Read the comments it missed and the ones it wrongly caught, then add or remove words.' },
  { when: 'as a rule of thumb, the weaker of the two scores is below 50%', metric: 'weakest', op: 'lt', value: 50,
    means: 'The list misses or over-catches too much for the counts to mean much. Rebuild it from a read of real comments.' },
];

const detail: MethodDetail = {
  id: 'keyword-coding',
  analogy: 'A mailroom clerk sorts letters by looking for words on a card: "invoice" goes to billing, "refund" goes to returns. The clerk is fast and always consistent, but misses a letter that says "bill", and misfiles one that says "the invoice was wrong, but your staff were lovely".',
  formula: {
    latex: '\\sym{pr}{\\text{precision}} = \\frac{\\sym{tp}{TP}}{TP + \\sym{fp}{FP}},\\quad \\sym{re}{\\text{recall}} = \\frac{TP}{TP + \\sym{fn}{FN}}',
    symbols: {
      pr: 'Of the comments the list coded as the topic, the share that really are about it',
      re: 'Of the comments that really are about the topic, the share the list caught',
      tp: 'TP: comments the list coded as the topic that really are about it',
      fp: 'FP: comments the list coded as the topic that are not (false friends)',
      fn: 'FN: topic comments the list missed, such as ones that use other wording',
    },
    substituted: (o) => `\\text{precision} = ${tex(o.values.precision, 0)}\\%,\\ \\text{recall} = ${tex(o.values.recall, 0)}\\%`,
  },
  howToUse: {
    inputs: ['One row per comment, with the text in one column', 'A keyword list for each code, written after reading a sample of the comments', 'At least 100 rows, and a hand-labelled sample of them to score the list against'],
    steps: [
      'Read a sample of comments and list the words and phrases people use for each topic, including slang and misspellings.',
      'Match every comment against the list. A comment gets the code when any of its words is on the list.',
      'Label a sample by hand, then compute precision and recall of the list against your labels.',
      'Read the misses and the false hits, adjust the list, and repeat until both scores are good enough for the decision.',
    ],
  },
  keyMetrics: [
    { name: 'Precision', range: '0% to 100%', meaning: 'Of the comments the list coded, how many really are about the topic. Low means false friends.' },
    { name: 'Recall', range: '0% to 100%', meaning: 'Of the comments that really are about the topic, how many the list found. Low means the list is too short or too literal.' },
    { name: 'Share coded', range: '0% to 100%', meaning: 'The share of all comments that got the code. Compare it with the true share from your hand-labelled sample.' },
  ],
  benefits: [
    'Fully transparent: anyone can read the list and see why a comment got a code.',
    'Instant and cheap on thousands of comments, with no model to train.',
    'The same input always gives the same output, which suits repeated reports.',
    'Easy to fix: add or remove a word and re-run.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'The share coded is a fair estimate of how many comments mention the topic only if precision and recall are both high. If they are low, the count is off in a direction you can read from the misses and false hits.',
    nextAction: 'Read 30 comments the list missed and 30 it wrongly caught. Add the missed wordings, drop or tighten words that cause false hits, and re-score on fresh comments. Check any list on new data before you trust it.',
  },
  fitsWhen: ['You want to count comments by topic with a list anyone can read and change.', 'The topic has a limited set of words, such as "price", "delivery" or a product name.', 'You need the same rule applied the same way every month.'],
  assumptions: [
    { text: 'The topic is named by a limited set of words and phrases, not by tone or implication.' },
    { text: 'You have at least 100 comments, plus a hand-labelled sample to score the list against.' },
    { text: 'The words mean the same thing across your comments. A word like "cheap" can praise a price or mock the quality.' },
  ],
  alternatives: [
    { id: 'thematic-analysis', pickWhen: 'When you do not yet know the topics and need to read the comments to find them.' },
    { id: 'tf-idf', pickWhen: 'When you want the data to suggest which words to put on the list.' },
    { id: 'zero-shot-classification', pickWhen: 'When topics are phrased in many ways and a word list keeps missing them.' },
    { id: 'inter-rater-agreement', pickWhen: 'When you hand-label a sample to score the list and want to check that your own labels are reliable.' },
  ],
  cues: { tool: 'In Excel, use a COUNTIF with wildcards for each keyword, or a SEARCH formula inside an OR. Use Python or R for long lists. In quanteda, build a dictionary and apply it with dfm_lookup.' },
  watchOutFor: [
    'Words with two meanings cause false friends. "Cost" can mean price, or "at what cost to the planet".',
    'A comment about the topic in other words is missed. The list only finds what its writer thought of.',
    'Negation is invisible to a list: "not expensive" and "too expensive" both match "expensive".',
    'Score the list on comments you did not use to write it. A list tuned on one batch looks better there than on new data.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
topic_words = ['price', 'cost', 'expensive', 'pricey', 'cheap', 'overpriced', 'afford', 'steep', 'pricing', 'costly']
filler = ['delivery', 'support', 'staff', 'colour', 'box', 'quality', 'app', 'website', 'service', 'packaging', 'size', 'speed']
n, share, other, false_friend = 300, 0.3, 0.3, 0.1
keyword_list = set(topic_words[:5])

texts, truth = [], []
for _ in range(n):
    words = list(rng.choice(filler, 4))
    is_topic = rng.uniform() < share
    if is_topic:
        lo = 5 if rng.uniform() < other else 0   # other wording: the less common words
        words.insert(1, topic_words[lo + rng.integers(0, 5)])
    elif rng.uniform() < false_friend:           # false friend: a listed word, but not about price
        words.insert(1, topic_words[rng.integers(0, 5)])
    texts.append(words)
    truth.append(is_topic)

coded = [any(w in keyword_list for w in t) for t in texts]
tp = sum(c and t for c, t in zip(coded, truth))
fp = sum(c and not t for c, t in zip(coded, truth))
fn = sum((not c) and t for c, t in zip(coded, truth))
print(f"precision = {tp / (tp + fp):.2f}, recall = {tp / (tp + fn):.2f}, share coded = {np.mean(coded):.2f}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How many of our comments mention price?',
      whatTheyDid: 'An analyst reads 200 comments, writes a list of price words, and applies it to 5,000 comments. She hand-labels 100 of them, finds the list catches most price comments but also codes "cheap-looking box" as price, and drops that word.',
    },
    {
      kind: 'typical',
      question: 'Which of our open answers are about delivery?',
      whatTheyDid: 'A support team keeps one word list per topic in a shared sheet. Each month a script codes new comments, and the team reads a sample of the "other" pile to find wordings to add.',
    },
  ],
  repos: [
    { fullName: 'quanteda/quanteda', role: 'implements', module: 'quanteda::dictionary and dfm_lookup' },
  ],
  sandbox: {
    prep: ['Put one comment in each row.', 'Hand-label a sample of rows as "about the topic" or not, to score the list against.', 'Write the keyword list from a different sample of comments.'],
    kind: 'keyword-coding', mode: 'real', headline: 'weakest',
    params: [
      { key: 'n', label: 'Comments', min: 100, max: 400, step: 50, default: 200,
        meaning: 'How many comments you run the list over.',
        fromData: 'Count the rows in your comment column.' },
      { key: 'share', label: 'Share of comments truly about the topic', min: 0.1, max: 0.6, step: 0.05, default: 0.3,
        meaning: 'How many comments really mention the topic, in any wording.',
        fromData: 'Hand-label a sample of rows and divide the count about the topic by the sample size.' },
      { key: 'cover', label: 'How complete the keyword list is', min: 0.1, max: 1, step: 0.1, default: 0.5,
        meaning: 'The share of the ten ways to say the topic that are on the list. The list takes the most common ways first.',
        fromData: 'In your hand-labelled topic comments, count the wordings; divide those on your list by all the wordings you found.' },
      { key: 'other', label: 'Topic comments using less common wording', min: 0, max: 0.8, step: 0.1, default: 0.3,
        meaning: 'Among comments about the topic, the share that use the five rarer wordings, such as "steep" or "costly".',
        fromData: 'Among your hand-labelled topic comments, count those whose wording is not in your first-draft list and divide by the topic comments.' },
      { key: 'falseFriend', label: 'Other comments with a false-friend word', min: 0, max: 0.5, step: 0.05, default: 0.1,
        meaning: 'Among comments not about the topic, the share that still contain a listed word, such as "cheap looking box".',
        fromData: 'Among your hand-labelled comments not about the topic, count those the list coded anyway and divide by their number.' },
    ],
    labels: { precision: 'Precision: right when coded (%)', recall: 'Recall: found of all topic comments (%)', weakest: 'Weaker of precision and recall (%)', share: 'Share coded as the topic (%)', trueShare: 'True share about the topic (%)', listSize: 'Words on the list' },
    compute: keywordRun,
  },
};
export default detail;
