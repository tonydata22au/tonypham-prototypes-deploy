import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, slider, communityRun } from '../sim';

const detail: MethodDetail = {
  id: "community-detection",
  analogy: "Picture a school cafeteria seen from above. People cluster at tables, talking mostly to their own table. Community detection finds the tables from the pattern of who talks to whom, without being told where anyone sits.",
  formula: { latex: "\\sym{Q}{Q} = \\frac{1}{2\\sym{m}{m}} \\sum_{i,j} \\left[ \\sym{A}{A_{ij}} - \\frac{k_i k_j}{2m} \\right] \\delta(c_i, c_j)", symbols: {"Q": "Modularity: how much denser the links inside groups are than chance would give", "m": "The total number of links in the network", "A": "1 if members i and j are linked, otherwise 0"} },
  howToUse: { inputs: ["A list of links between members", "Optional: a weight on each link", "A choice of method: Louvain is fast, Leiden gives better-connected groups"], steps: ["Start with every member in a group of its own.", "Move each member to the neighbouring group that raises modularity most, until nothing improves.", "Merge each group into a single point and repeat on the smaller network.", "Stop when merging no longer helps. Each member's final group is its community."] },
  keyMetrics: [{"name": "Modularity (Q)", "range": "-0.5 to 1", "meaning": "How much more tightly the groups are linked than chance. Above about 0.3 usually means real groups."}, {"name": "Number of communities", "range": "1 or more", "meaning": "How many groups the method found. Check that the number is sensible for your data."}, {"name": "Community size", "range": "1 or more", "meaning": "How many members each group has. Many tiny groups often mean noise."}],
  benefits: ["It finds groups without being told how many to look for.", "It is fast: Louvain runs in near-linear time on large networks.", "The result is easy to colour on a map of the network.", "Groups can feed segmentation, risk rules and layout of the network."],
  interpretingResults: {
    rules: gainRules("community detection recovers the groups much better than a vote of each member's direct neighbours", "a vote of direct neighbours already recovers the groups: the links inside groups are dense enough", 10),
    answerTheQuestion: "If the communities match known teams or segments, the network has real structure. If they cut across them, the links tell a story the org chart does not.",
    nextAction: "Name each community by looking at its members. Then check whether the cross-community links, the bridges, are the ones you need to protect or watch.",
  },
  watchOutFor: ["The method can return different groups on different runs. Fix the random seed and check stability.", "It finds groups even in random networks, so check that modularity is clearly above zero.", "Louvain can leave a group split into disconnected pieces. Leiden fixes this.", "Very small groups are often not meaningful; the method has a resolution limit."],
  python: { snippet: `import networkx as nx

# Three friend groups of 15 with a few links across groups
G = nx.planted_partition_graph(3, 15, 0.5, 0.03, seed=42)
groups = nx.community.louvain_communities(G, seed=42)
print("groups found:", len(groups))
print("sizes:", sorted(len(g) for g in groups))
print("modularity:", round(nx.community.modularity(G, groups), 3))
`, packages: ["networkx"] },
  realWorldExamples: [{"kind": "case", "org": "Silverfort", "question": "Which parts of a company's network could an attacker move through most easily?", "whatTheyDid": "Silverfort's team built a graph of users and servers from login and access activity. They ran the Louvain algorithm to split it into communities, then looked at the few nodes that link communities, because an attacker must pass through them to spread.", "outcome": "The post says some customers already use the community analysis to find cross-community connections, spot misconfigurations and detect abnormal activity.", "sourceTitle": "Detecting and Predicting Malicious Access in Enterprise Networks Using the Louvain Community Detection Algorithm", "sourceUrl": "https://www.silverfort.com/blog/detecting-and-predicting-malicious-access-in-enterprise-networks-using-the-louvain-community-detection-algorithm/", "year": 2019}],
  repos: [{"fullName": "networkx/networkx", "role": "implements", "module": "networkx.community.louvain_communities"}, {"fullName": "vtraag/leidenalg", "role": "implements", "module": "leidenalg.find_partition"}],
  fitsWhen: ['You do not know how many groups to expect.', 'Your network is large, with thousands of members.', 'You want groups to colour on a network map or feed a segmentation.'],
  assumptions: [
    { text: 'List each link once. Repeated pairs make a group look denser than it is.', check: 'no-duplicates' },
    { text: 'Use at least about 30 links. Very small networks give groups that change from run to run.' },
    { text: 'Check that modularity is clearly above 0, or the groups may be chance.' },
  ],
  alternatives: [
    { id: 'spectral-clustering', pickWhen: 'When you already know how many groups you want.' },
    { id: 'centrality', pickWhen: 'When you want to rank members rather than split them into groups.' },
  ],
  sandbox: {
    prep: ['List every link once and drop repeated pairs.', 'Set aside members with no links.', 'Use one ID for each member.'],
    kind: "community-detection", mode: "illustrative", headline: "gain",
    params: [
      slider("nodes", "Members in the network", 10, 30, 5, 20),
      slider("within", "Chance two members of the same group are linked", 0.1, 0.9, 0.1, 0.5),
      slider("between", "Chance two members of different groups are linked", 0, 0.3, 0.05, 0.05),
      noiseSlider(0.5),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Members placed in the right group by a neighbour vote (%)", "methodScore": "Members placed right by Louvain or Leiden (%)"},
    // Illustrative: the neighbour-vote accuracy is exact on the simulated network. How much better Louvain or Leiden does is a made-up weight.
    compute: communityRun,
  },
};
export default detail;
