import type { MethodDetail } from '../../types';
import { gainRules, gapSlider, groupsSlider, illustrate, oddSlider, perSlider, sat, spreadSlider, unitSlider } from '../sim';

const detail: MethodDetail = {
  id: 'deep-embedded-clustering',
  analogy: 'Sorting a pile of photos by their raw pixel values would put a dark cat next to a dark coat. DEC first teaches a neural network to describe each photo with a short, meaningful summary. It then nudges that summary, step by step, so photos of the same kind cluster tighter and different kinds move apart.',
  formula: {
    latex: '\\sym{L}{L} = \\mathrm{KL}(P \\Vert Q) = \\sum_{i}\\sum_{j} \\sym{p}{p_{ij}} \\log \\frac{\\sym{p}{p_{ij}}}{\\sym{q}{q_{ij}}},\\qquad \\sym{q}{q_{ij}} \\propto \\bigl(1 + \\lVert \\sym{z}{z_i} - \\sym{mu}{\\mu_j} \\rVert^2\\bigr)^{-1}',
    symbols: {
      L: 'The training loss. It is small when each row\'s soft group shares match a sharpened version of themselves',
      q: 'How close row i is to group centre j, turned into a share (the soft assignment)',
      p: 'A sharpened target: the same shares, squared and rescaled, so confident rows become more confident',
      z: 'The short summary (embedding) the network gives to row i',
      mu: 'The centre of group j, in the summary space',
    },
  },
  howToUse: {
    inputs: ['Raw data such as images, text vectors or many-column records', 'The number of groups', 'A computer that can train a small neural network (a GPU helps for images)'],
    steps: [
      'Train an autoencoder: a network that squeezes each row to a short summary and rebuilds it. Stop when the rebuilt rows are close to the originals.',
      'Run K-means on the summaries to place the starting group centres.',
      'Train the encoder and centres together on the sharpening loss until the labels stop changing.',
      'Check the groups on a sample of real rows (look at images or text in each group), because the method cannot tell you whether they mean anything.',
    ],
  },
  keyMetrics: [
    { name: 'Rows that changed group', range: '0 to 100% per round', meaning: 'Training stops when this falls below a small threshold such as 0.1%.' },
    { name: 'Rebuild error of the autoencoder', range: '0 or more', meaning: 'How well the summary keeps the information. A high error means the summaries are poor, so the groups will be too.' },
    { name: 'Silhouette in the summary space', range: '-1 to 1', meaning: 'How clearly the groups separate after training. Compare it before and after.' },
  ],
  benefits: [
    'Finds groups in raw data, such as images and long text vectors, where K-means on the columns fails.',
    'Learns the summary and the groups together, so the summary is shaped for grouping.',
    'Gives each row soft shares as well as a hard label.',
  ],
  interpretingResults: {
    rules: gainRules(
      'the raw columns are tangled, and after training the network places clearly more rows in the right group than K-means on the raw columns',
      'the raw columns already separate the groups, or the network has barely trained, so plain K-means gives much the same groups'),
    answerTheQuestion: 'Yes, you get groups in data whose raw columns say little, but you must check by eye that the groups mean something.',
    nextAction: 'Open a sample of rows from each group. If you can name each group, keep going; if not, change the summary size or the number of groups.',
  },
  fitsWhen: [
    'Your data is raw images or text where single columns say little.',
    'K-means on the raw columns fails.',
    'You want soft shares as well as a hard label.',
  ],
  assumptions: [
    { text: 'You know the number of groups in advance. A wrong number gives tidy groups that mean nothing.' },
    { text: 'You train the summary network properly first, because poor starting centres give poor groups.' },
    { text: 'You have the computing power to train a network. A graphics card helps for images. Use at least 1,000 rows.' },
    { text: 'You check groups by hand: a confident label is not a correct label.' },
  ],
  alternatives: [
    { id: 'k-means', pickWhen: 'When your columns already hold meaningful numbers.' },
    { id: 'spectral-clustering', pickWhen: 'When shapes are twisted and you can link rows by similarity.' },
  ],
  watchOutFor: [
    'It needs the number of groups in advance, and a wrong number gives groups that look tidy but mean nothing.',
    'Poor starting centres lead to poor final groups. Train the autoencoder properly first.',
    'It can make wrong groups tighter and more confident. A confident label is not a correct label.',
    'It is slower than K-means, needs tuning, and results change a little from run to run.',
  ],
  python: {
    snippet: `import numpy as np
import torch
from torch import nn
from sklearn.cluster import KMeans

rng = np.random.default_rng(42)
torch.manual_seed(42)

truth = np.repeat(np.arange(3), 200)                            # 3 hidden groups
latent = np.array([[0, 0], [4, 0], [2, 3.5]])[truth] + rng.normal(0, 0.6, (600, 2))
X = np.tanh(latent @ rng.normal(0, 1, (2, 20))) + rng.normal(0, 0.1, (600, 20))   # 20 tangled raw columns
X = torch.tensor(X, dtype=torch.float32)

enc = nn.Sequential(nn.Linear(20, 32), nn.ReLU(), nn.Linear(32, 2))
dec = nn.Sequential(nn.Linear(2, 32), nn.ReLU(), nn.Linear(32, 20))
opt = torch.optim.Adam(list(enc.parameters()) + list(dec.parameters()), lr=1e-2)
for _ in range(300):                                            # step 1: learn a 2-number summary of each row
    opt.zero_grad()
    nn.functional.mse_loss(dec(enc(X)), X).backward()
    opt.step()

with torch.no_grad():
    z = enc(X).numpy()
km = KMeans(n_clusters=3, n_init=10, random_state=42).fit(z)    # step 2: place the starting centres
mu = nn.Parameter(torch.tensor(km.cluster_centers_, dtype=torch.float32))

def soft_assign(z):                                             # closeness of each row to each centre, as shares
    q = 1.0 / (1.0 + torch.cdist(z, mu) ** 2)
    return q / q.sum(dim=1, keepdim=True)

opt2 = torch.optim.Adam(list(enc.parameters()) + [mu], lr=1e-3)
for _ in range(100):                                            # step 3: sharpen the groups
    q = soft_assign(enc(X))
    p = q ** 2 / q.sum(dim=0)
    p = (p / p.sum(dim=1, keepdim=True)).detach()
    loss = nn.functional.kl_div(q.log(), p, reduction="batchmean")
    opt2.zero_grad()
    loss.backward()
    opt2.step()

labels = soft_assign(enc(X)).argmax(dim=1).detach().numpy()
agree = sum(np.bincount(truth[labels == g]).max() for g in set(labels)) / len(labels)
print("rows per group:", np.bincount(labels))
print(f"rows in a group that is mostly one hidden group: {agree:.0%}")
`,
    packages: ['numpy', 'torch', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'What kinds of product photos do we have in a catalogue of 200,000 images with no labels?',
      whatTheyDid: 'A team turns each photo into a vector with a pre-trained image model, trains DEC with 12 groups on those vectors, and has a merchandiser look at 20 photos per group. Groups that make sense become new browse categories; the rest are merged or dropped.',
    },
  ],
  repos: [
    { fullName: 'XifengGuo/DEC-keras', role: 'implements', module: 'DEC.DEC' },
  ],
  keyPaper: { title: 'Unsupervised Deep Embedding for Clustering Analysis', authors: 'Junyuan Xie et al.', year: 2015, url: 'https://arxiv.org/abs/1511.06335' },
  sandbox: {
    prep: ['Convert images or text to numbers the network can read.', 'Hold out a sample to check the groups by hand.', 'Fix a random seed so you can repeat the run.'],
    sliderHelp: {
      epochs: { meaning: 'How long the network trains; zero means not at all.', fromData: 'Count the passes through your data (epochs) you set in your training tool.' },
    },
    kind: 'deep-embedded-clustering', mode: 'illustrative', headline: 'gain',
    params: [groupsSlider(), gapSlider(4), spreadSlider(1), oddSlider('How tangled the raw columns are (0 = already clean)', 0.7), unitSlider('epochs', 'How long the network trains (0 = not at all)', 0.6)],
    labels: { gain: 'Extra rows placed right vs K-means on raw columns (points)', kmeansPurity: 'K-means on raw columns, rows placed right', methodPurity: 'DEC, rows placed right' },
    // Illustrative: K-means on the raw columns is exact. The rescue weight is made up and grows with how tangled the columns are and how long the network trains.
    compute: (p, rng) => illustrate({ ...p, per: 50 }, rng, (q) => 0.9 * q.odd * sat(q.epochs, 0.3)),
  },
};
export default detail;
