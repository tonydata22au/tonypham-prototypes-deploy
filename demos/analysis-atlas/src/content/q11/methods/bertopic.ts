import type { MethodDetail } from '../../types';
import { bertopicRun, gainLabels, gainRules, textSliders } from '../sim';

const detail: MethodDetail = {
  id: 'bertopic',
  analogy: 'Picture each comment as a pin on a big map where comments that mean the same thing sit close together, even if they use different words. BERTopic finds the crowded neighbourhoods on that map, and then names each one by the words that are most special to it.',
  formula: {
    latex: '\\text{c-TF-IDF}(\\sym{t}{t},\\sym{c}{c}) = \\sym{f}{f_{t,c}} \\times \\ln\\left(1 + \\frac{\\sym{A}{A}}{\\sym{g}{f_t}}\\right)',
    symbols: {
      t: 'A word',
      c: 'One cluster of comments, treated as a single long document',
      f: 'How often word t appears in cluster c',
      A: 'The average number of words per cluster',
      g: 'How often word t appears across all clusters',
    },
    substituted: (o) => `\\text{keyword rule} = ${o.values.baseline.toFixed(0)}\\%`,
  },
  howToUse: {
    inputs: ['A list of short or medium texts, such as comments, tickets or answers', 'A sentence-embedding model, which the library downloads for you', 'A minimum cluster size so tiny groups are not called topics'],
    steps: [
      'Turn each text into a list of numbers that captures its meaning, using a sentence-embedding model.',
      'Squash those numbers to a few dimensions and group nearby texts into clusters. Texts that fit nowhere are set aside as noise.',
      'Score the words in each cluster with a TF-IDF that treats the whole cluster as one document, and keep the top words as the topic name.',
      'Read the topics and a few texts from each, and merge or rename the ones that overlap.',
    ],
  },
  keyMetrics: [
    { name: 'Topic size', range: '1 or more texts', meaning: 'How many texts fall in each topic. Small topics may be noise.' },
    { name: 'Share of texts left as noise', range: '0 to 100%', meaning: 'Texts that did not fit any topic. A very high share means the settings are too strict.' },
    { name: 'Top words per topic', range: 'a list of words', meaning: 'The words that name the topic. You check them against real texts.' },
  ],
  benefits: [
    'It groups by meaning, so "late parcel" and "arrived after the date" land together.',
    'It works well on short texts where word-counting topic models struggle.',
    'You do not have to pick the number of topics up front.',
  ],
  interpretingResults: {
    rules: gainRules('the meaning-based topics sort texts far better than one keyword rule', 'a single keyword rule already sorts these texts about as well, so a topic model may be more than you need', 10),
    answerTheQuestion: 'Each topic is a group of comments that mean about the same thing, named by its most telling words. The size of each group shows what people talk about most.',
    nextAction: 'Name the five biggest topics, read ten comments from each, and check that each name fits before you share the result.',
  },
  fitsWhen: [
    'Your texts are short, such as chat messages or survey answers.',
    'Different words often mean the same thing in your texts.',
    'You do not know how many topics to expect.',
  ],
  assumptions: [
    { text: 'Set a minimum group size so tiny groups are not called topics.' },
    { text: 'Your texts are in a language the embedding model knows, because it decides what "similar" means.' },
    { text: 'Expect some texts to be left as noise; check how many.' },
    { text: 'Use at least about 300 texts.' },
    { text: 'Few rows are blank, since an empty text adds nothing.', check: 'few-missing' },
    { text: 'No text appears twice, because copies inflate the topic they belong to.', check: 'no-duplicates' },
  ],
  alternatives: [
    { id: 'lda-topic-model', pickWhen: 'When texts are long and you want each document described as a mix of topics.' },
    { id: 'embedding-clustering', pickWhen: 'When you also want to search by meaning or set the number of groups yourself.' },
  ],
  watchOutFor: [
    'Many texts can end up as "noise". Check how many, and tune the cluster settings.',
    'It needs a computer that can run an embedding model, and runs vary unless you fix the seed.',
    'The embedding model decides what "similar" means. A model trained on other languages or topics can group texts oddly.',
    'Topic names come from words, so they can read as a bag of terms. A person still has to name them.',
  ],
  python: {
    snippet: `import numpy as np
from bertopic import BERTopic

rng = np.random.default_rng(42)
subjects = {
    "delivery": ["late parcel", "package arrived damaged", "courier never came", "delivery took two weeks"],
    "app": ["app keeps crashing", "login screen freezes", "update broke the app", "cannot open the app"],
    "price": ["too expensive", "price went up again", "cheaper elsewhere", "not worth the money"],
}
docs = []
for _ in range(80):
    s = list(subjects)[rng.integers(0, 3)]
    docs.append(str(rng.choice(subjects[s])) + " " + str(rng.choice(subjects[s])))

topic_model = BERTopic(min_topic_size=8)
topics, probs = topic_model.fit_transform(docs)
print(topic_model.get_topic_info().head())
`,
    packages: ['numpy', 'bertopic'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'What do customers complain about in 50,000 short support chat messages?',
      whatTheyDid: 'A team embeds every message, clusters them with BERTopic and reads the top words of the 15 biggest topics. Three topics turn out to be about login problems the team had counted as separate issues. They merge them and fix the login flow first.',
    },
  ],
  repos: [
    { fullName: 'MaartenGr/BERTopic', role: 'implements', module: 'bertopic.BERTopic' },
  ],
  sandbox: {
    prep: [
      'Remove blank rows and duplicate texts.',
      'Strip links, signatures and boilerplate, and keep the wording otherwise.',
      'Check that most texts use a language your embedding model supports.',
    ],
    sliderHelp: {
      noise: { meaning: 'How many texts are only a few words long.', fromData: 'Count the rows in your text column under 8 words, then divide by all rows.' },
    },
    kind: 'bertopic', mode: 'illustrative', headline: 'gain',
    params: textSliders('Share of texts with none of their topic\'s keywords', 'Very short texts', undefined),
    labels: gainLabels('One keyword rule', 'BERTopic'),
    // Illustrative: the keyword rule's accuracy is exact on the simulated texts; the BERTopic score is a made-up weight, not a fitted model.
    compute: bertopicRun,
  },
};
export default detail;
