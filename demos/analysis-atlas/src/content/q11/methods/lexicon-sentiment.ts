import type { MethodDetail, Outputs, Params, Rng, VerdictRule } from '../../types';
import { lexiconAccuracy, scoreLexicon } from '../../../lib/stats/rb6c';
import { barsChart } from '../../q02/sim';
import { tex } from '../sim';

// A tiny made-up word list, valences from -3 to 3. Real lists hold thousands of words.
const LEX: Record<string, number> = { good: 2, great: 3, love: 3, nice: 1, bad: -2, awful: -3, hate: -3, slow: -1 };
const POS = ['good', 'great', 'love', 'nice'], NEG = ['bad', 'awful', 'hate', 'slow'];
const UNK_POS = ['sick', 'fire', 'slaps', 'banger'], UNK_NEG = ['meh', 'mid', 'trash', 'bleh'];
const NEGATORS = ['not', 'never'], BOOSTERS = ['very', 'really'], FILL = ['the', 'food', 'was', 'order', 'staff', 'today', 'item', 'this'];
const POOL = 400, DRAWS = 11, MIXED = 0.15;
const pickFrom = (a: string[], x: number) => a[Math.min(a.length - 1, Math.floor(x * a.length))];

/**
 * Made-up reviews with a hidden label (positive or negative, about half each). A review is one of:
 * mixed (15%: "bad but very good", the writer stresses the true side), words the list lacks ("banger"), negated ("not good"), or plain.
 * Each review is scored with the real arithmetic: sum of word valences, negation flip, intensifier boost. A score of 0 counts as not right.
 */
function lexiconRun(p: Params, rng: Rng): Outputs {
  const u = Array.from({ length: POOL * DRAWS }, () => rng.next()), n = Math.round(p.n), scores: number[] = [], labels: number[] = [];
  for (let i = 0; i < n; i++) {
    const [l, mix, unk, ng, inten, wa, wb, ip, f1, f2, f3] = u.slice(i * DRAWS, (i + 1) * DRAWS), pos = l < 0.5 ? 1 : 0;
    const fill = [f1, f2, f3].map((x) => pickFrom(FILL, x)), boost = pickFrom(BOOSTERS, ip), bit = inten < 0.4 ? [boost] : [];
    let phrase: string[];
    if (mix < MIXED) phrase = pos ? [pickFrom(NEG, wb), 'but', boost, pickFrom(POS, wa)] : [pickFrom(POS, wb), 'but', boost, pickFrom(NEG, wa)];
    else if (unk < p.unknown) phrase = [...bit, pickFrom(pos ? UNK_POS : UNK_NEG, wa)];
    else if (ng < p.negated) phrase = ['not', ...bit, pickFrom(pos ? NEG : POS, wa)];
    else phrase = [...bit, pickFrom(pos ? POS : NEG, wa)];
    scores.push(scoreLexicon([...fill, ...phrase].join(' '), LEX, NEGATORS, BOOSTERS, p.strength, p.boost)); labels.push(pos);
  }
  const r = lexiconAccuracy(scores, labels), wrong = Math.max(0, 100 - r.accuracy - r.zero);
  return {
    values: { accuracy: r.accuracy, wrong, blind: r.zero, meanScore: scores.reduce((s, v) => s + v, 0) / n },
    chart: barsChart([['Called right (%)', r.accuracy], ['Called the wrong way (%)', wrong], ['Scored 0: no listed word (%)', r.zero]]),
  };
}

// First match wins, from best to worst. The cut-offs are rules of thumb, not measured facts. About half the texts are positive, so guessing scores about 50%.
const rules: VerdictRule[] = [
  { when: 'as a rule of thumb, at least 80% of texts are called right', metric: 'accuracy', op: 'gte', value: 80,
    means: 'The word list reads this kind of text well enough for a quick first pass. Check a sample by hand before you report it.' },
  { when: 'as a rule of thumb, 60% to 80% of texts are called right', metric: 'accuracy', op: 'between', value: [60, 80],
    means: 'The list gets the broad mood but misses a lot. Read the texts it got wrong and add the missing words and rules.' },
  { when: 'as a rule of thumb, under 60% of texts are called right (a coin flip is about 50%)', metric: 'accuracy', op: 'lt', value: 60,
    means: 'The list is close to guessing on this text. Its words do not match how your writers talk. Build a list for your domain or train a model.' },
];

