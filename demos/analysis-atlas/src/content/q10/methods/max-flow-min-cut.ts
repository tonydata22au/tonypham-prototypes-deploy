import type { MethodDetail } from '../../types';
import { gainRules, slider, flowRun } from '../sim';

const detail: MethodDetail = {
  id: "max-flow-min-cut",
  analogy: "Think of water pipes from a reservoir to a town. The most water that can arrive per minute is set by the narrowest set of pipes that every route must pass. Max-flow finds that amount, and min-cut points at the pipes that cause it.",
  formula: { latex: "\\max \\sym{f}{f} = \\min_{S, T} \\sum_{(u,v) \\in (S \\times T)} \\sym{c}{c(u,v)}", symbols: {"f": "The total flow that can reach the sink from the source", "c": "The capacity of the link from u to v: the most it can carry"} },
  howToUse: { inputs: ["A list of links, each with a direction and a capacity", "A source (where flow starts) and a sink (where it ends)", "Capacities in one unit, such as units per hour"], steps: ["Draw the network with a capacity on each link.", "Find any route from source to sink that still has spare capacity, and send as much as it allows.", "Update the spare capacity on each link and repeat until no such route is left.", "The total sent is the maximum flow. The links that are full and cut the sink off form the minimum cut."] },
  keyMetrics: [{"name": "Maximum flow", "range": "0 or more", "meaning": "The most that can move from source to sink at once."}, {"name": "Minimum cut", "range": "equals the maximum flow", "meaning": "The smallest total capacity of links that, if removed, would stop all flow. These are the bottleneck links."}, {"name": "Spare capacity", "range": "0 or more", "meaning": "How much more each link could carry. Zero marks a bottleneck link."}],
  benefits: ["It names the bottleneck links, so you know where to spend on extra capacity.", "The max-flow and min-cut always agree, which makes the result easy to check.", "It handles many routes at once, which a path search cannot.", "It applies to supply chains, pipelines, networks and assignment problems."],
  interpretingResults: {
    rules: gainRules("the solver finds the real limit: simply adding up the first links overstates what can flow", "the first links are already the limit: adding up their capacity gives a good estimate", 10),
    answerTheQuestion: "The maximum flow is the ceiling for the whole network. Raising any capacity that is not in the minimum cut does nothing.",
    nextAction: "List the links in the minimum cut and price what it costs to widen each. Widen the cheapest first, then rerun to see the new ceiling and the next bottleneck.",
  },
  watchOutFor: ["It assumes one kind of thing flows. Different goods sharing links need a multi-commodity model.", "Capacities must be right. A guess that is too high hides the real bottleneck.", "The minimum cut may not be unique: several sets of links can give the same limit.", "It ignores time delays. Use a time-expanded network if travel time matters."],
  python: { snippet: `import networkx as nx

G = nx.DiGraph()
edges = [("source", "A", 10), ("source", "B", 8), ("A", "C", 4), ("A", "D", 7), ("B", "D", 5), ("C", "sink", 6), ("D", "sink", 9)]
for u, v, c in edges:
    G.add_edge(u, v, capacity=c)
flow_value, flows = nx.maximum_flow(G, "source", "sink")
cut_value, (reachable, other) = nx.minimum_cut(G, "source", "sink")
print("maximum flow:", flow_value)
print("minimum cut value:", cut_value)
print("source side:", sorted(reachable))
`, packages: ["networkx"] },
  realWorldExamples: [{"kind": "typical", "question": "How many orders per hour can our warehouse ship, and where does it choke?", "whatTheyDid": "An operations team maps packing stations and conveyor belts with the capacity of each. Max-flow shows the whole line tops out at 900 orders per hour. The minimum cut shows the choke is one conveyor, so they widen it instead of buying new packing stations."}],
  repos: [{"fullName": "networkx/networkx", "role": "implements", "module": "networkx.maximum_flow"}, {"fullName": "google/or-tools", "role": "implements", "module": "ortools.graph.python.max_flow"}],
  fitsWhen: ['You need to know where to add capacity first.', 'Many routes share links, so a single-path search would mislead.', 'You can state each link\'s capacity in one unit, such as units per hour.'],
  assumptions: [
    { text: 'Capacities must be real limits in one unit. A guess that is too high hides the true bottleneck.' },
    { text: 'Only one kind of thing may flow. Goods that share links need a multi-commodity model.' },
    { text: 'Use at least 5 links so the network has more than one route.' },
  ],
  alternatives: [
    { id: 'dijkstra', pickWhen: 'When you want one cheapest route, not the total capacity.' },
    { id: 'linear-programming', pickWhen: 'When different goods share links or each unit has a cost.' },
  ],
  sandbox: {
    prep: ['Put every capacity in one unit, such as units per hour.', 'Mark one source and one sink.', 'Check that no capacity is blank or below 0.'],
    kind: "max-flow-min-cut", mode: "illustrative", headline: "gain",
    params: [
      slider("routes", "Parallel routes", 1, 3, 1, 3),
      slider("wide", "Capacity of each first link", 4, 20, 2, 10),
      slider("narrow", "Capacity of each second link", 2, 12, 2, 4),
      slider("exit", "Capacity of the last link into the sink", 4, 30, 2, 12),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Naive estimate (sum of first links) as a share of the true flow (%)", "methodScore": "Share of the true flow found by max-flow (%)"},
    // Illustrative: the true flow, min(exit, routes x narrow), is exact for this fixed shape. Only the solver's score is a made-up weight.
    compute: flowRun,
  },
};
export default detail;
