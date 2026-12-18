import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, slider, hotspotRun, NOISE_VALUES } from '../sim';

const detail: MethodDetail = {
  id: "getis-ord",
  analogy: "Think of a weather map with a dot for each town's temperature. One warm town is just a warm town. A patch of warm towns together is a heat wave. Gi* checks, place by place, whether the neighbourhood is warmer or cooler than chance would explain.",
  formula: { latex: "\\sym{G}{G_i^*} = \\frac{\\sum_j \\sym{w}{w_{ij}} x_j - \\bar{x} \\sum_j w_{ij}}{S \\sqrt{\\left[ n \\sum_j w_{ij}^2 - \\left( \\sum_j w_{ij} \\right)^2 \\right] / (n - 1)}}", symbols: {"G": "The z-score for place i: positive means a hot spot, negative means a cold spot", "w": "The weight between place i and place j, including place i itself"} },
  howToUse: { inputs: ["One number for each place, such as cases, sales or crime", "A rule for which places are neighbours", "A distance or neighbour count that fits the scale of the effect you are looking for"], steps: ["Define each place's neighbourhood, including the place itself.", "Add up the values in the neighbourhood and compare with what you would expect if values were scattered at random.", "Turn the gap into a z-score for each place.", "Correct for testing many places, then map the places with large positive scores (hot spots) and large negative scores (cold spots)."] },
  keyMetrics: [{"name": "Gi* z-score", "range": "any number", "meaning": "Above about 2 is a hot spot, below about -2 is a cold spot, near 0 is unremarkable."}, {"name": "p-value", "range": "0 to 1", "meaning": "The chance of a neighbourhood this extreme if values were scattered at random. Correct it for the number of places tested."}, {"name": "Confidence level", "range": "90%, 95%, 99%", "meaning": "How sure the map is that a place is a hot or cold spot after correction."}],
  benefits: ["It shows where on the map the action is, not only whether there is any.", "Hot and cold spots are easy for non-experts to read on a map.", "It finds clusters of high values that are not the highest single values.", "It works on points or areas."],
  interpretingResults: {
    rules: gainRules("Gi* finds the real hot block that a top-values list scatters across the map", "a top-values list already lands in the hot block: the heat is strong enough to see by eye", 10),
    answerTheQuestion: "Places flagged as hot spots sit in neighbourhoods where values are high more than chance explains. They are where to look first.",
    nextAction: "Map the hot and cold spots and ask what the places have in common. Use a model to test the reasons you suspect.",
  },
  watchOutFor: ["Testing many places at once creates false alarms. Correct for that.", "The result depends on the neighbourhood size you pick.", "Edge places have fewer neighbours, which can distort results.", "A hot spot shows where the values are high, not why."],
  python: { snippet: `import numpy as np
from esda.getisord import G_Local
from libpysal.weights import lat2W

rng = np.random.default_rng(42)
k = 8
w = lat2W(k, k, rook=False)                         # a grid where touching places and corners count as neighbours
x = rng.normal(0, 1, k * k)
x[[9, 10, 17, 18]] += 3.0                           # a planted hot block
g = G_Local(x, w, star=True, seed=42)
hot = np.flatnonzero((g.Zs > 1.96) & (g.p_sim < 0.05))
print("hot spot places:", hot.tolist())
print("largest z:", round(g.Zs.max(), 2))
`, packages: ["esda", "libpysal", "numpy"] },
  realWorldExamples: [{"kind": "typical", "question": "Where are the pockets of unusually high claims or crime?", "whatTheyDid": "An insurer maps claim counts by postcode and runs Gi* with neighbours defined by distance. A cluster of five postcodes comes out as a 99% hot spot. The team reviews those postcodes for fraud rings and local repair-cost changes."}],
  repos: [{"fullName": "pysal/esda", "role": "implements", "module": "esda.G_Local"}],
  fitsWhen: ['You want to see where the action is on the map, not only whether there is any.', 'Non-experts must read the result as hot and cold spots on a map.', 'You look for clusters of high values, not single highest values.'],
  assumptions: [
    { text: 'Values must sit on a number scale where averages mean something, such as cases per 1,000 people.', check: 'interval-scale' },
    { text: 'Few places may lack a value. A blank place breaks the sums of its neighbours.', check: 'few-missing' },
    { text: 'Use at least about 30 places so each neighbourhood holds several.' },
    { text: 'Pick a neighbourhood size that fits the pattern you look for, and correct for testing many places.' },
  ],
  alternatives: [
    { id: 'morans-i', pickWhen: 'When you first need one number for whether the whole map is clustered.' },
    { id: 'dbscan', pickWhen: 'When you want to group nearby points by density rather than test values.' },
  ],
  fixedConstants: [
    {
      key: 'z-95',
      value: '1.96',
      kind: 'convention',
      promise: 'Decide which places are hot or cold enough to flag.',
      whatItIs: 'You have a z-score and need a line between a real pattern and chance. A common line is 1.96 either side of zero, which accepts a 5% chance of a false alarm. Some teams use 1.65 for 10% or 2.58 for 1%.',
      appliesWhen: ['Have you added each place\'s neighbours before scoring?', 'Do you have at least about 30 places?', 'Have you chosen a confidence level, such as 95%?'],
      example: 'A place scores a Gi* z of 2.3 once its neighbours are added. That is past 1.96, so it is flagged hot at 95%. Another place scores 1.4 and stays unflagged.',
      takeaway: 'With many places, use the corrected p-value rather than the raw 1.96 line, or false alarms creep in.',
      sourceUrl: 'https://pro.arcgis.com/en/pro-app/latest/tool-reference/spatial-statistics/what-is-a-z-score-what-is-a-p-value.htm',
    },
  ],
  sandbox: {
    prep: ['Use rates, not raw counts, when places differ in size.', 'Fill or remove places with a blank value.', 'Check that no place sits alone with no neighbours.'],
    sliderHelp: { noise: NOISE_VALUES },
    kind: "getis-ord", mode: "illustrative", headline: "gain",
    params: [
      slider("places", "Places on the map", 40, 100, 20, 60),
      slider("hotShare", "Share of places in the hot block", 0.1, 0.5, 0.1, 0.2),
      slider("heat", "How much hotter the hot block is", 0, 3, 0.5, 1.5),
      noiseSlider(0.5, 'Random wobble in place values'),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Hot-block places among the top 10% by value (%)", "methodScore": "Hot-block places found by Gi* (%)"},
    // Illustrative: the top-10%-by-value hit rate is exact on the simulated places. How much Gi* adds is a made-up weight.
    compute: hotspotRun,
  },
};
export default detail;
