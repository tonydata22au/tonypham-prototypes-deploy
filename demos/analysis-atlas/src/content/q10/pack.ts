import type { QuestionPack, TreeNode } from '../types';
import { stubs } from '../stub';
import { tags } from './tags';

const n = (id: string, kind: TreeNode['kind'], label: string, children: string[], extra: Partial<TreeNode> = {}): TreeNode =>
  ({ id, kind, label, children, ...extra });

const nodes: TreeNode[] = [
  n('q10', 'question', 'How do connections, maps, or waves shape outcomes?', ['q10-kind']),
  n('q10-kind', 'decision', 'What shape does your data have?', ['q10-kind-network', 'q10-kind-map', 'q10-kind-wave']),

  n('q10-kind-network', 'answer', 'A network of links between people, places or things', ['q10-net-goal']),
  n('q10-net-goal', 'decision', 'What do you want from the network?', ['q10-net-important', 'q10-net-groups', 'q10-net-new', 'q10-net-route', 'q10-net-flow', 'q10-net-learn']),
  n('q10-net-important', 'answer', 'Who or what matters most', ['m:centrality', 'm:pagerank']),
  n('q10-net-groups', 'answer', 'Which members form tight groups', ['m:community-detection']),
  n('q10-net-new', 'answer', 'Which links are likely to appear next', ['m:link-prediction']),
  n('q10-net-route', 'answer', 'The cheapest or shortest route between two points', ['m:dijkstra']),
  n('q10-net-flow', 'answer', 'How much can flow through, and where it chokes', ['m:max-flow-min-cut']),
  n('q10-net-learn', 'answer', 'Predictions that use who is connected to whom', ['m:gnn', 'm:node2vec']),

  n('q10-kind-map', 'answer', 'Values tied to places on a map', ['q10-map-goal']),
  n('q10-map-goal', 'decision', 'What do you want to know about the places?', ['q10-map-cluster', 'q10-map-hot', 'q10-map-vary', 'q10-map-fill']),
  n('q10-map-cluster', 'answer', 'Whether nearby places look alike', ['m:morans-i']),
  n('q10-map-hot', 'answer', 'Where the hot and cold spots are', ['m:getis-ord']),
  n('q10-map-vary', 'answer', 'Whether a relationship changes from place to place', ['m:gwr', 'm:mgwr']),
  n('q10-map-fill', 'answer', 'Fill in values at spots nobody measured', ['m:kriging']),

  n('q10-kind-wave', 'answer', 'A signal that goes up and down over time', ['q10-wave-goal']),
  n('q10-wave-goal', 'decision', 'What do you want to know about the signal?', ['q10-wave-rhythm', 'q10-wave-when', 'q10-wave-match', 'q10-wave-sort']),
  n('q10-wave-rhythm', 'answer', 'Which repeating rhythms it contains', ['m:fft']),
  n('q10-wave-when', 'answer', 'When a rhythm appears and fades', ['m:wavelets']),
  n('q10-wave-match', 'answer', 'How alike two signals are, even if one is stretched or shifted', ['m:dtw']),
  n('q10-wave-sort', 'answer', 'Sort signals into types, fast', ['m:rocket']),
];

