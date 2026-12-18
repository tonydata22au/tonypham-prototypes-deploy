import type { MethodDetail } from '../../types';
import { gainVs, irtRun, tex } from '../simLat';

const detail: MethodDetail = {
  id: 'irt',
  analogy: 'Picture a high-jump bar that can be set at any height, and athletes of different strength. Whether an athlete clears the bar depends on both: their strength and the height. A test is the same: each question has a difficulty, each person has an ability, and the chance of a right answer depends on how the two compare. IRT works out both sets of numbers together from a grid of right and wrong answers, so that a person is not simply scored by how many questions they got right.',
  formula: {
    latex: 'P(\\text{right}) = \\frac{1}{1 + e^{-\\sym{a}{a_j}(\\sym{th}{\\theta_i} - \\sym{b}{b_j})}}',
    symbols: {
      th: 'The ability of person i, on a scale where 0 is average. Higher means more able',
      b: 'The difficulty of question j: the ability at which a person has a 50% chance of a right answer',
      a: 'How sharply question j tells strong from weak people. In the simplest version (Rasch) this is the same for all questions',
    },
    substituted: (o) => `\\text{plain score tracks ability to } ${tex(o.values.baseline, 0)}\\%;\\ \\text{IRT to about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A table of right and wrong answers (1 and 0): one row per person, one column per question', 'At least 10 or so questions and a few hundred people for stable results', 'Questions that all measure one thing, such as one skill'],
    steps: [
      'Check that the questions measure one thing. If they measure two, fit two separate scales.',
      'Fit the simplest model first (Rasch, one difficulty per question) and a richer one (a sharpness per question) and compare the fit.',
      'Look at each question: remove or rewrite the ones that are too easy, too hard or do not separate strong from weak people.',
      'Score each person by their ability estimate, which also comes with a margin of error.',
    ],
  },
  keyMetrics: [
    { name: 'Item difficulty', range: 'about -3 to 3', meaning: 'Where on the ability scale a question is 50-50. A good test spreads its questions across the range of people you test.' },
    { name: 'Item discrimination', range: '0 and up', meaning: 'How steeply the chance of a right answer rises with ability. Under about 0.5 means the question barely tells people apart.' },
    { name: 'Test information', range: '0 and up, per ability level', meaning: 'How precisely the test measures at each ability level. The margin of error is the inverse of this.' },
  ],
  benefits: [
    'Puts people and questions on the same scale, so different sets of questions can be compared.',
    'Gives each score a margin of error that depends on the person\'s level, not one number for all.',
    'Lets you build shorter or adaptive tests by picking the questions that fit each person.',
  ],
  interpretingResults: {
    rules: gainVs(
      'a plain right-answer count',
      'ranks people by true ability',
      'the questions differ a lot in difficulty and sharpness, so IRT ranks people clearly better than a plain right-answer count',
      'the questions are alike, so a plain right-answer count ranks people almost as well as IRT'),
    answerTheQuestion: 'Yes, each person\'s ability and each question\'s difficulty can be put on one scale, as long as the questions measure one thing and the model fits them.',
    nextAction: 'Drop questions with low discrimination, add questions where the test is not precise enough, and check that the model fits before reporting scores.',
  },
  fitsWhen: [
    'You want to compare people who took different sets of questions.',
    'You want a margin of error that depends on each person\'s level.',
    'You want to build shorter or adaptive tests.',
  ],
  assumptions: [
    { text: 'All questions measure one ability. A mixed test breaks this.' },
    { text: 'You have at least 10 questions and a few hundred people, so 300 or more, for stable results.' },
    { text: 'Perfect and zero scores have no finite ability estimate, so most software gives them a capped value.' },
    { text: 'Questions work the same for different groups of people. Check this before you compare groups.' },
  ],
  alternatives: [
    { id: 'factor-analysis', pickWhen: 'When answers are ratings on a scale, not right or wrong.' },
    { id: 'latent-class-analysis', pickWhen: 'When you suspect hidden types of people, not one ability scale.' },
  ],
  fixedConstants: [
    {
      key: 'irt',
      value: '1.702',
      kind: 'convention',
      promise: 'Match the logistic curve to the normal curve so the two scoring models agree.',
      whatItIs: 'Item response theory can use a logistic curve or a normal curve for the chance of a right answer. Multiplying the logistic exponent by 1.702 makes the two nearly match. That is a historical choice, close under one common measure of the gap. Other measures give about 1.6 to 1.75.',
      appliesWhen: ['Do you compare a logistic model with a normal-curve (probit) model?', 'Is your test scored right or wrong?', 'Do you read published sharpness values that mention a scaling constant?'],
      example: 'A question has a sharpness of 1.2 in a normal-curve model. The same question reads about 1.2 × 1.702 ≈ 2.0 in a logistic model.',
      takeaway: 'Check which scale your software uses before you compare sharpness values. Many tools drop the constant, so say which version you report.',
      sourceUrl: 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2023.1267219/full',
    },
  ],
  watchOutFor: [
    'It assumes one ability behind all the questions. A mixed test breaks this.',
    'Perfect and zero scores have no finite ability estimate. Most software gives them a capped value.',
    'Small groups give shaky difficulties. Rasch models need fewer people than richer ones, but still a few hundred.',
    'A question can work differently for different groups of people. Check this (differential item functioning) before comparing groups.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n, m = 400, 12
ability = rng.normal(size=n)                                  # true ability of each person
difficulty = np.linspace(-2, 2, m)                            # true difficulty of each question
p = 1 / (1 + np.exp(-(ability[:, None] - difficulty[None, :])))
Y = (rng.random((n, m)) < p).astype(float)                    # 1 = right, 0 = wrong

keep = (Y.sum(1) > 0) & (Y.sum(1) < m)                        # perfect and zero scores have no finite ability
Y = Y[keep]
theta, b = np.zeros(len(Y)), np.zeros(m)
for _ in range(100):                                          # joint maximum likelihood by Newton steps (Rasch model)
    P = 1 / (1 + np.exp(-(theta[:, None] - b[None, :])))
    theta += np.clip((Y - P).sum(1) / (P * (1 - P)).sum(1), -1, 1)
    P = 1 / (1 + np.exp(-(theta[:, None] - b[None, :])))
    b += np.clip((P - Y).sum(0) / (P * (1 - P)).sum(0), -1, 1)
    b -= b.mean()

print("estimated difficulty:", np.round(b, 2))
print("correlation with true ability:", round(float(np.corrcoef(theta, ability[keep])[0, 1]), 3))
print("correlation of plain score with true ability:", round(float(np.corrcoef(Y.sum(1), ability[keep])[0, 1]), 3))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'John P. Lalor, Hao Wu and Hong Yu (paper in Empirical Methods in Natural Language Processing)',
      question: 'Can a test set for an AI system be built so that hard and easy questions are told apart, instead of every question counting the same?',
      whatTheyDid: 'The authors collected a large number of human answers to Recognizing Textual Entailment questions and fitted an item response theory model. This gave each question a difficulty and a discriminating power, and let them compare AI systems with the human population on one ability scale.',
      outcome: 'They report that the IRT model gives more insight into system performance than standard accuracy, and that a high accuracy score does not always mean a high IRT score.',
      sourceTitle: 'Building an Evaluation Scale using Item Response Theory (Proc. Conference on Empirical Methods in Natural Language Processing)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5167538/',
      year: 2016,
    },
  ],
  repos: [
    { fullName: 'eribean/girth', role: 'implements', module: 'girth.twopl_mml', note: 'Rasch, 2PL and 3PL fits' },
    { fullName: 'nd-ball/py-irt', role: 'implements', module: 'py_irt', note: 'Bayesian IRT with variational inference' },
  ],
  sandbox: {
    prep: ['Code right answers as 1 and wrong answers as 0.', 'Remove people who skipped most questions.', 'Remove questions that everyone gets right or everyone gets wrong.'],
    kind: 'irt', mode: 'illustrative', headline: 'gain',
    params: [
      { key: 'items', label: 'Questions in the test', min: 5, max: 20, step: 1, default: 10, meaning: 'How many questions are in the test.', fromData: 'Count the question columns in your answers table.' },
      { key: 'people', label: 'People who take it', min: 50, max: 150, step: 10, default: 100, meaning: 'How many people take the test.', fromData: 'Count the rows in your answers table, one per person.' },
      { key: 'spread', label: 'How widely the question difficulties are spread', min: 0, max: 2, step: 0.25, default: 1, meaning: 'How widely the question difficulties are spread.', fromData: 'Compare the share answering right on your hardest and easiest question columns.' },
      { key: 'sharp', label: 'How differently the questions tell strong from weak (0 = all alike)', min: 0, max: 1, step: 0.1, default: 0.5, meaning: 'How well questions tell strong people from weak ones.', fromData: 'Compare how often top scorers and bottom scorers answer each question column right.' },
    ],
    labels: { gain: 'Extra ability match vs a plain right-answer count (points)', baseline: 'Plain right-answer count, match to true ability (%)', methodScore: 'IRT, match to true ability (%)' },
    // Illustrative: the plain count's match to true ability is exact. The IRT rescue weight is made up and grows with how different the questions are.
    compute: irtRun,
  },
};
export default detail;
