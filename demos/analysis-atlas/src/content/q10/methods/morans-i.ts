import type { MethodDetail } from '../../types';
import { slider, tex, moranRun, NOISE_VALUES } from '../sim';

const detail: MethodDetail = {
  id: "morans-i",
  analogy: "Walk across a map of house prices. If the street ahead looks like the one you are on, prices are clustered. If every street differs from its neighbours, they are scattered or alternate. Moran's I turns that walk into one number between about -1 and +1.",
  formula: { latex: "\\sym{I}{I} = \\frac{\\sym{n}{n}}{\\sym{S0}{S_0}} \\cdot \\frac{\\sum_i \\sum_j \\sym{w}{w_{ij}} (x_i - \\bar{x})(x_j - \\bar{x})}{\\sum_i (x_i - \\bar{x})^2}", symbols: {"I": "Moran's I: positive when neighbouring places have similar values, negative when they differ", "n": "The number of places", "S0": "The sum of all neighbour weights", "w": "The weight between places i and j: above 0 if they are neighbours, otherwise 0"}, substituted: (o) => `I = ${tex(o.values.I, 3)},\\ z = ${tex(o.values.z, 2)}` },
  howToUse: { inputs: ["One number for each place, such as price, crime rate or sales", "A rule for which places are neighbours: sharing a border, or within a set distance", "Optional: row-standardised weights so every place counts equally"], steps: ["Decide who counts as a neighbour for each place and build the weight table.", "Subtract the average from every value.", "Multiply each place's difference by the differences of its neighbours, add them up and scale by the total difference.", "Compare I with what pure chance would give (about -1 over n minus 1). A large gap means the pattern is not random."] },
  keyMetrics: [{"name": "Moran's I", "range": "about -1 to +1", "meaning": "Above 0 means similar values sit next to each other. Below 0 means neighbours differ. Near 0 means no pattern."}, {"name": "z-score", "range": "any number", "meaning": "How many standard errors I is from what chance gives. Beyond about 2 either way is unlikely by chance."}, {"name": "p-value", "range": "0 to 1", "meaning": "The chance of seeing a pattern this strong if values were scattered at random. Small means a real pattern."}],
  benefits: ["It tests a map pattern with one number and one p-value.", "It tells you whether treating places as independent is safe.", "It works for any measure on places: counts, rates or averages.", "It is the standard first check before fitting a map model."],
  interpretingResults: {
    rules: [
      { when: 'z is 1.96 or more', metric: 'z', op: 'gte', value: 1.96, means: 'nearby places are clearly alike: values cluster on the map' },
      { when: 'z is -1.96 or less', metric: 'z', op: 'lte', value: -1.96, means: 'nearby places clearly differ: values alternate like a chessboard' },
      { when: 'z is between -1.96 and 1.96', metric: 'z', op: 'between', value: [-1.96, 1.96], means: 'no clear map pattern: the values look scattered at random' },
    ],
    answerTheQuestion: "A clearly positive I means the map has clusters, so look for hot and cold spots and do not treat places as independent. A value near zero means the values look scattered.",
    nextAction: "If I is clearly positive, map the local pattern with a hotspot method, and use a model that allows for neighbours.",
  },
  watchOutFor: ["The answer depends on who you call a neighbour. Test more than one rule.", "One overall number can hide a mix of a hot cluster and a cold cluster.", "Big places and small places can give odd results; use rates, not raw counts.", "The p-value here assumes the values follow a normal distribution. Use a permutation test for skewed data."],
  python: { snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
k = 6                                              # a 6 by 6 grid of places
rows, cols = np.divmod(np.arange(k * k), k)
x = 0.5 * (rows + cols) + rng.normal(0, 1.0, k * k)  # values rise toward one corner, plus noise
W = np.zeros((k * k, k * k))
for i in range(k * k):
    for j in range(k * k):
        if abs(rows[i] - rows[j]) + abs(cols[i] - cols[j]) == 1:   # touching places
            W[i, j] = 1
W = W / W.sum(axis=1, keepdims=True)              # row-standardise
n, S0 = len(x), W.sum()
z = x - x.mean()
I = n / S0 * (z @ W @ z) / (z @ z)
E = -1 / (n - 1)
S1 = 0.5 * ((W + W.T) ** 2).sum()
S2 = ((W.sum(axis=1) + W.sum(axis=0)) ** 2).sum()
var = (n * n * S1 - n * S2 + 3 * S0 ** 2) / ((n * n - 1) * S0 ** 2) - E ** 2
zscore = (I - E) / np.sqrt(var)
print("Moran's I:", round(I, 3))
print("z:", round(zscore, 2), " p:", round(2 * stats.norm.sf(abs(zscore)), 5))
`, packages: ["numpy", "scipy"] },
  realWorldExamples: [
    { kind: 'case', org: "Researchers at Chemeketa Community College and Ton Duc Thang University", year: 2020, question: "Are COVID-19 cases and deaths in US counties spatially clustered, and does this relate to the share of Black residents?", whatTheyDid: "The authors used global and local Moran I statistics on county-level COVID-19 cases and deaths in the United States, alongside demographic and health-system variables.", outcome: "Global Moran I between the percentage of Black Americans and COVID-19 deaths was 0.264 (p < 0.0001).", sourceTitle: "Analysis of COVID-19 Cases Spatial Dependence in US Counties Reveals Health Inequalities (Frontiers in Public Health)", sourceUrl: "https://www.frontiersin.org/articles/10.3389/fpubh.2020.579190/full" },
    {"kind": "typical", "question": "Do neighbouring districts have similar churn, or is it scattered?", "whatTheyDid": "A telecom analyst takes churn rate for each district and defines neighbours as districts that share a border. Moran's I is 0.4 with a tiny p-value, so churn clusters. They check the local hot districts next, then ask what is different about service there."}],
  repos: [{"fullName": "pysal/esda", "role": "implements", "module": "esda.Moran"}],
  fitsWhen: ['You need one number and one p-value for a map pattern.', 'You must decide whether treating places as independent is safe.', 'You are about to fit a map model and want a first check.'],
  assumptions: [
    { text: 'The p-value assumes place values follow a bell curve. Use a permutation test for skewed values.', check: 'roughly-normal' },
    { text: 'Values must sit on a number scale where averages mean something, such as rates or prices.', check: 'interval-scale' },
    { text: 'Use at least about 30 places. Fewer gives an unstable test.' },
    { text: 'Decide who counts as a neighbour first, and test more than one rule.' },
  ],
  alternatives: [
    { id: 'getis-ord', pickWhen: 'When the map shows a pattern and you want to know where the hot and cold spots sit.' },
    { id: 'gwr', pickWhen: 'When you want to test whether a relationship, not a value, changes across the map.' },
  ],
  fixedConstants: [
    {
      key: 'z-95',
      value: '1.96',
      kind: 'convention',
      promise: 'Decide whether a map pattern is strong enough to call real.',
      whatItIs: 'You have a z-score and need a line between a real pattern and chance. A common line is 1.96 either side of zero, which accepts a 5% chance of a false alarm. Some teams use 1.65 for 10% or 2.58 for 1%.',
      appliesWhen: ['Do you have a z-score from the normal-theory test?', 'Do you have at least about 30 places?', 'Is a 5% chance of a false alarm acceptable for this decision?'],
      example: 'A map of store sales gives I = 0.31 and z = 2.4. That is beyond 1.96, so the pattern is unlikely to be chance at the 5% level. A z of 1.5 would fall inside the line.',
      takeaway: 'Treat 1.96 as a common choice, not a rule. Use a stricter line when a false alarm is costly, and a permutation test when values are skewed.',
      sourceUrl: 'https://pro.arcgis.com/en/pro-app/latest/tool-reference/spatial-statistics/what-is-a-z-score-what-is-a-p-value.htm',
    },
  ],
  sandbox: {
    prep: ['Use rates or averages, not raw counts, when places differ in size.', 'Check that every place has at least one neighbour.', 'Remove or fill places with a blank value.'],
    sliderHelp: { noise: NOISE_VALUES },
    kind: "morans-i", mode: "real", headline: "I",
    params: [
      slider("grid", "Grid size (places per side)", 4, 8, 1, 6),
      slider("trend", "How strongly values rise toward one corner", 0, 1.5, 0.25, 0.5),
      slider("noise", "Random wobble in each place", 0.5, 3, 0.5, 1.5),
      slider("nbrs", "Neighbours per place (4 touching, 8 touching and corners)", 4, 8, 4, 4),
    ],
    labels: {"I": "Moran's I", "z": "z-score", "p": "p-value", "expected": "Expected I if values were scattered at random"},
    // Real: I and the normal-theory z and p are exact, tested against numpy and scipy. The grid values are simulated.
    compute: moranRun,
  },
};
export default detail;
