import type { MethodDetail } from '../../types';
import { gainRules, noiseSlider, slider, waveletRun, NOISE_VALUES } from '../sim';

const detail: MethodDetail = {
  id: "wavelets",
  analogy: "An FFT tells you which notes appear in a song, but not when. A wavelet view is the sheet music: it shows which notes play and when each starts and stops, so a short burst of vibration shows up where it happens.",
  formula: { latex: "\\sym{W}{W(a, b)} = \\frac{1}{\\sqrt{\\sym{a}{a}}} \\int x(t) \\, \\psi^{*}\\!\\left( \\frac{t - \\sym{b}{b}}{a} \\right) dt", symbols: {"W": "How strongly the stretched wavelet matches the signal at scale a and time b", "a": "The scale: small values pick up fast wiggles, large values pick up slow ones", "b": "The time position where the wavelet is placed"} },
  howToUse: { inputs: ["A list of readings taken at equal time steps", "A choice of wavelet, such as Morlet or Mexican hat", "A range of scales: how fast to how slow a rhythm to look for"], steps: ["Choose a wavelet shape and a range of scales.", "Slide the wavelet along the signal at each scale and measure how well it matches.", "Build a map with time on one axis and scale (rhythm speed) on the other.", "Read the map: bright patches show when each rhythm is present."] },
  keyMetrics: [{"name": "Wavelet power", "range": "0 or more", "meaning": "How strong a rhythm is at a given time and scale. Bright patches mark where it appears."}, {"name": "Scale", "range": "1 or more", "meaning": "The size of the wavelet. A larger scale picks up a slower rhythm."}, {"name": "Cone of influence", "range": "region of the map", "meaning": "The part of the map near the edges where the result is unreliable."}],
  benefits: ["It shows when a rhythm starts and stops, which an FFT cannot.", "It handles short bursts and changing rhythms well.", "It also denoises signals and compresses them.", "It works across many scales at once."],
  interpretingResults: {
    rules: gainRules("the wavelet map pins down when the burst happens, which a plain frequency view cannot", "the burst fills most of the signal, so guessing its timing is nearly as good", 10),
    answerTheQuestion: "Bright patches on the map are the times and speeds where the signal has energy. Compare the timing with events you know about.",
    nextAction: "Pick the time window where a rhythm appears and look at what happened then. If it matches a known event, you have a signal for that event.",
  },
  watchOutFor: ["The edges of the map are unreliable. Ignore the cone of influence.", "The wavelet shape and scale range change the picture. Try more than one.", "Time and rhythm resolution trade off: you cannot have both sharp.", "Nearby bright patches may be one rhythm smeared by the method."],
  python: { snippet: `import numpy as np
import pywt

rng = np.random.default_rng(42)
n = 256
t = np.arange(n)
x = 0.3 * rng.normal(size=n)
x[100:140] += np.sin(2 * np.pi * t[100:140] / 8)    # a burst of a fast rhythm between readings 100 and 140
coefs, freqs = pywt.cwt(x, scales=np.arange(2, 33), wavelet="morl")
power = np.abs(coefs) ** 2
scale_idx, time_idx = np.unravel_index(power.argmax(), power.shape)
print("strongest rhythm at scale", scale_idx + 2, "around reading", time_idx)
`, packages: ["numpy", "PyWavelets"] },
  realWorldExamples: [
    { kind: 'case', org: "FBI, with NIST and Los Alamos National Laboratory", year: 1994, question: "How can an enormous archive of fingerprint images be stored and exchanged at a fraction of the size without losing the detail matching needs?", whatTheyDid: "The FBI, in close coordination with NIST, developed the Wavelet Scalar Quantization (WSQ) algorithm, which compresses fingerprint images using a wavelet transform, as a standard method for criminal-justice fingerprint files.", sourceTitle: "WSQ Bibliography (NIST)", sourceUrl: "https://www.nist.gov/itl/iad/image-group/wsq-bibliography" },
    {"kind": "typical", "question": "When did the machine start to vibrate at an odd speed?", "whatTheyDid": "A plant records a vibration sensor for a week. An FFT shows an odd frequency but not when it began. A wavelet map shows it starts three hours before each breakdown, so the team sets an alert on that rhythm."}],
  repos: [{"fullName": "PyWavelets/pywt", "role": "implements", "module": "pywt.cwt"}],
  fitsWhen: ['A rhythm starts, stops or changes speed over time.', 'You must catch short bursts, not only steady cycles.', 'You also want to denoise or compress the signal.'],
  assumptions: [
    { text: 'Readings must come at equal time steps with no gaps. Fill short gaps first.', check: 'few-missing' },
    { text: 'Use at least about 64 readings so a few cycles of each rhythm fit inside.' },
    { text: 'Ignore the edges of the map, where results are unreliable.' },
  ],
  alternatives: [
    { id: 'fft', pickWhen: 'When the rhythm stays steady and you only need how strong each cycle is.' },
    { id: 'matrix-profile', pickWhen: 'When you look for repeating or odd shapes rather than rhythms.' },
  ],
  sandbox: {
    prep: ['Fill short gaps so readings come at equal time steps.', 'Remove the trend and subtract the average.', 'Standardise the signal if you compare several.'],
    sliderHelp: { noise: NOISE_VALUES },
    kind: "wavelets", mode: "illustrative", headline: "gain",
    params: [
      slider("length", "Readings in the signal", 100, 500, 100, 300),
      slider("burst", "Length of the burst (readings)", 10, 100, 10, 40),
      slider("power", "Strength of the burst", 0, 3, 0.5, 1.5),
      noiseSlider(0.5, 'Random wobble in the readings'),
    ],
    labels: {"gain": "Extra score vs the plain approach (points)", "baseline": "Chance of naming the burst's moment by luck (%)", "methodScore": "Share of the burst located by the wavelet map (%)"},
    // Illustrative: the chance of guessing the burst moment (burst length over signal length) is exact. How well a wavelet map locates it is a made-up weight.
    compute: waveletRun,
  },
};
export default detail;
