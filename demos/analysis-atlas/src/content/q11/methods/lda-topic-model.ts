import type { MethodDetail } from '../../types';
import { gainLabels, gainRules, ldaRun, textSliders } from '../sim';

const detail: MethodDetail = {
  id: 'lda-topic-model',
  analogy: 'Imagine a pile of newspaper clippings with no section labels. You notice that "goal", "match" and "coach" tend to turn up together, and so do "vote", "party" and "minister". LDA does this sorting by counting. It finds the word groups, then says each clipping is, say, 70% sport and 30% politics.',
  formula: {
    latex: '\\sym{p}{p}(w \\mid d) = \\sum_{k=1}^{\\sym{K}{K}} \\sym{theta}{\\theta_{d,k}} \\, \\sym{phi}{\\phi_{k,w}}',
    symbols: {
      p: 'The chance that document d uses word w',
      K: 'The number of topics, which you choose before you start',
      theta: 'How much of document d is about topic k (each document\'s topic mix adds up to 1)',
      phi: 'How likely word w is within topic k (each topic\'s word list adds up to 1)',
    },
    substituted: (o) => `\\text{keyword rule} = ${o.values.baseline.toFixed(0)}\\%`,
  },
  howToUse: {
    inputs: ['A set of documents, ideally hundreds or more', 'A number of topics to look for, chosen by you', 'Cleaned text: lower case, with very common words removed'],
    steps: [
      'Clean the text and turn each document into a count of its words.',
      'Pick a number of topics, such as 5 to 20, and fit LDA. It repeatedly adjusts topic word lists and document mixes until they explain the counts.',
      'Print the top 10 words of each topic and give each topic a plain name by reading them.',
      'Read a few documents with a high share of each topic. If a topic makes no sense, change the number of topics and fit again.',
    ],
  },
  keyMetrics: [
    { name: 'Topic share per document', range: '0 to 1, adds to 1', meaning: 'How much of the document is about each topic.' },
    { name: 'Top words per topic', range: 'a list of words', meaning: 'The words that define a topic. You name the topic by reading them.' },
    { name: 'Coherence', range: 'higher is better', meaning: 'A score for how well the top words of a topic belong together. Use it to compare numbers of topics.' },
  ],
  benefits: [
    'It needs no labels: it finds the themes by itself.',
    'Each document gets a mix of topics, which fits long texts that cover several subjects.',
    'It is a well-known method with mature, free tools.',
  ],
  interpretingResults: {
    rules: gainRules('the topics sort texts far better than one keyword rule', 'a single keyword rule already sorts the texts about as well, so topics add little here', 10),
    answerTheQuestion: 'Each topic is a list of words that go together. If the lists read as clear subjects, they tell you what people talk about and how much of the pile each subject takes up.',
    nextAction: 'Name each topic, check it against a few real documents, then track how topic shares change over time or between customer groups.',
  },
  fitsWhen: [
    'You have no labels and want themes to emerge by themselves.',
    'Your documents are long and each one covers several subjects.',
    'You want a well-known method with mature, free tools.',
  ],
  assumptions: [
    { text: 'You choose the number of topics yourself, and different numbers give different answers.' },
    { text: 'Texts are long enough to share words: very short texts such as tweets do badly.' },
    { text: 'Use at least about 200 documents, because fewer give unstable topics.' },
    { text: 'Few rows are blank, since an empty text adds nothing.', check: 'few-missing' },
    { text: 'No text appears twice, because copies inflate the topic they belong to.', check: 'no-duplicates' },
  ],
  alternatives: [
    { id: 'bertopic', pickWhen: 'When texts are short or the same idea is worded in many ways.' },
    { id: 'tf-idf', pickWhen: 'When you only need the distinctive keywords, not whole topics.' },
  ],
  watchOutFor: [
    'You must choose the number of topics, and different numbers give different answers.',
    'It works on word counts, so it struggles with very short texts such as tweets.',
    'Topics can be vague or mixed. A topic is only useful if you can name it.',
    'Results change from run to run unless you fix the random seed.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.decomposition import LatentDirichletAllocation
from sklearn.feature_extraction.text import CountVectorizer

rng = np.random.default_rng(42)
sport = ["goal", "match", "coach", "team", "season"]
politics = ["vote", "party", "minister", "law", "election"]
docs = []
for _ in range(60):
    topic = sport if rng.random() < 0.5 else politics
    docs.append(" ".join(rng.choice(topic, size=12)))

vec = CountVectorizer()
X = vec.fit_transform(docs)
lda = LatentDirichletAllocation(n_components=2, random_state=42).fit(X)
vocab = vec.get_feature_names_out()
for k, comp in enumerate(lda.components_):
    print("topic", k, [vocab[i] for i in comp.argsort()[::-1][:5]])
print("first document mix:", lda.transform(X[:1]).round(2))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    { kind: 'case', org: "Vaishnav, Neethinayagam, Khaire and Woo (academic researchers)", year: 2024, question: "What common themes run through the very large public database of consumer complaints to the US Consumer Financial Protection Bureau?", whatTheyDid: "The authors built a platform on the CFPB Complaint Database that applies Latent Dirichlet Allocation to uncover common themes in the complaints, alongside models that predict how companies respond.", sourceTitle: "Predictive Analysis of CFPB Consumer Complaints Using Machine Learning (arXiv)", sourceUrl: "https://arxiv.org/abs/2407.06399" },
    
    {
      kind: 'typical',
      question: 'What are customers writing about in 20,000 open-ended survey answers?',
      whatTheyDid: 'An analyst removes common words, fits LDA with 8 topics and reads the top words of each. Five topics are clear (delivery, price, app, support, packaging) and three are mixed. They merge the mixed ones, then report what share of answers is mostly about each subject.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.decomposition.LatentDirichletAllocation' },
    { fullName: 'piskvorky/gensim', role: 'implements', module: 'gensim.models.LdaModel' },
  ],
  sandbox: {
    prep: [
      'Remove blank rows and duplicate texts.',
      'Make the text lower case and drop very common words.',
      'Delete boilerplate such as signatures and survey headers.',
    ],
    kind: 'lda-topic-model', mode: 'illustrative', headline: 'gain',
    params: textSliders('Share of texts with none of their topic\'s keywords', 'Very short or messy texts', undefined),
    labels: gainLabels('One keyword rule', 'LDA topics'),
    // Illustrative: the keyword rule's accuracy is exact on the simulated texts; the LDA score is a made-up weight, not the fitted model.
    compute: ldaRun,
  },
};
export default detail;
