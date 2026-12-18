import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, slider, mgwrRun, NOISE_VALUES } from '../sim';

const detail: MethodDetail = {
  id: "mgwr",
  analogy: "In a city, shop rent might depend on street position very locally, on the neighbourhood less locally and on the national economy not at all by place. GWR makes every input use the same size of window. MGWR lets each input use the window that fits it.",
  formula: { latex: "\\sym{y}{y_i} = \\sum_{k} \\beta_{k}(u_i, v_i; \\sym{bk}{bw_k}) \\, x_{ik} + \\varepsilon_i", symbols: {"y": "The outcome at place i", "bk": "The bandwidth for input k: how far its effect reaches across the map. Each input gets its own."} },
  howToUse: { inputs: ["An outcome and several inputs for each place", "The map coordinates of each place", "Nothing else: MGWR picks a bandwidth for each input itself"], steps: ["Start with a GWR fit, which gives every input the same bandwidth.", "Refit one input at a time, searching for the bandwidth that suits it best, while holding the others fixed (backfitting).", "Repeat until the bandwidths stop changing.", "Read each input's bandwidth: small means a local effect, large means a regional or global one. Map the local coefficients."] },
  keyMetrics: [{"name": "Bandwidth for each input", "range": "neighbour count or distance", "meaning": "How far each input's effect reaches. Small is local, large is wide."}, {"name": "Local coefficient", "range": "any number", "meaning": "The effect of an input at one place. Map these for the inputs with small bandwidths."}, {"name": "AICc", "range": "lower is better", "meaning": "A fit score that penalises complexity. Use it to compare MGWR with GWR and a global model."}],
  benefits: ["Each input gets the reach that suits it, which gives better fits than GWR when scales differ.", "It tells you which effects are local and which are regional.", "It reduces the false variation GWR can show for inputs that are really constant.", "The same maps and tests as GWR carry over."],
  interpretingResults: {
    rules: gainRules("MGWR explains more than a single slope: the inputs act at different scales across the map", "one slope already explains the data: the effects do not vary much across the map", 10),
    answerTheQuestion: "Inputs with small bandwidths act locally, so map them. Inputs with large bandwidths act almost everywhere in the same way, so one number will do.",
    nextAction: "Compare MGWR with GWR and a global model by AICc. Keep the simplest model that fits, and map only the local effects.",
  },
  watchOutFor: ["It needs many places, often several hundred, to estimate several bandwidths.", "Fitting is slow; large data may need many minutes.", "Inputs that move together can still give unstable local effects.", "It is a research method: results from one data set may not carry to another."],
  python: { snippet: `import numpy as np
from mgwr.gwr import MGWR
from mgwr.sel_bw import Sel_BW

rng = np.random.default_rng(42)
n = 150
coords = rng.uniform(0, 10, size=(n, 2))
x1, x2 = rng.normal(size=n), rng.normal(size=n)
y = (1 + 0.4 * coords[:, 0]) * x1 + 0.8 * x2 + rng.normal(0, 0.3, n)   # x1 varies locally, x2 does not
y = y.reshape(-1, 1)
X = np.column_stack([x1, x2])
selector = Sel_BW(coords, y, X, multi=True)
bw = selector.search()
results = MGWR(coords, y, X, selector).fit()
print("bandwidths (intercept, x1, x2):", bw)
print("mean local coefficients:", results.params.mean(axis=0).round(2))
`, packages: ["numpy", "mgwr"] },
  realWorldExamples: [
    { kind: 'case', org: "Fotheringham, Yang and Kang (academic researchers)", year: 2017, question: "Can a spatial regression let each relationship vary across space at its own scale instead of forcing one scale on all?", whatTheyDid: "The authors proposed multiscale GWR, which gives each process its own bandwidth through a back-fitting algorithm. They compared it with classical GWR on two simulated data sets and an empirical data set on the Irish famine.", outcome: "MGWR replicated parameter surfaces with different levels of spatial heterogeneity better than GWR and showed the scale at which each process operates.", sourceTitle: "Multiscale Geographically Weighted Regression (MGWR), Annals of the AAG (IDEAS/RePEc record)", sourceUrl: "https://ideas.repec.org/a/taf/raagxx/v107y2017i6p1247-1265.html" },
    {"kind": "typical", "question": "Which drivers of house prices are local and which cover the whole region?", "whatTheyDid": "A housing analyst fits MGWR on sold homes. Lot size and street noise get small bandwidths, so they act locally. Number of rooms gets a large bandwidth, so one rule fits the whole region. They map only the local effects."}],
  repos: [{"fullName": "pysal/mgwr", "role": "implements", "module": "mgwr.gwr.MGWR"}],
  keyPaper: {"title": "Multiscale Geographically Weighted Regression (MGWR)", "authors": "A. Stewart Fotheringham et al.", "year": 2017, "url": "https://doi.org/10.1080/24694452.2017.1352480"},
  fitsWhen: ['Some effects are local and others stretch across the region.', 'You want to know which inputs act locally and which regionally.', 'Plain GWR shows false variation for effects that are really constant.'],
  assumptions: [
    { text: 'The outcome must sit on a number scale where averages mean something, such as price or sales.', check: 'interval-scale' },
    { text: 'Use at least about 300 places. Finding a reach for each input needs several hundred.' },
    { text: 'Inputs that move together can still give unstable local effects.' },
  ],
  alternatives: [
    { id: 'gwr', pickWhen: 'When you have fewer places or want a simpler, faster fit.' },
    { id: 'ols-regression', pickWhen: 'When one slope for the whole map is enough.' },
  ],
  sandbox: {
    prep: ['Add map coordinates to every place.', 'Fill or remove places with a blank outcome or input.', 'Put inputs on similar scales, for example by standardising them.'],
    sliderHelp: { noise: NOISE_VALUES },
    kind: "mgwr", mode: "illustrative", headline: "gain",
    params: [
      slider("places", "Places on the map", 40, 100, 20, 60),
      slider("local", "How much the local effect changes across the map", 0, 1.5, 0.25, 0.75),
      slider("scaleGap", "How different the reach of the effects is", 0, 1.5, 0.25, 0.75),
      noiseSlider(0.5, 'Random wobble in place values'),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Share explained by one slope for the whole map (%)", "methodScore": "Share explained by MGWR (%)"},
    // Illustrative: what one global slope explains is exact on the simulated places. How much more MGWR explains is a made-up weight that grows with the local change and the scale gap.
    compute: mgwrRun,
  },
};
export default detail;
