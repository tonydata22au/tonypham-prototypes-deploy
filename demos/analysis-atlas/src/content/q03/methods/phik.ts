import type { MethodDetail } from '../../types';
import { anyShape, shapeParams, shapeRules } from '../sim';

const detail: MethodDetail = {
  id: 'phik',
  analogy: 'Cut each column into bins and count how the rows fall into the grid. Ask: how strong would a classic bell-shaped link have to be to make a grid this lopsided? That equivalent strength is the Phi-K score, so numbers, categories and ranks all share one scale.',
  formula: {
    latex: '\\chi^2_{\\text{normal}}(\\sym{phik}{\\phi_K}) = \\sym{chi}{\\chi^2_{\\text{data}}}',
    symbols: {
      phik: 'The Phi-K score: the strength of a bell-shaped (bivariate normal) link that would give the same grid',
      chi: 'The chi-square number of the real grid of counts, after cutting numbers into bins',
    },
  },
  howToUse: {
    inputs: ['A table with a mix of number, category and ordered columns', 'Tell the tool which columns are numbers (it cuts them into bins)', 'At least a few hundred rows for a stable matrix'],
    steps: [
      'Cut each number column into bins so every pair of columns makes a grid of counts.',
      'Work out how lopsided each grid is (a chi-square, with a fix so noise does not look like a link).',
      'Find the correlation of a bell-shaped pair that would give the same chi-square. That is Phi-K.',
      'Collect all the pairs into one matrix, like a normal correlation matrix, and read the strong cells first.',
    ],
  },
  keyMetrics: [
    { name: 'Phi-K', range: '0 to 1', meaning: '0 means no link. 1 means one column fully decides the other. It has no sign.' },
    { name: 'Significance', range: 'any', meaning: 'A z-like score for each pair, so you can tell a real link from noise before reading the size.' },
    { name: 'Gap to Pearson', range: 'any', meaning: 'For two bell-shaped numbers Phi-K matches the absolute value of Pearson\'s r. A bigger Phi-K flags a link that is not a straight line.' },
  ],
  benefits: [
    'One correlation matrix for a messy table that mixes numbers, categories and ranks.',
    'Picks up curved links as well as straight ones.',
    'Comes with a significance score for every pair.',
  ],
  interpretingResults: {
    rules: shapeRules('Phi-K'),
    answerTheQuestion: 'Yes, two columns are linked when Phi-K is clearly above 0 and its significance is high. Read the size for strength.',
    nextAction: 'Open the strongest cells and plot or cross-tabulate each pair to see how the link works.',
  },
  watchOutFor: [
    'It has no sign and does not say what shape the link has.',
    'The score depends on how numbers are cut into bins. Use the same bins when you compare results.',
    'Tiny samples give a noisy score. The built-in noise fix helps but cannot save very small tables.',
    'A link does not prove cause.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from phik import phik_matrix

rng = np.random.default_rng(42)
age = rng.uniform(18, 70, 400)
plan = np.where(age < 30, "basic", np.where(age < 50, "plus", "pro"))
plan = np.where(rng.random(400) < 0.2, rng.choice(["basic", "plus", "pro"], 400), plan)
spend = rng.normal(50, 10, 400)  # unrelated

df = pd.DataFrame({"age": age, "plan": plan, "spend": spend})
print(phik_matrix(df, interval_cols=["age", "spend"]).round(2))
`,
    packages: ['numpy', 'pandas', 'phik'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which columns in a customer table move together, when some are numbers and some are categories?',
      whatTheyDid: 'An analyst runs one Phi-K matrix over age, region, plan, device and spend. The strongest cells show plan goes with age and device. They look into those two first, instead of running a different method for every pair of column types.',
    },
  ],
  repos: [
    { fullName: 'KaveIO/phik', role: 'implements', module: 'phik.phik_matrix' },
  ],
  keyPaper: { title: 'A new correlation coefficient between categorical, ordinal and interval variables with Pearson characteristics', authors: 'M. Baak et al.', year: 2018, url: 'https://arxiv.org/abs/1811.11440' },
  fitsWhen: ["Your table mixes numbers, categories and ranks.", "You want one correlation matrix for the whole table.", "You want curved links picked up as well as straight ones."],
  assumptions: [
    { text: "Number columns are cut into bins, and the score depends on those bins. Reuse the same bins when you compare runs." },
    { text: "You have at least a few hundred rows, because tiny samples give a noisy score." },
    { text: "You do not need a sign or the shape, because the score has neither." },
  ],
  alternatives: [
    { id: "cramers-v", pickWhen: "When both columns are categories and you want a simpler score." },
    { id: "mutual-information", pickWhen: "When you want a ranking of columns against one target." },
    { id: "spearman", pickWhen: "When all columns are numbers or ranks." },
  ],
  sandbox: {
    prep: ["Tell the tool which columns are numbers so it cuts them into bins.", "Remove or fill blanks in the columns you test.", "Keep the same bins when you compare results."],
    kind: 'any-shape-score', mode: 'illustrative', headline: 'score', params: shapeParams(),
    labels: { score: 'Phi-K', pearson: 'Pearson r (for contrast)', n: 'Points' },
    // Illustrative: the score is a made-up curve of signal to noise with a small-sample bump; Pearson's r is real.
    compute: (p, rng) => anyShape(p, rng, { gain: 1, lose: 0, floor: 0.4 }),
  },
};
export default detail;
