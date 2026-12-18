import type { MethodDetail } from '../../types';
import { slider, tex, fftRun, NOISE_VALUES } from '../sim';

const detail: MethodDetail = {
  id: "fft",
  analogy: "A chord on a piano is a mix of notes. Your ear can pick them apart. The FFT does the same for any signal: it splits it into steady cycles, from slow to fast, and tells you how strong each one is.",
  formula: { latex: "\\sym{X}{X_k} = \\sum_{t=0}^{\\sym{N}{N}-1} x_t \\, e^{-2\\pi i \\, k t / N}, \\qquad \\text{strength}_k = \\frac{2 |X_k|}{N}", symbols: {"X": "The strength and timing of the cycle that repeats k times across the signal", "N": "The number of readings in the signal"}, substituted: (o) => `\\text{strongest cycle repeats every } ${tex(o.values.period, 1)} \\text{ readings, share of power} = ${tex(o.values.share, 0)}\\%` },
  howToUse: { inputs: ["A list of readings taken at equal time steps", "The time between readings, so you can turn cycles into real periods", "Ideally a whole number of cycles, or a window function to smooth the edges"], steps: ["Remove the average from the readings so the zero-cycle spike does not dominate.", "Run the FFT. It returns one strength for each cycle count from 1 up to half the number of readings.", "Convert each cycle count to a period: readings divided by cycle count.", "Look for peaks. A tall peak is a steady rhythm, such as a weekly or daily cycle."] },
  keyMetrics: [{"name": "Peak period", "range": "2 readings or more", "meaning": "How many readings one repeat of the strongest cycle takes. For daily readings, 7 means a weekly cycle."}, {"name": "Share of power at the peak", "range": "0 to 100%", "meaning": "How much of the signal's energy sits in the strongest cycle. High means one clear rhythm."}, {"name": "Peak height", "range": "0 or more", "meaning": "The size of the strongest cycle in the same units as the readings."}],
  benefits: ["It finds hidden repeating cycles by eye or by rule.", "It is fast: thousands of readings take a fraction of a second.", "It works for sensors, sales, web traffic and audio.", "It is the base for filters and for many forecasting features."],
  interpretingResults: {
    rules: [
      { when: 'the strongest cycle holds 30% or more of the power', metric: 'share', op: 'gte', value: 30, means: 'one clear rhythm dominates the signal' },
      { when: 'the strongest cycle holds less than 30% of the power', metric: 'share', op: 'lt', value: 30, means: 'no single rhythm stands out: the signal is mixed or mostly noise' },
    ],
    answerTheQuestion: "A tall, narrow peak is a steady rhythm in the data. Compare its period with something you know, such as weekdays, shifts or machine speed.",
    nextAction: "Name the peak: what in the real world repeats at that period? Then use the cycle as a feature in a forecast, or set an alert when its strength changes.",
  },
  watchOutFor: ["It assumes a rhythm that stays the same for the whole signal. A rhythm that comes and goes needs wavelets.", "Cycles that do not fit a whole number in the window leak into nearby bins. Use a window function.", "You can only see cycles slower than half the sampling rate, and a faster cycle shows up as a slower one (aliasing).", "A trend looks like a very slow cycle. Remove it first."],
  python: { snippet: `import numpy as np

rng = np.random.default_rng(42)
n = 64
t = np.arange(n)
x = np.sin(2 * np.pi * 3 * t / n) + 0.5 * np.sin(2 * np.pi * 7 * t / n) + 0.2 * rng.normal(size=n)
x = x - x.mean()
amp = 2 * np.abs(np.fft.rfft(x)) / n
top = np.argsort(amp[1:])[::-1][:2] + 1
for k in sorted(top):
    print(f"cycle count {k}: repeats every {n / k:.1f} readings, strength {amp[k]:.2f}")
`, packages: ["numpy"] },
  realWorldExamples: [{"kind": "typical", "question": "Does demand follow a weekly rhythm, and how strong is it?", "whatTheyDid": "A retailer takes 64 weeks of daily-averaged sales and runs the FFT. A tall peak appears at a 7-day period and a smaller one at about 30 days. They schedule staff to the weekly cycle and plan promotions around the monthly one."}],
  repos: [{"fullName": "numpy/numpy", "role": "implements", "module": "numpy.fft.fft"}, {"fullName": "scipy/scipy", "role": "implements", "module": "scipy.fft.fft"}],
  fitsWhen: ['You suspect a hidden repeating cycle, such as weekly or daily.', 'You have thousands of readings and need a fast answer.', 'You want a cycle strength to use as a forecasting feature or an alert.'],
  assumptions: [
    { text: 'Readings must come at equal time steps with no gaps. Fill short gaps first.', check: 'few-missing' },
    { text: 'The rhythm must stay the same across the whole signal. A rhythm that comes and goes needs wavelets.' },
    { text: 'Use at least about 32 readings that cover several repeats of the slowest cycle you care about.' },
  ],
  alternatives: [
    { id: 'wavelets', pickWhen: 'When a rhythm starts and stops and you need to know when.' },
    { id: 'stl-decomposition', pickWhen: 'When you want to split a series into trend, season and leftover rather than list cycles.' },
  ],
  cues: { tool: 'In Excel, Data > Data Analysis > Fourier Analysis (Analysis ToolPak add-in) on a column of readings.' },
  sandbox: {
    prep: ['Fill short gaps so readings come at equal time steps.', 'Remove the trend and subtract the average.', 'Cut the window to a whole number of cycles if you can.'],
    sliderHelp: { noise: NOISE_VALUES },
    kind: "fft", mode: "real", headline: "period",
    params: [
      slider("cycle1", "Cycles of the main rhythm in the signal", 1, 20, 1, 3),
      slider("second", "Strength of a second, weaker rhythm", 0, 1, 0.25, 0.5),
      slider("cycle2", "Cycles of the second rhythm", 1, 30, 1, 7),
      slider("noise", "Random wobble on the signal", 0, 3, 0.5, 0.5),
    ],
    labels: {"period": "Strongest rhythm repeats every (readings)", "peak": "Cycle count of the strongest rhythm", "share": "Share of power in the strongest rhythm (%)", "height": "Strength of the strongest rhythm"},
    // Real: the strengths are the exact FFT, tested against numpy.fft.fft. The signal is simulated.
    compute: fftRun,
  },
};
export default detail;
