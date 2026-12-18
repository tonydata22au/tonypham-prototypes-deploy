import type { MethodDetail } from '../../types';
import { gainVs, lcaRun, tex } from '../simLat';

const detail: MethodDetail = {
  id: 'latent-class-analysis',
  analogy: 'Picture a shop that cannot see who its customers are, only what they put in the basket. Some baskets are full of baby food and nappies, some of wine and cheese, some of both. LCA assumes a small number of hidden types of shopper, each with its own habits. It works out how many types there are, what each one tends to buy and what share of shoppers each type makes up. Each person is then given a chance of belonging to each type.',
  formula: {
    latex: 'P(\\sym{y}{y}) = \\sum_{c=1}^{\\sym{C}{C}} \\sym{pi}{\\pi_c} \\prod_{j} \\sym{rho}{\\rho_{cj}}^{\\,y_j}\\,(1-\\sym{rho}{\\rho_{cj}})^{1-y_j}',
    symbols: {
      y: 'One person\'s yes/no answers to all the questions',
      C: 'The number of hidden types (classes). You choose it',
      pi: 'The share of people in type c',
      rho: 'The chance that a person in type c answers yes to question j',
    },
    substituted: (o, p) => `${p.classes}\\text{ hidden types}:\\ \\text{a plain count of yes answers puts } ${tex(o.values.baseline, 0)}\\%\\text{ in the right type; LCA about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['Several categorical columns per person, such as yes/no or multiple-choice answers', 'A few hundred rows or more, and at least 4 to 5 questions', 'A range of class counts to try, such as 2 to 6'],
    steps: [
      'Fit models with 1, 2, 3, 4 and more classes, each from several random starts.',
      'Compare them with a fit score that penalises complexity, such as BIC, and with how cleanly people fall into one class.',
      'Pick the number of classes that fit well and that you can describe in plain words.',
      'Read each class from its answer pattern, give it a name and note its share of the people.',
    ],
  },
  keyMetrics: [
    { name: 'BIC (lower is better)', range: 'any number', meaning: 'A fit score that charges for each extra class. The lowest BIC is a good guide to how many classes to keep.' },
    { name: 'Class share', range: '0 to 100%', meaning: 'The share of people in each hidden type. A class with under about 5% is fragile.' },
    { name: 'Entropy (how cleanly people fall into one class)', range: '0 to 1', meaning: 'Close to 1 means each person clearly belongs to one class. Under about 0.6 means the classes overlap a lot.' },
  ],
  benefits: [
    'Finds hidden types in categorical answers, which k-means cannot do well.',
    'Gives a share per type and a chance of membership per person, not a hard label only.',
    'Uses a proper model, so the number of types can be tested rather than guessed.',
  ],
  interpretingResults: {
    rules: gainVs(
      'a plain split on the yes-count',
      'puts people in their hidden type',
      'the hidden types answer very differently, so LCA puts people in the right type clearly more often than a simple split on the count of yes answers',
      'the hidden types answer too alike, so LCA does little better than a simple split',
      5),
    answerTheQuestion: 'Yes, there are hidden types when a model with a few classes fits clearly better than one with fewer, each class has a sensible share, and people fall cleanly into one of them.',
    nextAction: 'Name the classes from their answer patterns, then check that the same classes appear in a second group of people before building a plan on them.',
  },
  fitsWhen: [
    'Your answers are categories, such as yes or no, where K-means fits badly.',
    'You want a share per type and a chance of membership per person.',
    'You want to test the number of types, not guess it.',
  ],
  assumptions: [
    { text: 'You have a few hundred rows (300 or more) and at least 4 to 5 questions.' },
    { text: 'You choose the number of classes, and fit scores can disagree.' },
    { text: 'You run it from many random starts, because a bad start gives a poor answer.' },
    { text: 'Very small classes and answers few people give make the model unstable. A class is a model, not a proven kind of person.' },
  ],
  alternatives: [
    { id: 'k-prototypes', pickWhen: 'When you want a quick, hard segmentation of mixed columns.' },
    { id: 'factor-analysis', pickWhen: 'When your answers are ratings that reflect hidden traits, not types.' },
  ],
  watchOutFor: [
    'You must choose the number of classes, and the answer is a judgement. Fit scores can disagree.',
    'The fit can land on a poor answer from a bad start. Run it from many random starts.',
    'The classes are a model of the data, not proven groups. Do not treat a class as a real kind of person without other evidence.',
    'Very small classes and answers that few people give make the model unstable.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n, q, k = 600, 8, 3
true_class = rng.integers(0, k, n)
yes_chance = rng.choice([0.15, 0.85], size=(k, q))              # each hidden type has its own yes-chance per question
Y = (rng.random((n, q)) < yes_chance[true_class]).astype(float)

pi = np.full(k, 1 / k)                                         # EM for a mixture of independent yes/no answers
rho = rng.uniform(0.3, 0.7, (k, q))
for _ in range(200):
    log_p = np.log(pi) + Y @ np.log(rho).T + (1 - Y) @ np.log(1 - rho).T
    resp = np.exp(log_p - log_p.max(1, keepdims=True))
    resp /= resp.sum(1, keepdims=True)                        # each person's chance of being in each class
    pi = resp.mean(0)
    rho = np.clip((resp.T @ Y) / resp.sum(0)[:, None], 1e-3, 1 - 1e-3)

print("class shares:", np.round(np.sort(pi)[::-1], 2))
print("hard labels per class:", np.bincount(resp.argmax(1), minlength=k))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Southern Denmark', year: 2017,
      question: 'Can patients with low back pain be sorted into distinct subgroups?',
      whatTheyDid: 'Researchers applied latent class analysis to a cohort of patients seeing chiropractors, comparing a single-stage model across all variables with a two-stage model that first classified each of six health domains.',
      sourceTitle: 'Identifying subgroups of patients using latent class analysis (PMC)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5286735/',
    },
    {
      kind: 'typical',
      question: 'Which kinds of web shoppers exist, judged by what they buy online, and what do they want from online stores?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'Labo-Lacourse/stepmix', role: 'implements', module: 'stepmix.stepmix.StepMix', note: 'measurement="categorical" fits latent class analysis' },
  ],
  sandbox: {
    prep: ['Recode each answer as a category.', 'Merge answers that few people give.', 'Remove people with most answers blank.'],
    kind: 'latent-class-analysis', mode: 'illustrative', headline: 'gain',
    params: [
      { key: 'classes', label: 'Hidden types in the data', min: 2, max: 4, step: 1, default: 3, meaning: 'How many hidden types of people exist.', fromData: 'Count the customer or user types your team already names.' },
      { key: 'questions', label: 'Yes/no questions asked', min: 4, max: 12, step: 1, default: 8, meaning: 'How many yes/no questions each person answers.', fromData: 'Count the yes or no answer columns in your survey file.' },
      { key: 'sep', label: 'How differently the types answer (0 = all alike)', min: 0, max: 1, step: 0.1, default: 0.6, meaning: 'How differently the hidden types answer the questions.', fromData: 'Compare the share answering yes on each question column between the groups you suspect.' },
      { key: 'rows', label: 'People', min: 60, max: 150, step: 10, default: 100, meaning: 'How many people are in the table.', fromData: 'Count the rows in your file after removing duplicate respondents.' },
    ],
    labels: { gain: 'Extra people placed in the right type vs a split on the yes-count (points)', baseline: 'Split on the plain count of yes answers: placed right (%)', methodScore: 'Latent class analysis: placed right (%)' },
    // Illustrative: the share placed right by a split on the yes-count is exact. The LCA rescue weight is made up and grows with how different the types are.
    compute: lcaRun,
  },
};
export default detail;
