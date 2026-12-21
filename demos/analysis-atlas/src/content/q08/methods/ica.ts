import type { MethodDetail } from '../../types';
import { colsSlider, gainRules, icaRun, noiseSlider, rowsSlider, tex } from '../simDr';

const detail: MethodDetail = {
  id: 'ica',
  analogy: 'Picture a party where three people talk at once and three microphones sit in different corners. Each microphone records a different blend of the three voices. ICA takes the three blends and works out the three separate voices, using one idea: separate voices are unrelated to each other and do not sound like a bell curve.',
  formula: {
    latex: '\\sym{X}{X} = \\sym{S}{S}\\,\\sym{A}{A}^{\\top}, \\qquad \\sym{S}{S} = \\sym{X}{X}\\,\\sym{W}{W}^{\\top}',
    symbols: {
      X: 'The recorded columns: each is a blend of the hidden signals',
      S: 'The hidden signals, as many as you ask for, each unrelated to the others',
      A: 'The mixing recipe: how much of each hidden signal ends up in each recorded column',
      W: 'The unmixing recipe that ICA looks for, so that the signals come out as independent as possible',
    },
    substituted: (o) => `\\text{PCA recovers the hidden signals to } ${tex(o.values.baseline, 0)}\\%;\\ \\text{ICA to about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['Several columns that are blends of a few hidden signals, such as microphones, sensors or EEG channels', 'The number of hidden signals to look for, at most the number of columns', 'Enough rows: hundreds at least, since the method uses the shape of each signal'],
    steps: [
      'Centre the columns and whiten them, which means removing their overlap first. Most libraries do this for you.',
      'Run ICA for the number of signals you expect. Try a few values.',
      'Plot every separated signal and decide which are real and which are noise or interference.',
      'To clean a recording, drop the unwanted signals and rebuild the columns from the rest.',
    ],
  },
  keyMetrics: [
    { name: 'Match to known sources', range: '0 to 1', meaning: 'When you have a clean reference, such as a heartbeat, the correlation between it and the best separated signal. Close to 1 means it was found.' },
    { name: 'Non-Gaussianity of each signal', range: 'a score', meaning: 'How far from a bell curve a signal is. ICA works through this, so signals that are all bell-shaped cannot be separated.' },
    { name: 'Stability across runs', range: '0 to 1', meaning: 'Whether the same signals come back with a different random start. Unstable signals should not be trusted.' },
  ],
  benefits: [
    'Pulls apart signals that were added together, which PCA cannot do, since PCA only finds uncorrelated directions.',
    'Removes interference such as eye blinks or mains hum without filtering away the signal you want.',
    'Needs no labels and no knowledge of the mixing recipe.',
  ],
  interpretingResults: {
    rules: gainRules(
      'pulls the hidden signals apart',
      'the hidden signals are not bell-shaped, and ICA separates them clearly better than PCA',
      'the hidden signals look bell-shaped, so ICA has nothing to grip and does no better than PCA'),
    answerTheQuestion: 'Yes, when the hidden signals are independent and not bell-shaped, ICA separates them, and PCA does not. If they are bell-shaped, no method can separate them from this evidence alone.',
    nextAction: 'Plot each separated signal and name it. Check stability by running ICA with several random starts and keeping the signals that always come back.',
  },
  fitsWhen: [
    'Your columns are blends of a few hidden signals.',
    'You want to remove interference such as hum without filtering away the signal you want.',
    'You have no labels and no mixing recipe.',
  ],
  assumptions: [
    { text: 'Every column holds a number whose average means something.', check: 'interval-scale' },
    { text: 'The hidden signals are not bell-shaped. ICA cannot separate bell-shaped signals.' },
    { text: 'The blend is a plain sum. Delays and echoes need other methods.' },
    { text: 'You choose how many signals to look for, and a wrong number splits or merges them. Use at least 200 rows.' },
  ],
  alternatives: [
    { id: 'pca', pickWhen: 'When you only need uncorrelated directions, not independent sources.' },
    { id: 'nmf', pickWhen: 'When the parts are all positive, such as topics or spend.' },
  ],
  watchOutFor: [
    'It cannot separate signals that are bell-shaped, and it may fail when two of the hidden signals are nearly the same.',
    'The order, size and sign of the signals are arbitrary. You must read them to know which is which.',
    'You must choose how many signals to look for, and a wrong number splits or merges them.',
    'It assumes the blend is a plain sum. Delays and echoes need other methods.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.decomposition import FastICA, PCA

rng = np.random.default_rng(42)
t = np.linspace(0, 8, 2000)
s1 = np.sin(2 * t)                                   # voice 1: a smooth wave
s2 = np.sign(np.sin(3 * t))                          # voice 2: a square wave
S = np.column_stack([s1, s2]) + rng.normal(0, 0.05, (2000, 2))
A = np.array([[1.0, 0.5], [0.4, 1.0], [0.7, 0.8]])   # 3 microphones, each a different blend
X = S @ A.T

ica = FastICA(n_components=2, whiten="unit-variance", random_state=42)
pca = PCA(n_components=2).fit_transform(X)
est = ica.fit_transform(X)

def best_match(est_cols, true_col):
    return max(abs(np.corrcoef(est_cols[:, k], true_col)[0, 1]) for k in range(est_cols.shape[1]))

for name, true in (("smooth wave", s1), ("square wave", s2)):
    print(f"{name}: PCA match {best_match(pca, true):.2f}, ICA match {best_match(est, true):.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Clinical Neurophysiology Section, Clínica Universitaria, University of Navarra',
      question: 'Can heartbeat, eye movement, 50 Hz mains interference, muscle and electrode artifacts be removed from a brain recording without damaging the signal the doctors need?',
      whatTheyDid: 'The team applied ICA to 80 samples of standard EEG recordings that contained known artifacts. They calculated the components with the JADE algorithm, dropped the ones linked to the artifacts and rebuilt the signal from the rest.',
      outcome: 'ICA cleaned the signals in all 80 samples, the shape and place of the spikes stayed very similar, and the rest of the signal did not change significantly.',
      sourceTitle: 'Independent component analysis as a tool to eliminate artifacts in EEG: a quantitative study (Journal of Clinical Neurophysiology)',
      sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/14530738/',
      year: 2003,
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.decomposition.FastICA' },
    { fullName: 'mne-tools/mne-python', role: 'implements', module: 'mne.preprocessing.ICA', note: 'For brain recordings such as EEG and MEG' },
  ],
  sandbox: {
    prep: ['Fill or drop blank cells.', 'Centre each column.', 'Check that you have at least as many columns as signals you expect.'],
    kind: 'ica', mode: 'illustrative', headline: 'gain',
    params: [
      { key: 'sources', label: 'Hidden signals mixed into the columns', min: 2, max: 4, step: 1, default: 3, meaning: 'How many hidden signals were mixed together.', fromData: 'Count the devices or sources that recorded or produced the signals, such as microphones.' },
      colsSlider(), noiseSlider(),
      { key: 'bell', label: 'How bell-shaped the hidden signals are (0 = not at all)', min: 0, max: 1, step: 0.1, default: 0.2, meaning: 'How bell-shaped the hidden signals are; high values defeat ICA.', fromData: 'Check each recorded column for long tails or lopsided values; bell-shaped columns separate poorly.' },
      rowsSlider(),
    ],
    labels: { gain: 'Extra hidden-signal match vs plain PCA (points)', baseline: 'Plain PCA, best match to each hidden signal (%)', methodScore: 'ICA, best match to each hidden signal (%)' },
    // Illustrative: PCA's best match to each hidden signal is exact. The ICA rescue weight is made up and falls as the signals get more bell-shaped.
    compute: icaRun,
  },
};
export default detail;
