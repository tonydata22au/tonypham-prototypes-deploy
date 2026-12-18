import type { MethodDetail } from '../../types';
import { closerSurvRules, lostSlider, nSlider, rankIllustrate } from '../sim';

const detail: MethodDetail = {
  id: 'deepsurv',
  analogy: 'Think of an experienced shift manager who has watched thousands of customers. Told a customer\'s many details, they sense who will leave first, even when no single detail explains it. DeepSurv is a neural network that learns that sense. It keeps the Cox idea (a risk score that ranks people), but lets the score bend and interact instead of adding up in a straight line.',
  formula: {
    latex: 'h(t \\mid x) = \\sym{h0}{h_0(t)}\\, e^{\\sym{g}{g_\\theta(x)}}',
    symbols: {
      h0: 'The baseline chance of leaving at time t, as in the Cox model',
      g: 'The risk score from a neural network with weights θ. Unlike the Cox model, it can curve and combine factors in ways you did not specify',
    },
  },
  howToUse: {
    inputs: ['A time for each person and a 1/0 flag for leaving (0 = still here or lost track of)', 'Many factor columns, with categories turned into numbers', 'Enough people: thousands is a safer start than hundreds'],
    steps: [
      'Scale the number columns and turn categories into numbers.',
      'Train a small network with the Cox loss, keeping some people back to check it on.',
      'Compare the held-back concordance with a plain Cox model. Keep the network only if it is clearly better.',
      'Explain the result with feature-importance tools, because the weights themselves tell you little.',
    ],
  },
  keyMetrics: [
    { name: 'Concordance on held-back people', range: '0.5 to 1', meaning: 'How well it puts people in order of who leaves first. Compare it with a plain Cox model, which sets the bar.' },
    { name: 'Calibration', range: 'predicted vs seen', meaning: 'Whether "30% leave by month 6" comes true about 30% of the time. Ranking well does not guarantee this.' },
    { name: 'Training stability', range: 'loss curve', meaning: 'If results swing between runs, the network is too big for the data.' },
  ],
  benefits: [
    'Learns curved effects and interactions without you listing them.',
    'Keeps the Cox set-up, so it handles people you lost track of.',
    'Scales to many columns, and to images or text with the right network.',
    'Often ranks risk better than a straight-line Cox model when effects are tangled.',
  ],
  interpretingResults: {
    rules: closerSurvRules(
      'the neural model orders people clearly better than a straight-line Cox model, because the true effects bend',
      'the straight-line Cox model orders people better, so the network is too big for this much data',
      'both order people about equally well, so the simpler Cox model is enough'),
    answerTheQuestion: 'Yes, use it to rank customers or machines by risk when effects interact and you have many rows. Do not expect it to beat a Cox model on a small, simple table.',
    nextAction: 'Run it next to a Cox model on the same held-back rows. If the gain is small, ship the Cox model. If it is large, check calibration and explain the drivers with feature-importance tools before acting.',
  },
  watchOutFor: [
    'It needs lots of rows. On a few hundred people it often does worse than a Cox model.',
    'It is a black box, so you cannot read off a hazard ratio for a factor.',
    'Good ranking does not mean well-calibrated chances. Check both.',
    'Results change with the random seed and the network size, so run it several times.',
  ],
  python: {
    snippet: `import numpy as np
import torch
from torch import nn
from torchsurv.loss.cox import neg_partial_log_likelihood
from torchsurv.metrics.cindex import ConcordanceIndex

rng = np.random.default_rng(42)
torch.manual_seed(42)
n = 600
X = rng.normal(size=(n, 5)).astype("float32")
risk = 1.2 * (X[:, 0] ** 2 - 1) + 0.5 * X[:, 1]                  # a bent effect a straight line misses
leave = rng.exponential(1 / (0.05 * np.exp(risk)))
watched = rng.uniform(5, 40, n)
time = torch.tensor(np.minimum(leave, watched), dtype=torch.float32)
event = torch.tensor(leave <= watched)
x = torch.tensor(X)

net = nn.Sequential(nn.Linear(5, 16), nn.ReLU(), nn.Linear(16, 1))
opt = torch.optim.Adam(net.parameters(), lr=0.01)
train, test = slice(0, 450), slice(450, n)
for _ in range(200):
    opt.zero_grad()
    loss = neg_partial_log_likelihood(net(x[train]), event[train], time[train])
    loss.backward()
    opt.step()

with torch.no_grad():
    c = ConcordanceIndex()(net(x[test]), event[test], time[test])
print(f"concordance on held-back people = {float(c):.2f}")
`,
    packages: ['numpy', 'torch', 'torchsurv'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Katzman et al. (DeepSurv study)', year: 2016,
      question: 'Can a neural network built on the Cox model predict patient risk better than a standard linear Cox model, and recommend treatments?',
      whatTheyDid: 'The authors replaced the linear risk term of the Cox model with a neural network. They compared it with the linear Cox model on three real studies (WHAS, SUPPORT, METABRIC) and used it to rank treatment options for breast cancer patients in the Rotterdam and GBSG data.',
      sourceTitle: 'DeepSurv: Personalized Treatment Recommender System Using A Cox Proportional Hazards Deep Neural Network (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1606.00931',
    },
    {
      kind: 'typical',
      question: 'Which customers should the retention team call first?',
      whatTheyDid: 'A telecom has dozens of usage columns that interact: a heavy user on a new plan behaves differently from a heavy user on an old one. It trains DeepSurv to score every customer\'s risk, compares the ranking with a Cox model on held-back customers, and calls the top 5% of the list first.',
    },
  ],
  repos: [
    { fullName: 'havakv/pycox', role: 'implements', module: 'pycox.models.CoxPH (the README names it "DeepSurv")' },
    { fullName: 'jaredleekatzman/DeepSurv', role: 'implements', module: 'deepsurv.deep_surv.DeepSurv' },
    { fullName: 'Novartis/torchsurv', role: 'implements', module: 'torchsurv.loss.cox.neg_partial_log_likelihood' },
  ],
  keyPaper: { title: 'DeepSurv: Personalized Treatment Recommender System Using A Cox Proportional Hazards Deep Neural Network', authors: 'Jared Katzman et al.', year: 2016, url: 'https://arxiv.org/abs/1606.00931' },
  fitsWhen: [
    'Effects are curved or interact and a straight-line model misses them.',
    'You have thousands of people and many columns.',
    'Some people have not left yet or dropped out of view.',
  ],
  assumptions: [
      { text: 'You have thousands of rows, not hundreds.' },
      { text: 'A good ranking is enough and you do not need a ratio for each factor.' },
      { text: 'You check that predicted chances are well calibrated, not only ranked well.' },
  ],
  alternatives: [
      { id: 'cox-ph', pickWhen: 'When you have only a few hundred people or need a readable ratio for each factor.' },
      { id: 'xgboost-aft', pickWhen: 'When you want a predicted wait in months and a tree model you can tune quickly.' },
      { id: 'conformal-survival', pickWhen: 'When you need a guaranteed range for each person on top of the ranking.' },
  ],
  sandbox: {
    kind: 'deepsurv', mode: 'illustrative', headline: 'closer',
    prep: [
      'Turn categories into numbers and scale number columns to a similar range.',
      'Hold back part of the people to check the model on rows it has not seen.',
      'Fill or remove gaps, then run it several times with different seeds.',
    ],
    sliderHelp: {
      bend: { meaning: 'How curved or interacting the effects are. 0 means a straight line is enough.', fromData: 'Plot leaving rate against a key factor. The more it bends, the higher this value.' },
      cols: { meaning: 'How many other columns the model gets.', fromData: 'Count the columns in your table that could plausibly affect leaving.' },
    },
    params: [nSlider(60, 300, 200), { key: 'bend', label: 'How tangled the effects are', min: 0, max: 3, step: 0.1, default: 1.5 }, lostSlider(0.2), { key: 'cols', label: 'Number of other columns', min: 1, max: 100, step: 1, default: 10 }],
    labels: { closer: 'Ranking gain over a straight-line Cox (points)', plain: 'Straight-line Cox ordering right (%)', method: 'DeepSurv ordering right (%)', best: 'Best possible ordering (%)' },
    // Illustrative: DeepSurv's ordering is a made-up blend toward the best possible, helped by more people and hurt by lost people and many columns. The straight-line Cox score and the best possible ordering are exact.
    compute: (p, rng) => rankIllustrate(p, rng, (q) => 0.95 * (1 - Math.exp(-q.n / 120)) * (1 - 0.4 * q.lost) * (1 - 0.3 * (q.cols / 100))),
  },
};
export default detail;
