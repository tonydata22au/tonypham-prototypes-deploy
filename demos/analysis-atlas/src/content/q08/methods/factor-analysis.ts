import type { MethodDetail } from '../../types';
import { gainRules } from '../simDr';
import { faRun, noiseSlider, rowsSlider, tex } from '../simLat';

const detail: MethodDetail = {
  id: 'factor-analysis',
  analogy: 'Picture a school report card with eight subject marks. Pupils who do well in maths also tend to do well in physics and chemistry, and pupils who write well tend to read well. Factor analysis suggests that two hidden traits, a "number sense" and a "word sense", are pushing the eight marks up and down together. It estimates how strongly each hidden trait feeds each mark, and it sets aside the part of each mark that is just that subject\'s own luck.',
  formula: {
    latex: '\\sym{x}{x_j} = \\sum_{k=1}^{\\sym{K}{K}} \\sym{l}{\\lambda_{jk}}\\,\\sym{f}{f_k} + \\sym{e}{\\varepsilon_j}',
    symbols: {
      x: 'The answer to question j (a column of your table), after centring',
      K: 'How many hidden traits (factors) you ask for',
      l: 'The loading: how strongly hidden trait k feeds question j. Close to 1 or -1 means strongly, close to 0 means hardly',
      f: 'The score of hidden trait k for one person. You never see it: the method estimates it',
      e: 'What is left for question j after the traits: its own noise and its own quirks',
    },
    substituted: (o, p) => `${p.traits}\\text{ hidden traits}:\\ \\text{PCA finds them to } ${tex(o.values.baseline, 0)}\\%;\\ \\text{factor analysis to about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['Several numeric answers per person that you think share a few causes, such as survey ratings', 'Many more rows than columns: at least 5 to 10 people per question, and 100 or more in all', 'A guess for how many hidden traits there are'],
    steps: [
      'Check that the columns move together at all. If they hardly correlate, there is nothing to find.',
      'Choose how many factors to keep (a scree plot helps), run exploratory factor analysis and rotate the result (varimax or oblimin) so that each question loads on one trait.',
      'Read the loadings, name each trait from the questions that load on it, and drop questions that load on nothing.',
      'To test a trait plan you already have, run confirmatory factor analysis and check the fit.',
    ],
  },
  keyMetrics: [
    { name: 'Loading', range: '-1 to 1', meaning: 'How strongly a question reflects a hidden trait. Above about 0.4 is usually worth reading.' },
    { name: 'Communality', range: '0 to 1', meaning: 'The share of a question\'s variety that the traits explain. A low value means the question is mostly its own noise.' },
    { name: 'Fit of the plan (CFA)', range: 'RMSEA under 0.08, CFI above 0.90', meaning: 'Whether the traits you planned reproduce the table of correlations well enough.' },
  ],
  benefits: [
    'Turns many overlapping questions into a few named traits you can score and track.',
    'Separates each question\'s shared signal from its own noise, which plain PCA does not.',
    'Shows which questions measure nothing useful, so a survey can be shortened.',
  ],
  interpretingResults: {
    rules: gainRules(
      'recovers the hidden traits',
      'the noise differs a lot from question to question, so factor analysis finds the hidden traits clearly better than PCA',
      'the noise is similar in every question, so factor analysis and PCA give about the same traits'),
    answerTheQuestion: 'Yes, a few hidden traits can explain why the answers move together, when the loadings are clean: each question loads strongly on one trait and weakly on the rest.',
    nextAction: 'Name each trait from its questions, build a score per trait, and re-run the analysis on a second group of people to check that the same traits appear.',
  },
  fitsWhen: [
    'Several questions seem to measure the same few things.',
    'You want one score per trait that you can track.',
    'You want to shorten a survey by dropping questions that measure nothing useful.',
  ],
  assumptions: [
    { text: 'Answers behave like numbers. With few answer levels, use correlations made for ordered answers.', check: 'interval-scale' },
    { text: 'No blank cells: fill or drop rows with missing values first.', check: 'few-missing' },
    { text: 'You choose the number of traits, and different choices tell different stories. Try several.' },
    { text: 'You have at least 100 people, and 5 to 10 people for every question.' },
  ],
  alternatives: [
    { id: 'pca', pickWhen: 'When you only need to shrink columns, not name hidden traits.' },
    { id: 'latent-class-analysis', pickWhen: 'When your answers are categories and you suspect hidden types, not traits.' },
    { id: 'irt', pickWhen: 'When your answers are right or wrong and you want to rate questions as well as people.' },
  ],
  watchOutFor: [
    'You must choose the number of traits, and different choices tell different stories. Try several.',
    'The traits are a model, not a fact. Naming them is a judgement, so two analysts may name them differently.',
    'Rating scales (1 to 5) are not exact numbers: with few answer levels, use correlations made for ordered answers (polychoric).',
    'Small groups give unstable loadings. Do not trust a result from fewer than about 100 people.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.decomposition import FactorAnalysis

rng = np.random.default_rng(42)
n = 500
traits = rng.normal(size=(n, 2))                       # two hidden traits
loads = np.array([[.9, 0], [.8, 0], [.7, 0], [0, .9], [0, .8], [0, .7]])
noise_sd = np.array([.4, .5, .6, .4, .5, .6])          # each question has its own noise
X = traits @ loads.T + rng.normal(size=(n, 6)) * noise_sd

fa = FactorAnalysis(n_components=2, rotation="varimax", random_state=42).fit(X)
print("loadings (rows = questions):")
print(np.round(fa.components_.T, 2))
print("noise variance per question:", np.round(fa.noise_variance_, 2))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Sarawak General Hospital Clinical Research Centre, Malaysia', year: 2020,
      question: 'Which underlying themes make up hospital staff job satisfaction?',
      whatTheyDid: 'Researchers built a job satisfaction questionnaire for health workers at three government hospitals in Kuching and ran exploratory and confirmatory factor analysis to choose the final set of constructs.',
      sourceTitle: 'The Development and Validation of Job Satisfaction Questionnaire for Health Workforce (PMC)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7785270/',
    },
    {
      kind: 'typical',
      question: 'Which hidden factors lie behind the commercial success of a company?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.decomposition.FactorAnalysis' },
    { fullName: 'EducationalTestingService/factor_analyzer', role: 'implements', module: 'factor_analyzer.FactorAnalyzer', note: 'Exploratory and confirmatory factor analysis with rotations' },
  ],
  sandbox: {
    prep: ['Fill or drop blank cells.', 'Remove questions that nearly everyone answers the same way.', 'Check that every question uses the same scale direction.'],
    kind: 'factor-analysis', mode: 'illustrative', headline: 'gain',
    params: [
      { key: 'traits', label: 'Hidden traits behind the columns', min: 1, max: 3, step: 1, default: 2, meaning: 'How many hidden traits drive the answers.', fromData: 'Count the distinct themes your questions cover, such as price, service and speed.' },
      { key: 'cols', label: 'Columns (questions)', min: 4, max: 12, step: 1, default: 8, meaning: 'How many questions you analyse.', fromData: 'Count the question columns in your survey file, leaving out ID and date.' },
      noiseSlider(),
      { key: 'uneven', label: 'How unevenly the noise is spread across columns', min: 0, max: 1, step: 0.1, default: 0.5, meaning: 'How much the leftover randomness differs between questions.', fromData: 'Compare how widely answers vary on each question column once the shared pattern is removed.' },
      rowsSlider(),
    ],
    labels: { gain: 'Extra hidden-trait match vs plain PCA (points)', baseline: 'Plain PCA, best match to each hidden trait (%)', methodScore: 'Factor analysis, best match to each hidden trait (%)' },
    // Illustrative: PCA's best match to each hidden trait is exact. The factor-analysis rescue weight is made up and grows with how uneven the noise is.
    compute: faRun,
  },
};
export default detail;