const R = ['mgwr', 'rocket', 'node2vec'];
const methods = stubs('q10', [
  ['centrality', 'Centrality (degree, betweenness, eigenvector)', ['network centrality', 'node importance'], 'Scores each member of a network by how connected it is, how often it sits between others, or how well-connected its friends are.',
    ['who is the most connected', 'find the key people in a network', 'who sits between groups']],
  ['pagerank', 'PageRank', ['page rank', 'link-based ranking'], 'Ranks items by how many important items link to them, passing importance along each link.',
    ['rank pages by links', 'who is influential because of who follows them', 'importance that spreads through links']],
  ['community-detection', 'Community detection (Louvain, Leiden)', ['Louvain', 'Leiden', 'network clustering'], 'Splits a network into groups whose members link far more with each other than with outsiders.',
    ['find friend groups', 'which customers form clusters', 'natural communities in a network']],
  ['link-prediction', 'Link prediction', ['missing link prediction', 'friend recommendation'], 'Scores pairs of unlinked members by how likely they are to connect, based on the links they share.',
    ['who will connect next', 'suggest friends or products', 'find missing links']],
  ['dijkstra', 'Dijkstra shortest path', ['shortest path', 'least-cost route'], 'Finds the cheapest route between two points on a network by always extending the cheapest path found so far.',
    ['shortest route between two places', 'cheapest way to get there', 'delivery route planning']],
  ['max-flow-min-cut', 'Max-flow / min-cut', ['maximum flow', 'minimum cut', 'bottleneck analysis'], 'Finds the most that can flow through a network and the weakest set of links that limits it.',
    ['how much can the pipeline carry', 'where is the bottleneck', 'capacity of a supply network']],
  ['gnn', 'Graph neural networks (GNN)', ['graph deep learning', 'graph convolutional network'], 'A neural network that predicts from both a member\'s own traits and the traits of the members it is linked to.',
    ['predict using who someone is linked to', 'fraud rings', 'predictions on connected data']],
  ['morans-i', 'Moran\'s I', ['spatial autocorrelation', 'Moran index'], 'Measures whether nearby places tend to have similar values, from clustered through random to alternating.',
    ['do neighbouring areas look alike', 'is my map clustered or random', 'test for patterns on a map']],
  ['getis-ord', 'Getis-Ord Gi* hotspots', ['hot spot analysis', 'Gi* statistic'], 'Marks the places where high or low values cluster more than chance would explain, giving hot and cold spots.',
    ['where are the hot spots', 'crime or disease clusters on a map', 'find areas with unusually high values']],
  ['gwr', 'Geographically weighted regression (GWR)', ['GWR', 'local regression on maps'], 'Fits a separate relationship at each place so you can see where an input matters more or less.',
    ['effect differs by region', 'does price depend on size the same everywhere', 'map the effect of an input']],
  ['fft', 'Fast Fourier Transform (FFT)', ['Fourier transform', 'frequency analysis', 'spectrum'], 'Breaks a signal into the repeating cycles it contains and shows how strong each one is.',
    ['find the repeating cycle', 'what rhythm is in my data', 'hidden seasonality or vibration']],
  ['wavelets', 'Wavelets', ['wavelet transform', 'time-frequency analysis'], 'Shows which rhythms are present in a signal and when they start and stop, which a plain frequency view cannot.',
    ['when does the pattern appear', 'rhythm that changes over time', 'spot short bursts in a signal']],
  ['dtw', 'Dynamic time warping (DTW)', ['DTW', 'time warping distance'], 'Measures how alike two sequences are while allowing one to be stretched or shifted in time.',
    ['compare two curves that are out of step', 'match similar patterns at different speeds', 'find similar time series']],
  ['mgwr', 'Multiscale GWR (MGWR)', ['multiscale geographically weighted regression'], 'Like geographically weighted regression, but lets each input vary over its own distance, near or wide.',
    ['some effects are local and some are regional', 'map effects at different scales', 'better geographic regression']],
  ['rocket', 'ROCKET (random-kernel time-series classification)', ['ROCKET', 'MiniRocket'], 'Sorts time series into types by applying thousands of random filters, which is very fast and accurate.',
    ['classify signals or sensor readings', 'what activity is this recording', 'fast time series classifier']],
  ['node2vec', 'node2vec (network embeddings)', ['network embedding', 'graph embedding'], 'Turns each member of a network into a short list of numbers so that members with similar surroundings get similar numbers.',
    ['summarise each node as numbers', 'find lookalike members of a network', 'features from a network for a model']],
], R, tags);

export const pack: QuestionPack = {
  id: 'q10', title: 'Networks, geography & signals', question: 'How do connections, maps, or waves shape outcomes?',
  icon: 'network', nodes, methods,
};
