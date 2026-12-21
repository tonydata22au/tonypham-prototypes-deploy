import type { MethodDetail } from '../../types';
import { bendSlider, colsSlider, gainRules, mapRun, noiseSlider, rowsSlider, tex } from '../simDr';

const detail: MethodDetail = {
  id: 'svd',
  analogy: 'Picture a big grid of film ratings, with people down the side and films across the top. SVD finds a few "tastes" that explain most of the grid, for example "likes slow dramas" or "likes big action". Each person is a mix of tastes and each film is a mix of tastes, so you can store the tastes instead of the whole grid.',
  formula: {
    latex: '\\sym{X}{X} \\approx \\sym{U}{U}_k\\,\\sym{S}{\\Sigma}_k\\,\\sym{V}{V}_k^{\\top}',
    symbols: {
      X: 'The table of numbers, rows by columns',
      U: 'How strongly each row shows each of the k patterns',
      S: 'How strong each pattern is, from the strongest to the weakest',
      V: 'How strongly each column belongs to each of the k patterns',
    },
    substituted: (o) => `\\text{on centred numbers SVD gives the PCA map: } ${tex(o.values.baseline, 0)}\\%\\text{ of close neighbours kept}`,
  },
  howToUse: {
    inputs: ['A table of numbers, often large and mostly zeros (word counts, ratings, clicks)', 'The number of patterns k to keep', 'For ratings with gaps: a method for the missing cells, because plain SVD needs every cell'],
    steps: [
      'Decide whether to centre the columns. Centre them when you want PCA. Do not centre sparse counts, so the zeros stay zeros.',
      'Run a truncated SVD for the top k patterns only, which is much faster than the full thing on a big table.',
      'Plot the strength of each pattern and keep the patterns before the drop.',
      'Use the row and column weights as a compact description, for search by meaning, recommendations or compression.',
    ],
  },
  keyMetrics: [
    { name: 'Singular values', range: '0 or more', meaning: 'How strong each pattern is. A sharp drop after the first few means a few patterns explain the table.' },
    { name: 'Share of the table kept', range: '0 to 100%', meaning: 'How much of the total size of the table the first k patterns hold. It plays the role that variety plays in PCA.' },
    { name: 'Reconstruction error', range: '0 or more', meaning: 'How far the rebuilt table is from the original. A small error means k patterns are enough.' },
  ],
  benefits: [
    'Compresses a large table into a few patterns with a known, small loss.',
    'Handles big, sparse tables such as word counts, where PCA cannot centre the data.',
    'Gives patterns for rows and columns together, which suits recommendations and topic search.',
  ],
  interpretingResults: {
    rules: gainRules(
      'keeps more close neighbours',
      'SVD keeps clearly more of each row\'s close neighbours than PCA',
      'SVD gives the same map as PCA, because on centred numbers they are the same calculation'),
    answerTheQuestion: 'Yes, a table can be described by a few patterns, and the strength of each pattern tells you how many to keep. On centred columns the result is exactly PCA, so SVD adds a method only when the table is large or sparse, or has no natural centre.',
    nextAction: 'Plot the pattern strengths and pick k at the drop. For ratings with many gaps, move to a factorisation built for missing cells. For readable parts, try NMF.',
  },
  fitsWhen: [
    'Your table is big and mostly zeros, such as word counts.',
    'You want patterns for rows and columns together, for recommendations or topic search.',
    'You want to compress a table with a known, small loss.',
  ],
  assumptions: [
    { text: 'No blank cells: plain SVD cannot take missing values, and filling them with zero invents ratings of zero.', check: 'few-missing' },
    { text: 'The patterns carry positive and negative weights, so they are hard to name.' },
    { text: 'Centre the columns unless the table is sparse, or the first pattern mostly reflects overall size.' },
    { text: 'You choose how many patterns to keep. Use at least 50 rows.' },
  ],
  alternatives: [
    { id: 'pca', pickWhen: 'When your table is dense and you want centred, easy-to-explain components.' },
    { id: 'nmf', pickWhen: 'When every number is zero or more and you want readable building blocks.' },
  ],
  watchOutFor: [
    'Plain SVD cannot take missing cells. Filling them with zero invents ratings of zero.',
    'The patterns can have both positive and negative weights, so they are hard to name.',
    'Without centring, the first pattern mostly reflects the overall size of the numbers, not the differences between rows.',
    'The sign of each pattern is arbitrary, as in PCA.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.decomposition import TruncatedSVD

rng = np.random.default_rng(42)
tastes = rng.normal(size=(3, 40))                       # 3 hidden tastes across 40 films
people = rng.normal(size=(100, 3))                      # how much each of 100 people has each taste
X = people @ tastes + rng.normal(0, 0.3, size=(100, 40))

svd = TruncatedSVD(n_components=6, random_state=42).fit(X)
print("pattern strengths:", svd.singular_values_.round(1))
print("share of the table kept (%):", (100 * svd.explained_variance_ratio_).round(1))
for k in (1, 3, 6):
    Z = TruncatedSVD(n_components=k, random_state=42).fit(X)
    err = np.linalg.norm(X - Z.inverse_transform(Z.transform(X))) / np.linalg.norm(X)
    print(f"k={k}: relative rebuild error = {err:.3f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Yahoo Research and AT&T Labs (Netflix Prize)', year: 2009,
      question: 'How can a service predict films a user will like from a sparse table of past ratings?',
      whatTheyDid: 'Koren, Bell and Volinsky describe matrix factorization, an SVD-style method that maps users and items to shared latent factors, and its use in the Netflix Prize competition.',
      sourceTitle: 'Matrix Factorization Techniques for Recommender Systems (IEEE Computer)',
      sourceUrl: 'https://www.cs.columbia.edu/%7Eblei/fogm/2023F/readings/KorenBellVolinsky2009.pdf',
    },
    {
      kind: 'typical',
      question: 'Which support tickets are about the same problem, even when they use different words?',
      whatTheyDid: 'An analyst builds a table of word counts per ticket and runs a truncated SVD with 100 patterns. Tickets about "refund" and "money back" land near each other, so a search by meaning returns both.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.decomposition.TruncatedSVD' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.linalg.svd' },
  ],
  sandbox: {
    prep: ['Fill or flag blank cells before you fit.', 'Centre the columns if the table is not sparse.', 'Divide counts by row totals, or use TF-IDF for text.'],
    kind: 'svd', mode: 'illustrative', headline: 'gain',
    params: [bendSlider(), noiseSlider(), colsSlider(), rowsSlider()],
    labels: { gain: 'Extra close neighbours kept vs plain PCA (points)', baseline: 'Plain PCA, close neighbours kept (%)', methodScore: 'SVD on centred numbers, close neighbours kept (%)' },
    // Illustrative: SVD of centred numbers is the same calculation as PCA, so the gain is exactly 0 by design; the sandbox only shows PCA's exact baseline.
    compute: (p, rng) => mapRun(p, rng, () => 0),
  },
};
export default detail;
