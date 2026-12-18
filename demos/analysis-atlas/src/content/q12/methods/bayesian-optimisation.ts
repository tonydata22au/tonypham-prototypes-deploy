import type { MethodDetail } from '../../types';
import { boRun, gainLabels, gainRules, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'bayesian-optimisation',
  analogy: 'Hunting for the best spot to dig for water on a large farm, when each hole costs a day. You would not dig at random. After each hole you would update your sense of where water is likely, then dig where there is either a good chance of a big find or a large area you know little about. Bayesian optimisation does that for settings, prices or model recipes.',
  formula: {
    latex: '\\sym{x}{x_{t+1}} = \\arg\\max_{x}\\ \\sym{a}{\\text{EI}(x)},\\qquad \\text{EI}(x) = \\mathbb{E}\\bigl[\\max(\\sym{f}{f(x)} - \\sym{b}{f^{*}},\\ 0)\\bigr]',
    symbols: {
      x: 'The next setting to try',
      a: 'Expected improvement: how much better than the best result so far this setting is expected to be',
      f: 'The result you would get at setting x, which is unknown until you try it',
      b: 'The best result found so far',
    },
    substituted: (o) => `\\text{random tries} = ${tex(o.values.baseline, 0)}\\%\\ \\text{of the best possible}`,
  },
  howToUse: {
    inputs: ['The settings you can change, each with a sensible range', 'A way to measure the result of one setting, even if it is slow, costly or noisy', 'A budget for how many tries you can afford'],
    steps: [
      'Try a handful of settings first, spread across the ranges, and record each result.',
      'Fit a model that predicts the result and its uncertainty at any setting from the tries so far.',
      'Pick the next setting that balances a high predicted result against a high uncertainty, and try it.',
      'Add the result to the record and repeat until the budget is spent or results stop improving.',
    ],
  },
  keyMetrics: [
    { name: 'Best result so far', range: 'any number', meaning: 'The highest result found among all tries. Plot it against the number of tries to see progress.' },
    { name: 'Tries to reach a good result', range: '1 or more', meaning: 'How many tries it took to get near the best. This is where it saves effort over random search.' },
    { name: 'Predicted uncertainty', range: '0 or more', meaning: 'How unsure the model is at a setting. High-uncertainty areas are where it explores next.' },
  ],
  benefits: [
    'It finds good settings in far fewer tries than random or grid search.',
    'It copes with noisy results, such as an A/B test.',
    'It handles several settings at once, so it suits tuning a model or a process with many knobs.',
  ],
  interpretingResults: {
    rules: gainRules('Bayesian optimisation finds much better settings than random tries', 'random tries already land close to the best, so a smarter search adds little', 10),
    answerTheQuestion: 'If the best result flattens out over the last several tries and the model says little room is left, you are near a good setting.',
    nextAction: 'Run the best setting a few extra times, and in a real test if you can, since the best result found may include some luck.',
  },
  fitsWhen: [
    'Each try is slow or costly, so you can afford only a few.',
    'Your results are noisy, such as an A/B test.',
    'You tune several settings at once, such as the knobs of a model or process.',
  ],
  assumptions: [
    { text: 'Every try has a measured result, even if it is slow, costly or noisy. Failed measurements leave gaps.', check: 'few-missing' },
    { text: 'Similar settings give similar results. Sharp cliffs and switches break that.' },
    { text: 'You tune up to about 20 settings. With more, the model struggles and gains shrink.' },
  ],
  alternatives: [
    { id: 'multi-armed-bandits', pickWhen: 'When you pick among a few fixed options instead of tuning settings.' },
    { id: 'convex-optimisation', pickWhen: 'When the cost curve is known and smooth, so no trial runs are needed.' },
  ],
  watchOutFor: [
    'With many settings (more than about 20) the model struggles, and gains shrink.',
    'It assumes similar settings give similar results. Sharp cliffs and switches break that.',
    'With noisy results the "best" try may just be lucky. Repeat the winners.',
    'It is a way to tune settings, not to learn why they work.',
  ],
  python: {
    snippet: `import torch
from botorch.acquisition import ExpectedImprovement
from botorch.fit import fit_gpytorch_mll
from botorch.models import SingleTaskGP
from botorch.optim import optimize_acqf
from gpytorch.mlls import ExactMarginalLogLikelihood

torch.manual_seed(42)

def result(x):                                    # the slow, costly measurement (here a cheap stand-in)
    return -((x - 0.7) ** 2).sum(dim=-1, keepdim=True)

train_x = torch.rand(5, 2, dtype=torch.double)    # five first tries of two settings in [0, 1]
train_y = result(train_x)
bounds = torch.tensor([[0.0, 0.0], [1.0, 1.0]], dtype=torch.double)

for _ in range(10):
    model = SingleTaskGP(train_x, train_y)
    fit_gpytorch_mll(ExactMarginalLogLikelihood(model.likelihood, model))
    acq = ExpectedImprovement(model, best_f=train_y.max())
    new_x, _ = optimize_acqf(acq, bounds=bounds, q=1, num_restarts=5, raw_samples=64)
    train_x = torch.cat([train_x, new_x])
    train_y = torch.cat([train_y, result(new_x)])

best = train_y.argmax()
print("best setting:", train_x[best].tolist(), "result:", float(train_y[best]))
`,
    packages: ['torch', 'botorch', 'gpytorch'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Facebook',
      question: 'How can many internal settings of backend systems be tuned when each A/B test takes a week or more?',
      whatTheyDid: 'Facebook\'s engineers described using Bayesian optimisation to adaptively design rounds of A/B tests, each round based on the results of the earlier ones, for the many parameters of their backend and machine learning systems.',
      outcome: 'The post says that, compared with grid search or manual tuning, Bayesian optimisation allows more parameters to be tuned together with fewer experiments.',
      sourceTitle: 'Efficient tuning of online systems using Bayesian optimization',
      sourceUrl: 'https://engineering.fb.com/2018/09/17/ml-applications/bayesian-optimization-for-tuning-online-systems-with-a-b-tests/',
      year: 2018,
    },
  ],
  repos: [
    { fullName: 'meta-pytorch/botorch', role: 'implements', module: 'botorch.acquisition, botorch.models' },
    { fullName: 'facebook/Ax', role: 'implements', module: 'ax.api (adaptive experimentation, built on BoTorch)' },
    { fullName: 'bayesian-optimization/BayesianOptimization', role: 'implements', module: 'bayes_opt.BayesianOptimization' },
  ],
  keyPaper: { title: 'BoTorch: A Framework for Efficient Monte-Carlo Bayesian Optimization', authors: 'Maximilian Balandat et al.', year: 2019, url: 'https://arxiv.org/abs/1910.06403' },
  sandbox: {
    prep: ['List each try with its settings and measured result, one row per try.', 'Remove tries where the measurement failed.', 'Write the allowed range for each setting.'],
    kind: 'bayesian-optimisation', mode: 'illustrative', headline: 'gain',
    params: [
      slider('trials', 'Tries you can afford', 3, 30, 1, 12, 'How many tries you can afford to run.', 'Count the rows in your table of past tries, then add the tries you can still pay for.'),
      slider('dims', 'Settings to tune at once', 1, 6, 1, 2, 'How many settings you change at the same time.', 'Count the setting columns in your table of tries.'),
      slider('smooth', 'How smoothly results change between nearby settings', 0, 1, 0.25, 0.75, 'How alike results are for nearby settings; 1 means very alike.', 'Compare the result column for pairs of tries whose setting columns are nearly equal.'),
      slider('noise', 'How much results vary by chance', 0, 1, 0.25, 0.5, 'How much the result changes when you repeat the same settings.', 'Take the standard deviation of the result column across repeat tries of one setting.'),
    ],
    labels: gainLabels('Random tries', 'Bayesian optimisation'),
    // Illustrative: the random-search score is exact on the simulated tries; the Bayesian optimisation score is a made-up weight, not a fitted model.
    compute: boRun,
  },
};
export default detail;
