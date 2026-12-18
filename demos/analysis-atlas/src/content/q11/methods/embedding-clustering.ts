import type { MethodDetail } from '../../types';
import { embedRun, gainLabels, gainRules, textSliders } from '../sim';

const detail: MethodDetail = {
  id: 'embedding-clustering',
  analogy: 'Imagine giving every sentence a home address on a map, where sentences with similar meaning live on the same street. "My parcel is late" and "the courier has not come" end up neighbours, though they share no words. Grouping or searching then just means finding who lives nearby.',
  formula: {
    latex: '\\cos(\\sym{a}{\\mathbf{a}}, \\sym{b}{\\mathbf{b}}) = \\frac{\\mathbf{a} \\cdot \\mathbf{b}}{\\lVert \\mathbf{a} \\rVert \\, \\lVert \\mathbf{b} \\rVert}',
    symbols: {
      a: 'The list of numbers (the embedding) that stands for the first text',
      b: 'The list of numbers (the embedding) that stands for the second text',
    },
    substituted: (o) => `\\text{shared-word match} = ${o.values.baseline.toFixed(0)}\\%`,
  },
  howToUse: {
    inputs: ['A list of texts, such as comments, tickets or help pages', 'A sentence-embedding model that turns each text into a list of numbers', 'A clustering method, or a query if you want to search by meaning'],
    steps: [
      'Run every text through the embedding model and save the numbers it returns.',
      'To group texts, cluster the embeddings. To search, embed the question too and take the texts with the highest cosine score.',
      'Read a few texts from each group and give the group a plain name. Check the closest matches of a few test questions.',
      'For retrieval-augmented generation (RAG), pass the best matching texts to a language model as the context for its answer.',
    ],
  },
  keyMetrics: [
    { name: 'Cosine similarity', range: '-1 to 1', meaning: 'How close in meaning two texts are. Closer to 1 means more alike.' },
    { name: 'Cluster size', range: '1 or more texts', meaning: 'How many texts sit in a group. Very small groups may be noise.' },
    { name: 'Hit rate of search', range: '0 to 100%', meaning: 'For test questions, the share where the right text is in the top few results.' },
  ],
  benefits: [
    'It matches meaning, not exact words, so different wording still lands together.',
    'One set of embeddings serves grouping, search and RAG.',
    'It works on many languages with the right model.',
  ],
  interpretingResults: {
    rules: gainRules('matching by meaning finds far more of the right texts than matching on shared words', 'matching on shared words already finds about as many, so embeddings add little here', 10),
    answerTheQuestion: 'Texts in the same group, or ranked near the top for a query, mean about the same thing. The size of each group shows how common that idea is.',
    nextAction: 'Try ten real questions and read the top five results for each. If they are wrong, change the model or the way you cut the texts into pieces.',
  },
  fitsWhen: [
    'You want matching by meaning, not by exact words.',
    'You want one set of embeddings for grouping, search and answering questions from your texts.',
    'Your texts may be in several languages.',
  ],
  assumptions: [
    { text: 'The embedding model knows your language and subject, because it decides what "similar" means.' },
    { text: 'Long texts are cut into shorter pieces, so details are not lost.' },
    { text: 'You set the clustering settings, such as the number of groups, and different settings give different groups.' },
    { text: 'Use at least about 200 texts.' },
    { text: 'Few rows are blank, since an empty text adds nothing.', check: 'few-missing' },
    { text: 'No text appears twice, because copies make a group look bigger than it is.', check: 'no-duplicates' },
  ],
  alternatives: [
    { id: 'bertopic', pickWhen: 'When you want each group named automatically by its most telling words.' },
    { id: 'tf-idf', pickWhen: 'When shared words already tell texts apart and you need a fast, easy-to-explain result.' },
  ],
  watchOutFor: [
    'The embedding model decides what "similar" means, and it can put opposites close together, such as "love it" and "hate it".',
    'Long texts are squeezed into one list of numbers, so details get lost. Cut long texts into shorter pieces.',
    'Clustering needs settings, such as the number of groups, and different settings give different groups.',
    'In RAG, a wrong match leads to a confident wrong answer. Always show the source texts.',
  ],
  python: {
    snippet: `import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.cluster import KMeans

rng = np.random.default_rng(42)
texts = ["my parcel is late", "the courier has not come", "package arrived damaged",
         "app keeps crashing", "cannot log in to the app", "the app freezes on start",
         "too expensive", "price went up again", "cheaper elsewhere"]
model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
emb = model.encode(texts, normalize_embeddings=True)
labels = KMeans(n_clusters=3, n_init=10, random_state=42).fit_predict(emb)
for lab in sorted(set(labels)):
    print(lab, [t for t, l in zip(texts, labels) if l == lab])
query = model.encode(["where is my order"], normalize_embeddings=True)[0]
print("closest:", texts[int(np.argmax(emb @ query))])
`,
    packages: ['numpy', 'sentence-transformers', 'scikit-learn'],
  },
  realWorldExamples: [
    { kind: 'case', org: "A healthcare system in Wisconsin, USA (study by Islam and colleagues)", year: 2025, question: "What are patients complaining about in short free-text survey feedback?", whatTheyDid: "The authors analysed 439 survey responses, isolated complaints with a keyword filter, and compared LDA, GSDMM and BERTopic with kBERT, which clusters BERT embeddings with k-means.", sourceTitle: "Contextual Embedding-based Clustering to Identify Topics for Healthcare Service Improvement (arXiv)", sourceUrl: "https://arxiv.org/abs/2504.14068" },
    
    {
      kind: 'typical',
      question: 'Our help centre has 800 articles. Which ones say the same thing, and which questions have no article?',
      whatTheyDid: 'A team embeds every article and every search query from the last quarter. Articles that sit very close are merged into one. Queries with no article nearby are listed as gaps, and the writers fill the top 20.',
    },
  ],
  repos: [
    { fullName: 'UKPLab/sentence-transformers', role: 'implements', module: 'sentence_transformers.SentenceTransformer' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.cluster.KMeans' },
    { fullName: 'scikit-learn-contrib/hdbscan', role: 'implements', module: 'hdbscan.HDBSCAN' },
  ],
  sandbox: {
    prep: [
      'Remove blank rows and duplicate texts.',
      'Cut long texts into pieces of a few sentences.',
      'Keep a text id next to each piece, so you can find its source.',
    ],
    sliderHelp: {
      ambiguity: { meaning: 'Share of texts that share no words with others on the same idea.', fromData: 'Pick 20 pairs of same-meaning rows in your text column; count the pairs that share no words.' },
      noise: { meaning: 'How short, informal or full of slang the texts are.', fromData: 'Count the rows in your text column under 5 words, then divide by all rows.' },
    },
    kind: 'embedding-clustering', mode: 'illustrative', headline: 'gain',
    params: textSliders('Share of texts that use none of the shared words', 'Short and informal texts', undefined),
    labels: gainLabels('Shared-word match', 'Embedding clusters'),
    // Illustrative: the shared-word rule's accuracy is exact on the simulated texts; the embedding score is a made-up weight, not a real model.
    compute: embedRun,
  },
};
export default detail;
