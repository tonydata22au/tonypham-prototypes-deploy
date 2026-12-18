import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, slider, centralityRun } from '../sim';

const detail: MethodDetail = {
  id: "centrality",
  analogy: "Think of a school where one student knows everyone, another is the only link between two friend groups, and a third is friends with the most popular kids. Each is important in a different way. Centrality gives each person a score for each kind of importance.",
  formula: { latex: "\\sym{C}{C_B(v)} = \\sum_{s \\ne v \\ne t} \\frac{\\sym{sigma}{\\sigma_{st}(v)}}{\\sym{all}{\\sigma_{st}}}", symbols: {"C": "Betweenness score of member v: how often v sits on the shortest routes between other members", "sigma": "The number of shortest routes from member s to member t that pass through v", "all": "The number of shortest routes from s to t in total"} },
  howToUse: { inputs: ["A list of links: pairs of members who are connected (who emailed, paid, followed or met whom)", "Optional: a weight on each link, such as the number of messages", "Which kind of importance you care about: most links, most bridging, or well-connected friends"], steps: ["List every member as a point and every link as a line between two points.", "Pick a score. Degree counts a member's links. Betweenness counts how often it sits on the shortest routes between others. Eigenvector gives more credit for links to well-connected members.", "Compute the score for every member and sort from high to low.", "Read the top of each list and ask whether those members are the ones you expected."] },
  keyMetrics: [{"name": "Degree centrality", "range": "0 to 1", "meaning": "The share of all other members a member is linked to. A value of 1 means linked to everyone."}, {"name": "Betweenness centrality", "range": "0 to 1", "meaning": "The share of shortest routes between other members that pass through this one. High means a bridge or gatekeeper."}, {"name": "Eigenvector centrality", "range": "0 or more", "meaning": "A score that is high when a member is linked to other high-scoring members."}],
  benefits: ["It turns a tangle of links into a ranked list you can act on.", "Different scores answer different questions: reach, bridging and influence.", "It finds quiet brokers that a simple count of links misses.", "It runs fast on networks of thousands of members."],
  interpretingResults: {
    rules: gainRules("the richer scores find the brokers that a plain link count misses: use betweenness when you care about bridges", "a plain link count already finds the key members: the simplest score is enough here", 10),
    answerTheQuestion: "Members with a high score are the ones whose removal or loss would change the network most. Check which score matches your question: a high link count means reach, a high betweenness means the member holds groups together.",
    nextAction: "Look at the top five members on each score. If they differ, decide which kind of importance matters for your goal before acting on the list.",
  },
  watchOutFor: ["Scores depend on how you define a link. Emails and org-chart lines give different answers.", "A missing link looks like no link. Incomplete data can make a bridge look unimportant.", "Betweenness is slow on very large networks. Use an approximate version beyond a few hundred thousand members.", "High centrality is a position in the network, not proof of skill or influence."],
  python: { snippet: `import networkx as nx

# Two friend groups of 10, joined by one broker (node 0 links to both groups)
G = nx.planted_partition_graph(2, 10, 0.6, 0.0, seed=42)
G.add_edge(0, 10)
degree = nx.degree_centrality(G)
between = nx.betweenness_centrality(G)
top_degree = sorted(degree, key=degree.get, reverse=True)[:3]
top_between = sorted(between, key=between.get, reverse=True)[:3]
print("busiest members:", top_degree)
print("biggest bridges:", top_between)
print("betweenness of node 0:", round(between[0], 3))
`, packages: ["networkx"] },
  realWorldExamples: [{"kind": "typical", "question": "Which employees hold the company together across teams?", "whatTheyDid": "A people analyst builds a network from who emails whom. They score every person on degree and betweenness. A few people with modest email counts have the top betweenness scores because they are the only link between two departments. The team then plans handover and retention around them."}],
  repos: [{"fullName": "networkx/networkx", "role": "implements", "module": "networkx.betweenness_centrality"}],
  fitsWhen: ['You need a ranked list of key members from a tangle of links.', 'You suspect quiet brokers that a plain link count misses.', 'Your network may hold thousands of members.'],
  assumptions: [
    { text: 'List each link once. A repeated pair counts twice and inflates that member\'s score.', check: 'no-duplicates' },
    { text: 'Define a link the same way for every member. Emails and org-chart lines give different answers.' },
    { text: 'Use at least about 20 links so scores can differ between members.' },
  ],
  alternatives: [
    { id: 'pagerank', pickWhen: 'When links point one way and links from important members should count for more.' },
    { id: 'community-detection', pickWhen: 'When you want groups of members rather than a ranked list.' },
  ],
  cues: { sql: 'SELECT member, COUNT(*) AS links FROM (SELECT source AS member FROM links UNION ALL SELECT target FROM links) GROUP BY member ORDER BY links DESC; -- link count per member' },
  sandbox: {
    prep: ['List every link once and drop repeated pairs.', 'Drop links from a member to itself.', 'Use one ID for each member, such as one ID per email address.'],
    kind: "centrality", mode: "illustrative", headline: "gain",
    params: [
      slider("nodes", "Members in the network", 10, 30, 5, 20),
      slider("within", "Chance two members of the same group are linked", 0.1, 0.9, 0.1, 0.5),
      slider("between", "Chance two members of different groups are linked", 0, 0.3, 0.05, 0.05),
      noiseSlider(0.5),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Brokers among the 5 busiest members by link count (%)", "methodScore": "Brokers found with betweenness (%)"},
    // Illustrative: the share of brokers among the busiest members is exact on the simulated network. How many more betweenness finds is a made-up weight.
    compute: centralityRun,
  },
};
export default detail;
