import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, slider, dtwRun, NOISE_VALUES } from '../sim';

const detail: MethodDetail = {
  id: "dtw",
  analogy: "Two people walk the same route, one fast and one slow. Compared step by step, they never match. Dynamic time warping lines up the same landmarks in both walks first, then measures how different they are.",
  formula: { latex: "\\sym{D}{D(i,j)} = \\sym{c}{|x_i - y_j|} + \\min\\{ D(i-1,j),\\, D(i,j-1),\\, D(i-1,j-1) \\}", symbols: {"D": "The cheapest total mismatch for lining up the first i readings of one curve with the first j of the other", "c": "The size of the gap between reading i of one curve and reading j of the other"} },
  howToUse: { inputs: ["Two or more lists of readings, which may have different lengths", "A limit on how far a reading may be stretched, called a warping window", "Curves on a similar scale: standardise them first"], steps: ["Build a table where each cell holds the gap between one reading of curve A and one reading of curve B.", "Find the path from the start to the end of the table with the smallest total gap, stepping right, down or diagonal.", "Read the total as the distance. A small distance means similar shapes, even if timing differs.", "Use the distance to find similar curves or to group them."] },
  keyMetrics: [{"name": "DTW distance", "range": "0 or more", "meaning": "The total mismatch after the best stretching. Lower means more alike. Only compare values from curves on the same scale."}, {"name": "Warping path", "range": "a path through the table", "meaning": "Which reading of one curve lines up with which reading of the other."}, {"name": "Window size", "range": "0 or more readings", "meaning": "The most a reading may be stretched. A small window forbids large shifts."}],
  benefits: ["It matches shapes even when one curve is shifted or stretched.", "It works on curves of different lengths.", "It is the standard for speech, gesture and sensor matching.", "The warping path shows which parts of the curves correspond."],
  interpretingResults: {
    rules: gainRules("DTW sees the match that a point-by-point comparison misses: the curves are alike but out of step", "the curves are close to in step, so a point-by-point comparison is almost as good", 10),
    answerTheQuestion: "A small DTW distance means the shapes are alike once timing is allowed to differ. A big one means the shapes really differ.",
    nextAction: "Use the distance to rank the nearest curves, then look at the top matches by eye to confirm they are alike in a way you care about.",
  },
  watchOutFor: ["It is slow on long curves: the work grows with the square of the length. Use a window or a fast library.", "Too much freedom can match anything to anything. Use a warping window.", "Curves on different scales give distances that cannot be compared. Standardise first.", "It does not tell you why two curves differ in speed."],
  python: { snippet: `import numpy as np
from dtaidistance import dtw

rng = np.random.default_rng(42)
t = np.linspace(0, 4 * np.pi, 80)
a = np.sin(t) + 0.05 * rng.normal(size=t.size)
b = np.sin(t - 0.8) + 0.05 * rng.normal(size=t.size)          # same shape, shifted in time
print("point by point (Euclidean):", round(float(np.linalg.norm(a - b)), 2))
print("DTW distance:", round(float(dtw.distance(a, b)), 2))
`, packages: ["numpy", "dtaidistance"] },
  realWorldExamples: [{"kind": "typical", "question": "Which past days had the same shape of web traffic as today, even if the peak came earlier or later?", "whatTheyDid": "An analyst standardises each day's hourly traffic curve and compares today with 200 past days using DTW. The closest matches show days when a campaign email went out at a different hour, so they use those days to forecast today's evening peak."}],
  repos: [{"fullName": "tslearn-team/tslearn", "role": "implements", "module": "tslearn.metrics.dtw"}, {"fullName": "wannesm/dtaidistance", "role": "implements", "module": "dtaidistance.dtw.distance"}],
  fitsWhen: ['Two curves have the same shape but run at different speeds.', 'Your curves differ in length.', 'You must show which parts of the curves line up.'],
  assumptions: [
    { text: 'Readings must come at equal time steps with no gaps. Fill short gaps first.', check: 'few-missing' },
    { text: 'Put curves on a similar scale first. Standardise them, or distances cannot be compared.' },
    { text: 'Use at least about 20 readings per curve so the shape is clear.' },
  ],
  alternatives: [
    { id: 'rocket', pickWhen: 'When you want to sort many labelled curves into types rather than compare two.' },
    { id: 'matrix-profile', pickWhen: 'When you search one long series for repeating or odd stretches.' },
  ],
  sandbox: {
    prep: ['Fill short gaps in each curve.', 'Standardise each curve to an average of 0 and a spread of 1.', 'Trim each curve to the stretch you want to compare.'],
    sliderHelp: { noise: NOISE_VALUES },
    kind: "dtw", mode: "illustrative", headline: "gain",
    params: [
      slider("length", "Readings in each curve", 20, 60, 10, 40),
      slider("speed", "Wave length of the curves (readings per radian)", 2, 8, 1, 4),
      slider("shift", "How far one curve is shifted (readings)", 0, 10, 1, 4),
      noiseSlider(0.5, 'Random wobble in the readings'),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Point-by-point match (%)", "methodScore": "DTW match (%)"},
    // Illustrative: the point-by-point match is exact on the simulated curves. How much better DTW does is a made-up weight that grows with the shift.
    compute: dtwRun,
  },
};
export default detail;
