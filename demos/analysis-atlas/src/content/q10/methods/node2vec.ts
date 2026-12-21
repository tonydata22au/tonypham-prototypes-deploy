import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, slider, node2vecRun } from '../sim';

const detail: MethodDetail = {
  id: "node2vec",
  analogy: "Imagine sending thousands of tourists on random walks through a city and writing down the streets they pass in order. Streets that often appear near each other get similar codes. node2vec does this on a network to give every member a short code.",
  formula: { latex: "P(\\sym{x}{c_i = x} \\mid c_{i-1} = v) = \\frac{\\sym{pi}{\\pi_{vx}}}{Z}, \\quad \\pi_{vx} = \\sym{alpha}{\\alpha_{pq}(t, x)} \\cdot w_{vx}", symbols: {"x": "The next member the walk visits, given it is now at v", "pi": "The unnormalised chance of stepping from v to x", "alpha": "The walk bias: p makes the walk go back, q makes it go outward or stay close"} },
  howToUse: { inputs: ["A list of links between members", "Settings: walk length, walks per member, code length, and the bias values p and q", "A model that will use the codes, such as a classifier"], steps: ["Run many biased random walks from every member and record the list of members each walk visits.", "Treat each walk as a sentence and each member as a word, and train a word2vec model on the walks.", "Read the learned code for each member. Members with similar surroundings have similar codes.", "Feed the codes into a classifier, a lookalike search or a clustering step."] },
  keyMetrics: [{"name": "Code length", "range": "8 to 256", "meaning": "How many numbers describe each member. Longer codes keep more detail but need more data."}, {"name": "Cosine similarity", "range": "-1 to 1", "meaning": "How alike two members' codes are. Higher means more alike surroundings."}, {"name": "Downstream score", "range": "0 to 1", "meaning": "How well a model using the codes performs, such as accuracy at labelling members. This is the real test."}],
  benefits: ["It turns a network into a table that normal models can use.", "It needs no labels to learn the codes.", "The bias settings let you favour close friends or wider structure.", "It scales to networks with millions of members."],
  interpretingResults: {
    rules: gainRules("the codes give a much better lookalike than a random pick: members with similar surroundings really get similar codes", "the network has too little structure for the codes to help: groups are not distinct enough", 10),
    answerTheQuestion: "If lookalikes found by the codes share the traits you care about, the codes capture real structure. Judge the codes by a downstream test, not by how they look.",
    nextAction: "Add the codes as columns in your model and check whether the held-out score rises. If it does not, the network adds nothing for this task.",
  },
  watchOutFor: ["Results change from run to run. Fix the random seed and test stability.", "The codes use only the links, not member traits. A GNN can use both.", "A member added later has no code until you retrain or use an extension.", "Settings for walks and bias matter; try a few values and test each one."],
  python: { snippet: `import numpy as np
from gensim.models import Word2Vec

rng = np.random.default_rng(42)
n = 20
groups = np.repeat([0, 1], n // 2)
A = (rng.random((n, n)) < np.where(groups[:, None] == groups[None, :], 0.5, 0.04))
A = np.triu(A, 1)
A = A | A.T
nbrs = [np.flatnonzero(A[i]).tolist() or [i] for i in range(n)]
walks = []
for _ in range(30):                                 # 30 uniform walks per member (p = q = 1)
    for start in range(n):
        walk = [start]
        for _ in range(10):
            walk.append(int(rng.choice(nbrs[walk[-1]])))
        walks.append([str(v) for v in walk])
model = Word2Vec(walks, vector_size=16, window=5, min_count=1, sg=1, seed=42, workers=1)
print("most alike to member 0:", model.wv.most_similar("0", topn=3))
`, packages: ["numpy", "gensim"] },
  realWorldExamples: [
    { kind: 'case', org: "Stanford University (Aditya Grover and Jure Leskovec)", year: 2016, question: "Can nodes in a network be turned into numeric features that work for prediction without hand-built features?", whatTheyDid: "The authors learned node features by running biased random walks over the network (node2vec) and tested them on multi-label classification and link prediction in several real-world networks.", sourceTitle: "node2vec: Scalable Feature Learning for Networks (arXiv)", sourceUrl: "https://arxiv.org/abs/1607.00653" },
    {"kind": "typical", "question": "Which customers look like our best customers, based on who they buy with?", "whatTheyDid": "A shop links customers who bought the same items. They run node2vec to get a code for each customer, then use the codes as features in a churn model. A lookalike search on the codes finds new customers whose surroundings match the top spenders."}],
  repos: [{"fullName": "pyg-team/pytorch_geometric", "role": "implements", "module": "torch_geometric.nn.Node2Vec"}, {"fullName": "aditya-grover/node2vec", "role": "implements", "module": "src/main.py"}, {"fullName": "eliorc/node2vec", "role": "implements", "module": "node2vec.Node2Vec"}],
  keyPaper: {"title": "node2vec: Scalable Feature Learning for Networks", "authors": "Aditya Grover et al.", "year": 2016, "url": "https://arxiv.org/abs/1607.00653"},
  fitsWhen: ['You want a table of numbers that an ordinary model can use.', 'You have no labels to learn from.', 'Your network may hold millions of members.'],
  assumptions: [
    { text: 'Nearby members must be alike in the way you care about. If links are random, the numbers carry no meaning.' },
    { text: 'Use at least about 100 linked members, or the walks repeat the same few paths.' },
    { text: 'Fix the random seed and check that results hold across runs.' },
  ],
  alternatives: [
    { id: 'gnn', pickWhen: 'When members have traits that should feed the prediction too.' },
    { id: 'community-detection', pickWhen: 'When you only need group labels, not numbers for every member.' },
  ],
  sandbox: {
    prep: ['Remove repeated links and links from a member to itself.', 'Use one ID for each member.', 'Set a fixed random seed.'],
    kind: "node2vec", mode: "illustrative", headline: "gain",
    params: [
      slider("nodes", "Members in the network", 10, 30, 5, 20),
      slider("within", "Chance two members of the same group are linked", 0.1, 0.9, 0.1, 0.5),
      slider("between", "Chance two members of different groups are linked", 0, 0.3, 0.05, 0.05),
      slider("walks", "Random walks per member", 1, 50, 5, 20),
      noiseSlider(0.5),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Lookalikes from the same group with a random pick (%)", "methodScore": "Lookalikes from the same group with node2vec (%)"},
    // Illustrative: the random-pick rate (the share of member pairs in the same group) is exact on the simulated network. How much node2vec adds is a made-up weight.
    compute: node2vecRun,
  },
};
export default detail;
