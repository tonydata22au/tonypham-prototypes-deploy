import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, slider, gnnRun } from '../sim';

const detail: MethodDetail = {
  id: "gnn",
  analogy: "To guess what a person likes, you could look at them alone, or also at their friends. A graph neural network does the second: each member's traits get blended with their friends' traits, and then a normal predictor works on the blend.",
  formula: { latex: "\\sym{H}{H^{(l+1)}} = \\sigma\\left( \\sym{Ahat}{\\hat{A}} \\, H^{(l)} \\, \\sym{W}{W^{(l)}} \\right)", symbols: {"H": "The table of member features after one more round of blending with neighbours", "Ahat": "The network's link table, scaled so each member averages over its neighbours", "W": "Weights the network learns during training"} },
  howToUse: { inputs: ["A list of links between members", "A table of traits for each member", "Labels for some members, such as fraud or not fraud, so the model can learn"], steps: ["Give each member a trait vector, and link members as in your data.", "In each layer, average each member's traits with its neighbours' traits and pass them through learned weights.", "Stack two or three layers, so each member sees friends of friends.", "Train on the labelled members and predict for the rest."] },
  keyMetrics: [{"name": "Accuracy or AUC", "range": "0 to 1", "meaning": "How often the model labels members right. Compare with a model that ignores links."}, {"name": "Gain from links", "range": "points", "meaning": "The model's score minus the score of a plain model on traits alone. This is the value of the network."}, {"name": "Training and test gap", "range": "0 or more", "meaning": "The difference between scores on training and held-out members. A big gap means overfitting."}],
  benefits: ["It uses who a member is connected to, not only the member's own traits.", "It can score new members as soon as they have some links.", "One model handles many tasks: label members, predict links or rate pairs.", "It beat older approaches in published recommendation and fraud tests."],
  interpretingResults: {
    rules: gainRules("the network adds real signal: a model that sees neighbours beats a model on a member's own traits", "links add little here: a plain model on member traits is about as good", 10),
    answerTheQuestion: "If the model with links beats a plain model by a clear margin, the network carries signal. If it does not, links are not worth the extra complexity.",
    nextAction: "Always compare against a plain model on traits alone. Keep the GNN only if it wins on held-out members.",
  },
  watchOutFor: ["Too many layers blur all members together, which hurts accuracy.", "Training on large networks needs sampling and a GPU.", "Test members must be kept out of training, including their links, or the score is inflated.", "The model is hard to explain to a non-technical reviewer."],
  python: { snippet: `import numpy as np

rng = np.random.default_rng(42)
n = 60
labels = rng.integers(0, 2, n)
traits = (2 * labels - 1) * 0.4 + rng.normal(size=n)                # weak signal in each member's own trait
same = labels[:, None] == labels[None, :]
A = (rng.random((n, n)) < np.where(same, 0.15, 0.02)).astype(float)  # members tend to link to the same type
A = np.triu(A, 1)
A = A + A.T + np.eye(n)
H = (A / A.sum(axis=1, keepdims=True)) @ traits                      # one round of neighbour averaging
alone = ((traits > 0) == labels).mean()
blend = ((H > 0) == labels).mean()
print("accuracy from own trait:", round(alone, 2))
print("accuracy after one round of neighbour averaging:", round(blend, 2))
`, packages: ["numpy"] },
  realWorldExamples: [{"kind": "case", "org": "Uber", "question": "Which dishes and restaurants will an Uber Eats user like?", "whatTheyDid": "Uber built two graphs, one of users and dishes and one of users and restaurants, with edges for how many times each was ordered. They trained a GraphSAGE-style graph neural network to turn each user, dish and restaurant into a vector, then used the similarity between vectors as a new feature in the ranking model.", "outcome": "The post reports a boost of over about 20 percent on ranking metrics offline and a 12 percent boost in AUC for the ranking model. It also reports a San Francisco A/B test that showed better engagement and click-through.", "sourceTitle": "Food Discovery with Uber Eats: Using Graph Learning to Power Recommendations", "sourceUrl": "https://www.uber.com/us/en/blog/uber-eats-graph-learning/", "year": 2019}],
  repos: [{"fullName": "pyg-team/pytorch_geometric", "role": "implements", "module": "torch_geometric.nn.GCNConv"}, {"fullName": "dmlc/dgl", "role": "implements", "module": "dgl.nn.pytorch.GraphConv"}],
  fitsWhen: ['Who a member is linked to says something about its label, as in fraud rings.', 'You need to score new members as soon as they have some links.', 'A plain model on traits alone leaves accuracy on the table.'],
  assumptions: [
    { text: 'Linked members must tend to share a label. If they do not, the links add no information.' },
    { text: 'Keep test members, and their links, out of training, or the score is inflated.' },
    { text: 'Use at least about 500 labelled members. Fewer lets the network memorise noise.' },
  ],
  alternatives: [
    { id: 'node2vec', pickWhen: 'When you want network features for a simpler model and have no member traits.' },
    { id: 'xgboost', pickWhen: 'When member traits alone work well and links add little.' },
  ],
  sandbox: {
    prep: ['Fill or drop blank traits and put each trait on a similar scale.', 'Split members into training and test sets before you build links.', 'Remove repeated links and links from a member to itself.'],
    sliderHelp: { nodes: { meaning: 'How many members the model must label.', fromData: 'Count the rows in your member table that need a label.' } },
    kind: "gnn", mode: "illustrative", headline: "gain",
    params: [
      slider("nodes", "Members to classify", 10, 40, 10, 30),
      slider("signal", "How much a member's own trait reveals its type", 0, 2, 0.25, 0.5),
      slider("homophily", "How much linked members share a type", 0, 0.5, 0.1, 0.3),
      noiseSlider(0.5),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Accuracy from own traits alone (%)", "methodScore": "Accuracy of the GNN (%)"},
    // Illustrative: accuracy from own traits is exact on the simulated members. How much a GNN adds is a made-up weight that grows with how much linked members share a type.
    compute: gnnRun,
  },
};
export default detail;
