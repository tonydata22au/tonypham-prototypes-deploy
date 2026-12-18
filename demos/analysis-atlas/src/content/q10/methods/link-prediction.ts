import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, slider, linkRun } from '../sim';

const detail: MethodDetail = {
  id: "link-prediction",
  analogy: "If two people share five friends but have never met, you would bet they will meet soon. Link prediction scores every pair of unconnected members this way and puts the likeliest new links at the top.",
  formula: { latex: "\\text{Jaccard}(u,v) = \\frac{|\\sym{Nu}{N(u)} \\cap N(v)|}{|N(u) \\cup N(v)|}, \\qquad \\text{Adamic-Adar}(u,v) = \\sum_{w \\in N(u) \\cap N(v)} \\frac{1}{\\log \\sym{kw}{k_w}}", symbols: {"Nu": "The set of members linked to u", "kw": "The number of links of the shared friend w. A shared friend with few links counts for more."} },
  howToUse: { inputs: ["The links you know today, with the time each appeared if you have it", "A list of pairs to score, or all pairs not yet linked", "Some links you hide on purpose, to test the scores"], steps: ["Hide a share of the known links to use as a test.", "For every unlinked pair, compute a score such as shared friends, Jaccard or Adamic-Adar.", "Rank pairs by score and check how many hidden links land near the top.", "Use the best score, or feed several scores to a classifier, to rank the real unlinked pairs."] },
  keyMetrics: [{"name": "Common neighbours", "range": "0 or more", "meaning": "How many friends the two members share. More shared friends means a likelier link."}, {"name": "Jaccard score", "range": "0 to 1", "meaning": "Shared friends divided by all friends of either member. It corrects for members with many friends."}, {"name": "Hit rate on hidden links", "range": "0 to 1", "meaning": "The share of hidden links that the method ranks in its top list. Compare with a random guess."}],
  benefits: ["Simple scores are fast and work without extra data about members.", "The scores are easy to explain: you share many friends.", "It powers friend, product and partner suggestions.", "You can test it honestly by hiding some known links."],
  interpretingResults: {
    rules: gainRules("a score based on shared neighbours finds likely links far better than guessing pairs at random", "the network is too sparse for shared neighbours to help much: add member traits or try a learned model", 10),
    answerTheQuestion: "Pairs near the top of the list are the ones the network structure says are most likely to link. Treat the score as a ranking, not as an exact probability.",
    nextAction: "Test the ranking on links you hid, then show the top suggestions to a small group and measure how many they accept.",
  },
  watchOutFor: ["Sparse networks have few shared neighbours, so most pairs score zero.", "Popular members get many suggestions, which can swamp everyone else.", "Time matters: a link that formed last year may not predict a link next year.", "Suggesting links raises privacy questions when the links are sensitive."],
  python: { snippet: `import networkx as nx

G = nx.planted_partition_graph(2, 15, 0.4, 0.03, seed=42)
pairs = [(u, v) for u, v in nx.non_edges(G)]
scores = sorted(nx.adamic_adar_index(G, pairs), key=lambda t: t[2], reverse=True)[:5]
for u, v, s in scores:
    print(f"pair ({u}, {v}) score {s:.2f}")
jac = {(u, v): s for u, v, s in nx.jaccard_coefficient(G, [scores[0][:2]])}
print("Jaccard of the top pair:", {k: round(v, 3) for k, v in jac.items()})
`, packages: ["networkx"] },
  realWorldExamples: [
    { kind: 'case', org: "David Liben-Nowell and Jon Kleinberg (CIKM 2003)", year: 2003, question: "Given a snapshot of a social network, which new connections between members are likely to form soon?", whatTheyDid: "The authors formalised the link prediction problem and developed approaches based on measures of how close two nodes are in the network.", sourceTitle: "The Link Prediction Problem for Social Networks (MIT CSAIL)", sourceUrl: "https://people.csail.mit.edu/dln/papers/link/abstract.html" },
    {"kind": "typical", "question": "Which two customers or partners are likely to want an introduction?", "whatTheyDid": "A marketplace lists which sellers and buyers have traded. For each pair that has not traded, they count the partners both have worked with. They hide 20% of real trades to check that the top scored pairs match, and then send intro emails for the top suggestions."}],
  repos: [{"fullName": "networkx/networkx", "role": "implements", "module": "networkx.adamic_adar_index"}],
  fitsWhen: ['You want friend, product or partner suggestions from existing links.', 'You need scores you can explain, such as how many friends two members share.', 'You can hide some known links to test the scores honestly.'],
  assumptions: [
    { text: 'List each link once. Repeated rows distort the shared-friend counts.', check: 'no-duplicates' },
    { text: 'Use at least about 50 links. Sparse networks leave most pairs with a score of 0.' },
    { text: 'Past links must predict future links. Check that links formed last year look like links formed this year.' },
  ],
  alternatives: [
    { id: 'node2vec', pickWhen: 'When shared-friend scores miss pairs that sit far apart but play similar roles.' },
    { id: 'gnn', pickWhen: 'When members also have traits that should help predict links.' },
  ],
  cues: { sql: 'SELECT a.member AS u, b.member AS v, COUNT(*) AS shared FROM links a JOIN links b ON a.friend = b.friend AND a.member < b.member GROUP BY a.member, b.member ORDER BY shared DESC; -- common friends per pair, if links lists each link in both directions' },
  sandbox: {
    prep: ['List every link once and drop repeated pairs.', 'Drop links from a member to itself.', 'Hide a share of known links so you can test the scores.'],
    kind: "link-prediction", mode: "illustrative", headline: "gain",
    params: [
      slider("nodes", "Members in the network", 10, 30, 5, 20),
      slider("within", "Chance two members of the same group are linked", 0.1, 0.9, 0.1, 0.5),
      slider("between", "Chance two members of different groups are linked", 0, 0.3, 0.05, 0.05),
      noiseSlider(0.5),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Hit rate of a random pair (%)", "methodScore": "Hit rate of shared-neighbour scores (%)"},
    // Illustrative: the random-pair hit rate (the share of pairs that link) is exact on the simulated network. How much a link score improves on it is a made-up weight.
    compute: linkRun,
  },
};
export default detail;
