import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, slider, gwrRun, NOISE_VALUES } from '../sim';

const detail: MethodDetail = {
  id: "gwr",
  analogy: "One price-per-square-metre rule for a whole country would fit nowhere well: the city centre and a small town follow different rules. GWR fits a separate rule at each place, using mostly nearby data, so you can see how the rule changes over the map.",
  formula: { latex: "\\sym{y}{y_i} = \\sym{b}{\\beta_0(u_i, v_i)} + \\sum_k \\beta_k(u_i, v_i) \\, x_{ik} + \\varepsilon_i", symbols: {"y": "The outcome at place i, such as price", "b": "The effect (coefficient) at the location with map coordinates (u, v), which changes from place to place"} },
  howToUse: { inputs: ["An outcome and one or more inputs for each place", "The map coordinates of each place", "A distance window (bandwidth) that sets how far each local fit reaches"], steps: ["Choose a bandwidth, often by cross-validation: how far around each place to look.", "At each place, fit a regression that weights nearby places more than far ones.", "Keep the local coefficients and map them.", "Look for places where the effect is large, small or flips sign, and test whether the changes are real."] },
  keyMetrics: [{"name": "Local coefficient", "range": "any number", "meaning": "The effect of an input at one place. Map these to see where the input matters."}, {"name": "Bandwidth", "range": "distance or neighbour count", "meaning": "How wide each local fit reaches. A small value is very local, a large value is close to one global model."}, {"name": "Local R-squared", "range": "0 to 1", "meaning": "How well the local model fits around each place. Low values mark places the model explains poorly."}],
  benefits: ["It shows where a relationship is strong, weak or reversed.", "The map of coefficients is easy to explain to decision makers.", "It beats one global model when the relationship really varies across space.", "It guides local rather than one-size-fits-all decisions."],
  interpretingResults: {
    rules: gainRules("local fits explain the data far better than one slope for the whole map: the relationship changes across places", "one slope for the whole map already fits well: the relationship is about the same everywhere", 10),
    answerTheQuestion: "If local fits beat the global fit by a lot, the effect really differs by place and one national rule would mislead. If not, keep the simpler global model.",
    nextAction: "Map the local coefficients. For places where the effect is strong, check local reasons, then test again on new data before changing local plans.",
  },
  watchOutFor: ["Nearby inputs that move together can give wobbly local coefficients.", "One bandwidth is used for every input, which is wrong when some effects are local and others are wide. See MGWR.", "Many local tests give false alarms. Correct for multiple testing.", "Few points inside a window give noisy estimates."],
  python: { snippet: `import numpy as np

rng = np.random.default_rng(42)
n = 200
u = rng.uniform(0, 10, n)                           # map position along one axis
x = rng.normal(0, 1, n)
beta = 0.5 + 0.3 * u                                # the true effect changes across the map
y = beta * x + rng.normal(0, 0.5, n)
bandwidth = 2.0
est = []
for i in range(n):
    w = np.exp(-0.5 * ((u - u[i]) / bandwidth) ** 2)   # Gaussian weights: near places count more
    X = np.column_stack([np.ones(n), x])
    b = np.linalg.solve(X.T @ (X * w[:, None]), X.T @ (w * y))
    est.append(b[1])
est = np.array(est)
print("local slope at the west end:", round(est[np.argsort(u)[:10]].mean(), 2))
print("local slope at the east end:", round(est[np.argsort(u)[-10:]].mean(), 2))
print("one global slope:", round(np.polyfit(x, y, 1)[0], 2))
`, packages: ["numpy"] },
  realWorldExamples: [
    { kind: 'case', org: "Maiti, Zhang, Sannigrahi, Pramanik, Chakraborti and Pilla (academic researchers)", year: 2020, question: "Do the factors linked to COVID-19 cases and deaths differ from one US county to another?", whatTheyDid: "The authors used geographically weighted regression, together with its multiscale version, as local spatial regression models of county-level COVID-19 cases and deaths across the contiguous United States.", sourceTitle: "Spatiotemporal effects of the causal factors on COVID-19 incidences in the contiguous United States (arXiv)", sourceUrl: "https://arxiv.org/abs/2010.15754" },
    {"kind": "typical", "question": "Does a bigger flat add the same price everywhere in the country?", "whatTheyDid": "A property analyst fits a global model and GWR on sold flats. The global slope says each extra square metre adds a fixed price. GWR shows the price per square metre is more than twice as high in the capital as in small towns, so listings are priced region by region."}],
  repos: [{"fullName": "pysal/mgwr", "role": "implements", "module": "mgwr.gwr.GWR"}],
  fitsWhen: ['You suspect an effect differs by region, such as price against size.', 'You need a map of effects to explain to decision makers.', 'One slope for the whole map fits poorly.'],
  assumptions: [
    { text: 'The outcome must sit on a number scale where averages mean something, such as price or sales.', check: 'interval-scale' },
    { text: 'Use at least about 100 places so each local fit has enough neighbours.' },
    { text: 'Inputs that move together give wobbly local effects. Check that no two inputs are near copies.' },
  ],
  alternatives: [
    { id: 'mgwr', pickWhen: 'When some effects are local and others stretch across the whole region.' },
    { id: 'ols-regression', pickWhen: 'When one slope for the whole map is enough, or you have too few places.' },
  ],
  sandbox: {
    prep: ['Add map coordinates to every place.', 'Fill or remove places with a blank outcome or input.', 'Put inputs on similar scales, for example by standardising them.'],
    sliderHelp: { noise: NOISE_VALUES },
    kind: "gwr", mode: "illustrative", headline: "gain",
    params: [
      slider("places", "Places on the map", 40, 100, 20, 60),
      slider("local", "How much the effect changes across the map", 0, 1.5, 0.25, 0.75),
      noiseSlider(0.5, 'Random wobble in place values'),
      slider("bandwidth", "Window size for each local fit (share of the map)", 0.1, 0.6, 0.1, 0.3),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Share explained by one slope for the whole map (%)", "methodScore": "Share explained by GWR (%)"},
    // Illustrative: what one global slope explains is exact on the simulated places. How much more GWR explains is a made-up weight that grows with how much the effect changes.
    compute: gwrRun,
  },
};
export default detail;
