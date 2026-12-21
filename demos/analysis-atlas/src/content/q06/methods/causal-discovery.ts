import type { MethodDetail } from '../../types';
import { barsOf, mean } from '../sim';

const corr = (a: number[], b: number[]) => {
  const ma = mean(a), mb = mean(b);
  const sab = a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0);
  const d = Math.sqrt(a.reduce((s, v) => s + (v - ma) ** 2, 0) * b.reduce((s, v) => s + (v - mb) ** 2, 0));
  return d > 1e-12 ? sab / d : NaN;
};

const detail: MethodDetail = {
  id: 'causal-discovery',
  analogy: 'Detectives with no suspect list. You see three things that move together, then notice that once you hold the middle one still, the other two stop moving together. That tells you the middle one sits between them, like a relay runner.',
  formula: {
    latex: '\\sym{r}{r_{XZ \\cdot Y}} = \\dfrac{r_{XZ} - r_{XY}\\,r_{YZ}}{\\sqrt{(1 - r_{XY}^{2})(1 - r_{YZ}^{2})}}',
    symbols: {
      r: 'How strongly X and Z still move together after Y is held fixed (the partial correlation); close to 0 means the link ran through Y',
    },
  },
  howToUse: {
    inputs: ['A table with many measured columns and no hidden-factor worries you cannot rule out', 'Enough rows to test links reliably, at least a few hundred', 'Some judgement about which arrows are impossible (for example, the future cannot cause the past)'],
    steps: [
      'Start with every pair linked, then remove a link when two columns become unrelated once some others are held fixed (this is the PC method). LiNGAM instead uses the shape of the noise to point arrows.',
      'Point the arrows that the removed links force, and leave the rest undecided.',
      'Show the graph to someone who knows the business, throw out arrows that make no sense, and confirm the rest with an experiment.',
    ],
  },
  keyMetrics: [
    { name: 'Partial correlation', range: '-1 to 1', meaning: 'How strongly two columns still link after others are held fixed. Near 0 means no direct link.' },
    { name: 'Edges found', range: 'a count', meaning: 'How many direct links the method kept. Too many or too few edges often means a settings problem.' },
    { name: 'Edge stability', range: '0 to 100% of re-runs', meaning: 'How often an arrow appears across re-draws of the data. Low stability means do not trust that arrow.' },
  ],
  benefits: [
    'Suggests which links are direct and which run through a middle step, without a diagram from you.',
    'Gives a short list of causal ideas to test with an experiment.',
    'Scales to many columns.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the partial correlation is 0.2 or more in size', metric: 'partial', op: 'abs-gte', value: 0.2, means: 'a direct link remains between X and Z: keep that edge' },
      { when: 'the partial correlation is under 0.2 in size', metric: 'partial', op: 'abs-lt', value: 0.2, means: 'the link vanishes once Y is held fixed: X and Z are linked only through Y' },
    ],
    answerTheQuestion: 'These methods suggest which arrows are plausible; they do not prove them. Treat the graph as a list of ideas to test.',
    nextAction: 'Take the three strongest suggested arrows to a domain expert and design an experiment or a before/after check for each.',
  },
  watchOutFor: [
    'Hidden factors that drive two columns produce arrows that do not exist.',
    'Many arrows stay undecided: the data alone cannot tell which way they point.',
    'Results swing with the test cut-off and the number of rows. Re-run on resamples.',
    'It assumes the cut-offs and the noise shape fit your data. Check the assumptions of the chosen method.',
  ],
  fitsWhen: ["You do not know what causes what and want a short list of ideas to test.","You have many measured columns.","You can rule out some arrows by common sense, such as the future causing the past."],
  assumptions: [
    {text: "No hidden factor drives two of your columns, or you can rule it out."},
    {text: "Many arrows will stay undecided: the data cannot always tell which way they point."},
    {text: "Results shift with the cut-offs, so re-run on resamples."},
    {text: "Few rows have missing values.", check: "few-missing"},
  ],
  alternatives: [
    { id: "causal-dags", pickWhen: "When you know or can argue which factors cause which and want to plan the adjustment." },
    { id: "sem", pickWhen: "When you already have a chain in mind and want to test it." },
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n = 2000
x = rng.normal(0, 1, n)
y = 1.5 * x + rng.normal(0, 1, n)            # X -> Y
z = 1.5 * y + rng.normal(0, 1, n)            # Y -> Z, no direct X -> Z

r = np.corrcoef([x, y, z])
rxz, rxy, ryz = r[0, 2], r[0, 1], r[1, 2]
partial = (rxz - rxy * ryz) / np.sqrt((1 - rxy**2) * (1 - ryz**2))
print(f"corr(X, Z) = {rxz:.2f}")
print(f"corr(X, Z | Y) = {partial:.2f}  <- near 0, so drop the X - Z edge")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Marazopoulou, Ghosh, Lade and Jensen (manufacturing yield study)', year: 2016,
      question: 'Which production and test factors drive yield loss on a real manufacturing line?',
      whatTheyDid: 'The authors applied causal structure learning to real data collected from a manufacturing line, to learn interpretable causal models of what affects yield. They also describe the challenges of assembly line data.',
      sourceTitle: 'Causal Discovery for Manufacturing Domains (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1605.04056',
    },
    {
      kind: 'typical',
      question: 'Which of 40 website behaviours actually drive sign-ups, as opposed to merely moving with them?',
      whatTheyDid: 'An analyst runs a constraint-based search (PC) on 40 columns for 20,000 sessions, keeps the arrows into sign-up that survive on resamples, and picks three to test with an A/B test.',
    },
  ],
  repos: [
    { fullName: 'py-why/causal-learn', role: 'implements', module: 'causallearn.search.ConstraintBased.PC' },
    { fullName: 'cdt15/lingam', role: 'implements', module: 'lingam.DirectLiNGAM' },
  ],
  sandbox: {
    kind: 'discovery', mode: 'illustrative', headline: 'partial',
    prep: ["Keep only the columns you want to link, one column per factor.","Fill or drop rows with missing values.","List the arrows that are impossible, such as the future causing the past."],
    params: [
      { key: 'strength', label: 'Link strength X → Y → Z', min: 0, max: 3, step: 0.25, default: 1.5, meaning: "How strongly each link in the chain X to Y to Z pushes.", fromData: "Correlation between each pair of neighbouring columns in your table." },
      { key: 'direct', label: 'Extra direct link X → Z', min: 0, max: 2, step: 0.25, default: 0, meaning: "An extra direct link from X to Z that skips Y.", fromData: "Correlation between X and Z after removing the part explained by Y." },
      { key: 'noise', label: "Row-to-row swings", min: 0.1, max: 3, step: 0.1, default: 1, meaning: "Unexplained swings in each column from row to row", fromData: "Spread of each column around what its neighbours predict." },
      { key: 'n', label: 'Number of rows', min: 50, max: 2000, step: 50, default: 500, meaning: "How many rows you have to test links with.", fromData: "Row count of your file." },
    ],
    labels: { partial: 'X–Z link with Y held fixed', raw: 'X–Z link, plain' },
    compute: (p, rng) => {
      const x: number[] = [], y: number[] = [], z: number[] = [];
      for (let i = 0; i < Math.round(p.n); i++) {
        const xi = rng.normal(), yi = p.strength * xi + p.noise * rng.normal();
        x.push(xi); y.push(yi); z.push(p.strength * yi + p.direct * xi + p.noise * rng.normal());
      }
      const rxz = corr(x, z), rxy = corr(x, y), ryz = corr(y, z);
      const d = Math.sqrt((1 - rxy ** 2) * (1 - ryz ** 2));
      const partial = d > 1e-6 ? (rxz - rxy * ryz) / d : NaN;
      return { values: { partial, raw: rxz }, chart: barsOf([['Plain link', rxz], ['Y held fixed', partial]]) };
    },
  },
};
export default detail;
