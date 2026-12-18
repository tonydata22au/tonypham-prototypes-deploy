import type { MethodDetail } from '../../types';
import { slider, tex, dijkstraRun } from '../sim';

const detail: MethodDetail = {
  id: "dijkstra",
  analogy: "Think of finding the cheapest way across town when each road has a toll. You look at the cheapest place you can reach so far, pay to see where it leads, and repeat. The first time you reach your destination, you have the cheapest route.",
  formula: { latex: "\\sym{dv}{d(v)} = \\min_{u \\to v} \\left( \\sym{du}{d(u)} + \\sym{w}{w(u,v)} \\right)", symbols: {"dv": "The cheapest known cost to reach place v from the start", "du": "The cheapest known cost to reach place u, a neighbour of v", "w": "The cost of the road from u to v. It must not be negative."}, substituted: (o) => `\\text{cheapest cost} = ${tex(o.values.cost, 2)},\\ \\text{straight-line cost} = ${tex(o.values.direct, 2)}` },
  howToUse: { inputs: ["A list of places and the roads between them", "A cost for each road: distance, time or money, never below zero", "A start place, and optionally an end place"], steps: ["Give the start a cost of 0 and every other place a cost of infinity.", "Pick the unvisited place with the lowest cost so far.", "For each road from it, check whether going through this place gives a cheaper cost to the neighbour. If so, update the neighbour.", "Mark the place as done and repeat until you reach the end or run out of places."] },
  keyMetrics: [{"name": "Cheapest cost", "range": "0 or more", "meaning": "The lowest total cost from the start to the end place."}, {"name": "Detour ratio", "range": "1 or more", "meaning": "The cheapest route cost divided by the straight-line cost. A value of 1.5 means the route costs half as much again."}, {"name": "Number of stops", "range": "0 or more", "meaning": "How many places the cheapest route passes through."}],
  benefits: ["It is guaranteed to find the cheapest route when no cost is negative.", "It finds the cheapest route to every place at once, not just one.", "It is quick to code and runs in a fraction of a second on small networks.", "The route is easy to explain and to draw on a map."],
  interpretingResults: {
    rules: [
      { when: 'the cheapest route costs 1.5 times the straight-line cost or more', metric: 'detour', op: 'gte', value: 1.5, means: 'the roads force a big detour: closing or adding one road changes the cost a lot' },
      { when: 'the cheapest route costs less than 1.5 times the straight-line cost', metric: 'detour', op: 'lt', value: 1.5, means: 'the roads give a fairly direct route' },
    ],
    answerTheQuestion: "The cheapest route is the answer for the costs you gave. If the cost does not match real life (traffic, waiting, tolls that change), the route will not either.",
    nextAction: "Test the route against real trips. If it differs, add the missing costs, such as waiting time, and run it again.",
  },
  watchOutFor: ["It fails with negative costs. Use Bellman-Ford for those.", "The route is only as good as the costs. Costs that change with time need a time-aware version.", "On very large road maps, plain Dijkstra is slow; production systems add shortcuts such as contraction hierarchies.", "It finds one cheapest route. If you need several good routes, use a method that returns alternatives."],
  python: { snippet: `import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra

rng = np.random.default_rng(42)
n = 8
cost = np.zeros((n, n))
for i in range(n - 1):                        # a chain of roads, so every town can be reached
    cost[i, i + 1] = cost[i + 1, i] = rng.integers(1, 10)
for _ in range(5):                            # a few shortcuts
    a, b = rng.choice(n, size=2, replace=False)
    cost[a, b] = cost[b, a] = rng.integers(1, 15)
dist, prev = dijkstra(csr_matrix(cost), directed=False, indices=0, return_predecessors=True)
print("cost from town 0:", dist)
route, k = [n - 1], n - 1
while prev[k] >= 0:
    k = prev[k]
    route.append(k)
print("route to the last town:", route[::-1])
`, packages: ["numpy", "scipy"] },
  realWorldExamples: [{"kind": "typical", "question": "What is the cheapest delivery route from the depot to a customer?", "whatTheyDid": "A delivery team lists the roads between depot, hubs and customers, with the drive time on each. They run Dijkstra from the depot to get the cheapest time to every customer. When a bridge closes, they set its time to infinity and rerun to see which customers are affected."}],
  repos: [{"fullName": "scipy/scipy", "role": "implements", "module": "scipy.sparse.csgraph.dijkstra"}, {"fullName": "networkx/networkx", "role": "implements", "module": "networkx.dijkstra_path"}],
  fitsWhen: ['Costs are distance, time or money and never negative.', 'You need the cheapest route to every place from one start, not only one place.', 'You must explain the route and draw it on a map.'],
  assumptions: [
    { text: 'Every road cost must be 0 or more. Negative costs break the method.' },
    { text: 'Costs must stay fixed while you plan. Costs that change with time need a time-aware version.' },
    { text: 'Use at least 5 roads so more than one route exists.' },
  ],
  alternatives: [
    { id: 'max-flow-min-cut', pickWhen: 'When you ask how much can move through the network, not which single route is cheapest.' },
    { id: 'linear-programming', pickWhen: 'When you must pick many routes at once under limits such as truck capacity.' },
  ],
  sandbox: {
    prep: ['Check that every road has a cost of 0 or more.', 'Use one unit for every cost, such as minutes.', 'List each road in both directions if you can travel both ways.'],
    kind: "dijkstra", mode: "real", headline: "detour",
    params: [
      slider("towns", "Towns on the map", 6, 14, 2, 10),
      slider("roads", "Nearest towns each town is joined to", 1, 3, 1, 2),
      slider("price", "Cost per unit of road length", 10, 100, 10, 50),
      slider("closed", "Roads closed (%)", 0, 50, 10, 0),
    ],
    labels: {"detour": "Cheapest route cost as a multiple of the straight-line cost", "cost": "Cheapest route cost", "direct": "Straight-line cost", "reachable": "End town reachable (1 = yes)", "roads": "Roads open"},
    // Real: the cheapest cost is the exact Dijkstra result, tested against scipy. Towns, roads and closures are simulated.
    compute: dijkstraRun,
  },
};
export default detail;