const detail: MethodDetail = {
  id: 'lexicon-sentiment',
  analogy: 'A teacher marks an essay with a card that lists happy words as plus points and sad words as minus points. She adds the points and writes the total at the top. It is quick and fair, but it cannot spot sarcasm, and it ignores any word that is not on the card.',
  formula: {
    latex: '\\sym{s}{\\text{score}_i} = \\sum_{w \\in i} \\sym{boost}{m_w}\\,\\sym{flip}{f_w}\\,\\sym{v}{v_w}',
    symbols: {
      s: 'The score of text i: positive means positive, negative means negative, and 0 means no listed word was found or they cancel',
      boost: 'm: the intensifier boost. It equals your boost setting when "very" or "really" comes just before the word, and 1 otherwise',
      flip: 'f: the negation factor. It equals 1 - 2 x strength when "not" or "never" comes just before the word, and 1 otherwise. At full strength it flips the sign',
      v: 'v: the valence of word w in the list, such as +3 for "great" and -3 for "awful"',
    },
    substituted: (o) => `\\text{called right} = ${tex(o.values.accuracy, 0)}\\%,\\ \\text{scored } 0 = ${tex(o.values.blind, 0)}\\%`,
  },
  howToUse: {
    inputs: ['One row per text, such as one review or comment', 'A word list that gives each word a score from negative to positive, made for your kind of text', 'At least 50 rows, plus a hand-labelled sample to check the scores against'],
    steps: [
      'Split each text into words and look each one up in the list. Unlisted words score 0.',
      'Flip the score of a word that follows a negation such as "not", and scale a word that follows an intensifier such as "very".',
      'Add the word scores to get one score per text. Call it positive above 0 and negative below 0.',
      'Compare the calls with a hand-labelled sample. Read the texts it got wrong to see which words or rules are missing.',
    ],
  },
  keyMetrics: [
    { name: 'Share called right', range: '0% to 100%', meaning: 'Of the hand-labelled texts, how many the sign of the score gets right. Compare it with guessing, which is about 50% for an even split.' },
    { name: 'Share scored 0', range: '0% to 100%', meaning: 'Texts where no listed word was found. A high value means the list does not know your words.' },
    { name: 'Score per text', range: 'unbounded sum; some tools squeeze it into -1 to 1', meaning: 'The sum of word scores. A bigger size means stronger words, but compare scores only within one list.' },
  ],
  benefits: [
    'No training data and no model: you can start the same day.',
    'Every score can be traced to the words that caused it.',
    'Fast and cheap on large piles of text.',
    'Handles simple negation and emphasis with a few rules.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'The scores tell you the mood of a text only to the extent that the list knows your writers\' words. Check the share called right on a hand-labelled sample before you trust any average.',
    nextAction: 'Label 100 of your own texts, compare, and read the misses. If domain words or sarcasm cause most of them, add your own words to the list, or move to a trained model such as a fine-tuned classifier.',
  },
  fitsWhen: ['You need a quick positive or negative score and have no labelled examples to train on.', 'Every score must be explainable by pointing at words.', 'Your texts use everyday words, close to those the list was made for.'],
  assumptions: [
    { text: 'The word list was made for text like yours. A list made for one kind of text can mis-score another: "sick" is bad in a hospital review and good in a skate-shop review.' },
    { text: 'Sentiment shows in single words, so sarcasm, irony and long-range context are not caught.' },
    { text: 'You have at least 50 texts and a hand-labelled sample to check the list against.' },
  ],
  alternatives: [
    { id: 'aspect-based-sentiment', pickWhen: 'When one text praises one thing and criticises another, and you need a score for each.' },
    { id: 'keyword-coding', pickWhen: 'When you want to count topics, not mood, with a word list you can read.' },
    { id: 'zero-shot-classification', pickWhen: 'When the list misses your domain words and you have no labelled examples.' },
    { id: 'setfit', pickWhen: 'When you can label a few dozen texts of your own and want a model that learns your domain.' },
  ],
  cues: { tool: 'In Excel, a lookup of each word against a two-column list, summed per row, gives a rough score. In Python, VADER and in R, quanteda.sentiment apply real lists with the negation and emphasis rules built in.' },
  watchOutFor: [
    'A list made for one kind of text can mis-score another. Slang, jargon and sarcasm are all misread.',
    'A score of 0 can mean neutral, or "no listed word". Check the share scored 0 before you read it as neutral.',
    'Negation, intensifiers and "but" need rules, and every rule is a simple guess about how people write.',
    'The score is a sum, not a probability. Longer texts add up to bigger numbers, so tools such as VADER squeeze the total into -1 to 1.',
  ],
  python: {
    snippet: `import numpy as np

lex = {'good': 2, 'great': 3, 'love': 3, 'nice': 1, 'bad': -2, 'awful': -3, 'hate': -3, 'slow': -1}
negators, boosters = {'not', 'never'}, {'very', 'really'}

def score(text, strength=1.0, boost=1.5):
    total, flip, big = 0.0, False, False
    for w in text.split():
        if w in negators:
            flip = True
        elif w in boosters:
            big = True
        elif w in lex:
            total += lex[w] * (boost if big else 1.0) * (1 - 2 * strength if flip else 1.0)
            flip = big = False
        else:
            flip = big = False   # any other word ends the window
    return total

rng = np.random.default_rng(42)
texts = ['the food was good', 'not good at all', 'very good', 'not very good', 'never bad', 'i hate it', 'really awful stuff', 'total banger', 'not bad', 'love love']
labels = np.array([1, 0, 1, 0, 1, 0, 0, 1, 1, 1])
scores = np.array([score(t) for t in texts])
right = ((scores > 0) & (labels == 1)) | ((scores < 0) & (labels == 0))
print('scores:', scores)
print(f'called right = {100 * right.mean():.0f}%, scored 0 = {100 * (scores == 0).mean():.0f}%')
print('ignore negation:', np.array([score(t, strength=0.0, boost=1.0) for t in texts]))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Are our product reviews mostly happy or angry this month?',
      whatTheyDid: 'An analyst scores 2,000 reviews with a ready-made word list and reads the share above and below zero. She hand-labels 100 reviews, sees the list calls 75 right, and reads the 25 misses to find that the domain slang "sick" and "fire" scores 0.',
    },
    {
      kind: 'typical',
      question: 'Did the mood of our support tickets change after the new release?',
      whatTheyDid: 'A team scores tickets from before and after the release with the same list and compares the average score. Because the list is fixed, any change comes from the tickets, not from a model that changed.',
    },
  ],
  repos: [
    { fullName: 'quanteda/quanteda.sentiment', role: 'implements', module: 'quanteda.sentiment::textstat_valence' },
    { fullName: 'cjhutto/vaderSentiment', role: 'implements', module: 'vaderSentiment.SentimentIntensityAnalyzer' },
  ],
  keyPaper: { title: 'VADER: A Parsimonious Rule-based Model for Sentiment Analysis of Social Media Text', authors: 'C. J. Hutto and E. Gilbert', year: 2014, url: 'https://github.com/cjhutto/vaderSentiment' },
  sandbox: {
    prep: ['Put one text in each row.', 'Hand-label a sample of rows as positive or negative.', 'Check that the word list was made for text like yours.'],
    kind: 'lexicon', mode: 'real', headline: 'accuracy',
    params: [
      { key: 'n', label: 'Texts', min: 50, max: 400, step: 50, default: 200,
        meaning: 'How many texts you score.',
        fromData: 'Count the rows in your text column.' },
      { key: 'strength', label: 'Negation handling', min: 0, max: 1, step: 0.25, default: 1,
        meaning: '0 ignores words such as "not". 1 flips the sign of the next listed word, so "not good" scores negative.',
        fromData: 'In your hand-labelled texts, compare accuracy on texts with "not" or "never" with the setting at 0 and at 1.' },
      { key: 'boost', label: 'Intensifier boost', min: 1, max: 3, step: 0.5, default: 1.5,
        meaning: 'How much "very" or "really" scales the next listed word. 1 ignores them. It matters in mixed texts such as "bad but very good", where 15% of these made-up texts sit.',
        fromData: 'In your hand-labelled texts, compare accuracy on texts with "very" or "really" with the setting at 1 and at 2.' },
      { key: 'negated', label: 'Texts that use negation', min: 0, max: 0.6, step: 0.1, default: 0.2,
        meaning: 'The share of texts that say the opposite with a negation, such as "not bad" for a positive text.',
        fromData: 'Count the rows containing "not", "never" or "n\'t", and divide by the number of rows.' },
      { key: 'unknown', label: 'Texts with words the list lacks', min: 0, max: 0.8, step: 0.1, default: 0.2,
        meaning: 'The share of texts whose mood sits in words not on the list, such as slang like "banger" or "meh".',
        fromData: 'Count the rows where no word matches your list at all, and divide by the number of rows.' },
    ],
    labels: { accuracy: 'Texts called right (%)', wrong: 'Texts called the wrong way (%)', blind: 'Texts scored 0, no listed word or a tie (%)', meanScore: 'Average score per text' },
    compute: lexiconRun,
  },
};
export default detail;
