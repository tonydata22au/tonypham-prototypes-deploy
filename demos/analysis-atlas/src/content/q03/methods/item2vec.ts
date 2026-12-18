import type { MethodDetail } from '../../types';
import { barsOf } from '../sim';

const detail: MethodDetail = {
  id: 'item2vec',
  analogy: 'Words that appear in the same sentences end up with similar meaning. Treat a basket as a sentence and each item as a word. Items that keep turning up in the same baskets end up with similar number fingerprints, so "pasta" lands near "sauce".',
  formula: {
    latex: '\\sym{L}{\\mathcal{L}} = \\sum_{(i,j)} \\Big[ \\log \\sigma(\\sym{uv}{u_i^{\\top} v_j}) + \\sum_{k \\in \\text{random}} \\log \\sigma(-u_i^{\\top} v_k) \\Big]',
    symbols: {
      L: 'The score the model tries to push up while it learns',
      uv: 'How alike the fingerprint of item i is to that of item j (a dot product); training raises it for items that share a basket',
    },
  },
  howToUse: {
    inputs: ['A list of baskets (or sessions, or playlists), each a list of item ids', 'Enough baskets that each item appears dozens of times', 'A choice of fingerprint length, often 16 to 128 numbers'],
    steps: [
      'Treat each basket as a sentence of item ids. Skip the order, or use the whole basket as the window.',
      'Train a skip-gram model with negative sampling: raise the similarity for items in the same basket, lower it for random items.',
      'Read the fingerprint (embedding) of each item. Compare items by cosine similarity.',
      'Use the closest items for "customers also viewed", substitutes or the input to a recommender.',
    ],
  },
  keyMetrics: [
    { name: 'Similarity of two items', range: '−1 to +1', meaning: 'Cosine similarity of their fingerprints. Higher means they share more baskets.' },
    { name: 'Gap to random items', range: '0 to 2', meaning: 'Similarity of a true partner minus that of a random item. A clear gap shows the model has learned something.' },
    { name: 'Hit rate on held-out baskets', range: '0 to 1', meaning: 'How often a held-back item is in the top suggestions. The check that counts for recommendations.' },
  ],
  benefits: [
    'Handles huge catalogues where rules mining gets sparse, because it shares strength across similar items.',
    'Produces a reusable fingerprint for each item, which can feed other models.',
    'Finds items that are substitutes as well as ones bought together.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the gap is 0.5 or more', metric: 'gap', op: 'gte', value: 0.5, means: 'clear learning: true partners sit much closer than random items' },
      { when: 'the gap is 0.2 to 0.5', metric: 'gap', op: 'gte', value: 0.2, means: 'faint learning: partners sit a little closer, so add data or training' },
      { when: 'the gap is below 0.2', metric: 'gap', op: 'lt', value: 0.2, means: 'nothing learned yet: the fingerprints do not separate partners from random items' },
    ],
    answerTheQuestion: 'Items whose fingerprints are close tend to share baskets, so they are good candidates for "also bought" and "similar item" suggestions.',
    nextAction: 'Test the suggestions on held-out baskets, then run an A/B test against your current "also bought" before switching.',
  },
  watchOutFor: [
    'It needs lots of baskets per item. Items seen only a handful of times get poor fingerprints.',
    'A brand-new item has no fingerprint until it appears in baskets (the "cold start" problem).',
    'Close fingerprints mean the items share baskets, which can mean substitutes or companions. Check which.',
    'Training involves random choices, so set the seed and check that results are stable across runs.',
  ],
  python: {
    snippet: `import numpy as np
from gensim.models import Word2Vec

rng = np.random.default_rng(42)
groups = [["pasta", "sauce", "parmesan"], ["chips", "salsa", "soda"], ["shampoo", "conditioner", "soap"]]
baskets = []
for _ in range(900):
    g = groups[rng.integers(0, 3)]
    basket = [item for item in g if rng.random() < 0.8]
    if rng.random() < 0.2:
        basket.append(groups[rng.integers(0, 3)][rng.integers(0, 3)])  # a stray item
    baskets.append(basket)

# Item2Vec = skip-gram with negative sampling, with the whole basket as the window
model = Word2Vec(baskets, vector_size=16, window=10, min_count=1, sg=1, negative=5, epochs=30, seed=42, workers=1)
print(model.wv.most_similar("pasta", topn=3))
`,
    packages: ['numpy', 'gensim'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'OLX Europe', year: 2021,
      question: 'How do you suggest similar ads when many ads are new and have almost no clicks?',
      whatTheyDid: 'OLX Europe adopted an Item2Vec-style model for "similar to this" and home-feed recommendations. Each ad becomes a vector, learned from the items people viewed in the same session, and built from the ad\'s own content so that a brand-new ad still gets one.',
      outcome: 'A/B tests showed a 10 to 20% uplift in clicks and contacts from the affected sections. The best results came from combining it with collaborative filtering.',
      sourceTitle: 'Item2Vec: Neural Item Embeddings to enhance recommendations (OLX Engineering)',
      sourceUrl: 'https://tech.olx.com/item2vec-neural-item-embeddings-to-enhance-recommendations-1fd948a6f293',
    },
    {
      kind: 'typical',
      question: 'Which products are close substitutes when an item is out of stock?',
      whatTheyDid: 'A retailer trains item fingerprints on a year of baskets. When an item is out of stock, the app suggests the nearest item in fingerprint space that is in stock.',
    },
  ],
  repos: [
    { fullName: 'piskvorky/gensim', role: 'implements', module: 'gensim.models.Word2Vec (skip-gram with negative sampling, as Item2Vec uses)' },
    { fullName: 'yudi-mars/daisyRec', role: 'business-example', note: 'Lists Item2Vec among the models it benchmarks for recommendation' },
  ],
  keyPaper: { title: 'Item2Vec: Neural Item Embedding for Collaborative Filtering', authors: 'Oren Barkan et al.', year: 2016, url: 'https://arxiv.org/abs/1603.04259' },
  fitsWhen: ["The catalogue is huge and rules mining gets sparse.", "You want a reusable fingerprint for each item.", "You want to find substitutes as well as items bought together."],
  assumptions: [
    { text: "Each item appears in dozens of baskets or more, or its fingerprint is poor." },
    { text: "A brand-new item has no fingerprint until it appears in baskets." },
    { text: "Training involves random choices, so set the seed and check results are stable." },
  ],
  alternatives: [
    { id: "association-rules", pickWhen: "When you want simple, explainable if-then rules." },
    { id: "apriori", pickWhen: "When you only need the list of common combinations." },
  ],
  sandbox: {
    prep: ["Turn each order into a list of item ids.", "Drop items that appear in fewer than a few dozen baskets.", "Set a random seed so results can be repeated."],
    kind: 'item2vec', mode: 'illustrative', headline: 'gap',
    params: [
      { key: 'pull', label: 'How strongly two items share baskets', min: 0, max: 1, step: 0.05, default: 0.7, meaning: "How often two items land in the same basket.", fromData: "Count baskets holding both items and compare with how often each appears alone." },
      { key: 'baskets', label: 'Number of baskets', min: 100, max: 2000, step: 100, default: 500, meaning: "How many baskets the model learns from.", fromData: "The number of distinct order ids in your transaction table." },
      { key: 'dim', label: 'Fingerprint length (numbers per item)', min: 2, max: 64, step: 2, default: 16, meaning: "How many numbers describe each item. More numbers capture more detail.", fromData: 'Count the distinct items in your file; start near 16 for a few hundred, more as the count grows.' },
      { key: 'passes', label: 'Training passes', min: 1, max: 20, step: 1, default: 5, meaning: "How many times the model reads through all baskets.", fromData: 'Count the baskets in your file; start with five passes, add more if similar items still look unrelated.' },
    ],
    labels: { gap: 'Gap to random items', partner: 'Similarity to its partner', random: 'Similarity to a random item' },
    // Illustrative: both similarities are made-up curves of data and training, with noise that shrinks as the fingerprint grows.
    compute: (p, rng) => {
      const jitterPartner = rng.normal(), jitterRandom = rng.normal();
      const learned = 1 - Math.exp(-(p.baskets * p.passes) / 2000), noise = 0.5 / Math.sqrt(p.dim);
      const partner = Math.tanh(2 * p.pull * learned) + noise * jitterPartner * 0.5;
      const random = noise * jitterRandom * 0.5;
      return { values: { partner, random, gap: partner - random }, chart: barsOf([['Partner item', partner], ['Random item', random]]) };
    },
  },
};
export default detail;
