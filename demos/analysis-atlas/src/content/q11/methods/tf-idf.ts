import type { MethodDetail } from '../../types';
import { slider, tex, tfidfRun } from '../sim';

const detail: MethodDetail = {
  id: 'tf-idf',
  analogy: 'In a pile of reviews, the word "the" is everywhere, so it tells you nothing. A word like "refund" shows up in only a few reviews, so when it does appear it is a clue. TF-IDF gives each word a score that goes up when a review uses it a lot and goes down when every other review uses it too.',
  formula: {
    latex: '\\text{tfidf}(\\sym{t}{t},\\sym{d}{d}) = \\sym{f}{f_{t,d}} \\times \\left( \\ln\\frac{1+\\sym{N}{N}}{1+\\sym{n}{n_t}} + 1 \\right)',
    symbols: {
      t: 'A word (a term)',
      d: 'One document, such as a single review',
      f: 'How many times word t appears in document d',
      N: 'The number of documents',
      n: 'The number of documents that contain word t at least once',
    },
    substituted: (o) => `\\text{idf(refund)} = ${tex(o.values.rareIdf, 2)},\\ \\text{idf(thanks)} = ${tex(o.values.commonIdf, 2)}`,
  },
  howToUse: {
    inputs: ['A list of documents, one text per row, such as reviews or tickets', 'A stop-word list if you want to drop words like "the" up front', 'Enough documents that a word\'s spread across them means something, ideally dozens or more'],
    steps: [
      'Split every document into words, make them lower case and count how often each word appears in each document.',
      'For each word, count how many documents contain it, and turn that into an inverse document frequency: rare words get a high number.',
      'Multiply the two numbers for every word in every document, then scale each document so its scores have length 1.',
      'Sort the words in each document by score. The top words are the ones that set that document apart.',
    ],
  },
  keyMetrics: [
    { name: 'TF-IDF score', range: '0 to 1 after scaling', meaning: 'How much a word sets this document apart. Higher means the word is used here often and is rare elsewhere.' },
    { name: 'Inverse document frequency', range: '1 or more', meaning: 'How rare a word is across all documents. A word in every document scores 1, the lowest value.' },
    { name: 'Vocabulary size', range: '1 or more words', meaning: 'The number of different words kept. A very large list means you may need to drop very rare words or typos.' },
  ],
  benefits: [
    'It is fast and needs no training data or labels.',
    'The scores are easy to explain: a word counts for more when it is rare across the pile.',
    'It makes a strong first filter for search and for finding keywords before you try heavier models.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the rare word scores at least 1.5 times the word used in every review', metric: 'ratio', op: 'gte', value: 1.5, means: 'the rare word stands out, so TF-IDF has picked out what is special about this review' },
      { when: 'the rare word scores less than 1.5 times the word used in every review', metric: 'ratio', op: 'lt', value: 1.5, means: 'the rare word is not standing out yet: it may be used in too many reviews or only once' },
    ],
    answerTheQuestion: 'The top-scoring words in a document are the ones that best tell it apart from the rest. They are good search terms and good labels for a group of documents.',
    nextAction: 'Read a handful of documents next to their top words to check they make sense, then use the words to tag, search or group your documents.',
  },
  fitsWhen: [
    'You need a fast start with no labels or training data.',
    'You must explain each score in one sentence to a busy reader.',
    'You want keywords or search terms before you try heavier models.',
  ],
  assumptions: [
    { text: 'Few rows are blank, since an empty text adds nothing.', check: 'few-missing' },
    { text: 'No text appears twice, because copies make their words look more common than they are.', check: 'no-duplicates' },
    { text: 'Spelling variants and typos are cleaned first, since each becomes its own word.' },
    { text: 'Use at least about 30 documents, so a word\'s spread across them means something.' },
  ],
  alternatives: [
    { id: 'lda-topic-model', pickWhen: 'When you want themes made of word groups, not single keywords.' },
    { id: 'embedding-clustering', pickWhen: 'When different wording for the same idea should count as a match.' },
  ],
  watchOutFor: [
    'It counts words, not meaning. "Not good" and "good" share a word, and two words for the same idea score as different things.',
    'Spelling variants and typos each become their own word, so clean the text first.',
    'A word that appears in just one document can get a high score without being useful.',
    'Scores depend on the whole pile. Adding many new documents changes the scores of old ones.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

rng = np.random.default_rng(42)
background = ["delivery", "price", "quality", "app", "support", "packaging", "update", "parcel"]
docs = []
for i in range(40):
    words = list(rng.choice(background, size=8)) + ["thanks"] * 3      # "thanks" is in every review
    if i < 6:
        words += ["refund"] * 2                                         # "refund" is in a few reviews
    docs.append(" ".join(words))

vec = TfidfVectorizer()
X = vec.fit_transform(docs).toarray()
vocab = vec.get_feature_names_out()
top = np.argsort(X[0])[::-1][:3]
for j in top:
    print(vocab[j], round(float(X[0, j]), 3))
print("idf refund:", round(float(vec.idf_[list(vocab).index("refund")]), 3), " idf thanks:", round(float(vec.idf_[list(vocab).index("thanks")]), 3))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which words set apart the one-star reviews from the rest of our reviews?',
      whatTheyDid: 'An analyst puts all one-star reviews into one long document and the other reviews into a second one. They run TF-IDF on the two documents and list the top 15 words of the first. Words such as "refund", "damaged" and "late" rise to the top, and the team routes those reviews to a faster support queue.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.feature_extraction.text.TfidfVectorizer' },
    { fullName: 'piskvorky/gensim', role: 'implements', module: 'gensim.models.TfidfModel' },
  ],
  sandbox: {
    prep: [
      'Remove blank rows and exact duplicate texts.',
      'Make the text lower case and fix obvious typos.',
      'Drop words such as "the" that appear in nearly every document.',
    ],
    sliderHelp: {
      docs: { meaning: 'How many reviews or documents sit in the pile.', fromData: 'Count the rows in your text column after removing blanks and duplicates.' },
      len: { meaning: 'How long each review is, in ordinary words.', fromData: 'Take the typical word count of a row in your text column.' },
      share: { meaning: 'Share of reviews that use the rare word you care about.', fromData: 'Count the rows that contain the word and divide by all rows.' },
      repeats: { meaning: 'How often a review repeats the rare word.', fromData: 'Count how many times the word appears in a row that has it.' },
    },
    kind: 'tf-idf', mode: 'real', headline: 'ratio',
    params: [
      slider('docs', 'Reviews in the pile', 10, 60, 10, 30),
      slider('len', 'Ordinary words per review', 20, 60, 10, 40),
      slider('share', 'Share of reviews that mention "refund"', 0.05, 0.5, 0.05, 0.15),
      slider('repeats', 'Times "refund" is written in those reviews', 1, 6, 1, 2),
    ],
    labels: { ratio: 'Score of "refund" divided by score of "thanks"', rareWeight: 'Score of "refund" (×100)', commonWeight: 'Score of "thanks" (×100)', rareIdf: 'Rarity number of "refund"', commonIdf: 'Rarity number of "thanks"' },
    compute: tfidfRun,
  },
};
export default detail;
