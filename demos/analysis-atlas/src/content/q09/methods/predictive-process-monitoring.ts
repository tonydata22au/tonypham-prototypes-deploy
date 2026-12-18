import type { MethodDetail } from '../../types';
import { gainRules, monitorRun, noiseSlider, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'predictive-process-monitoring',
  analogy: 'A parcel tracker shows the scans so far: packed, left depot, arrived at hub. An experienced courier can read those scans and say "this one will be late". Predictive process monitoring teaches a model to read the steps a case has taken so far and to say what comes next and how it ends, while there is still time to step in.',
  formula: {
    latex: '\\hat{\\sym{a}{a_{t+1}}} = \\arg\\max_{a}\\ P\\bigl(a \\mid \\sym{h}{h_t}\\bigr), \\qquad \\sym{h}{h_t} = \\mathrm{LSTM}\\bigl(a_1, a_2, \\dots, a_t\\bigr)',
    symbols: {
      a: 'The next activity of the case, such as "ship order"',
      h: 'The model\'s memory of the case so far: a summary of every step taken up to time t',
    },
    substituted: (o) => `\\text{most common step scores } ${tex(o.values.baseline, 0)}\\%\\text{; the next-step model about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['An event log with a case id, an activity and a time stamp, for finished cases', 'A clear target: the next activity, the outcome, or the time left', 'Enough finished cases, usually thousands, and a split by time into training and test'],
    steps: [
      'Turn each finished case into prefixes: the first step, the first two steps, and so on, each labelled with what happened next.',
      'Split by time: train on older cases and test on newer ones, so that you test the way you will use it.',
      'Train a model (an LSTM, or a simpler model as a baseline) and compare it with the rule "always predict the most common next step".',
      'Run it on open cases, and raise an alert when the predicted risk or delay is above a limit that your team can act on.',
    ],
  },
  keyMetrics: [
    { name: 'Next-step accuracy', range: '0 to 100%', meaning: 'How often the model names the correct next activity. Compare it with always guessing the most common one.' },
    { name: 'Error in remaining time', range: 'days or hours', meaning: 'The average gap between the predicted and the real time left. It should fall as a case progresses.' },
    { name: 'Alert precision', range: '0 to 100%', meaning: 'Of the cases flagged as at risk, how many really went wrong. Low precision means people stop reading the alerts.' },
  ],
  benefits: [
    'It warns about late or failing cases while there is time to act, not after the fact.',
    'It learns from the process\'s own history, with no hand-written rules.',
    'A simple baseline gives you a fair check on whether the deep model is worth it.',
  ],
  interpretingResults: {
    rules: gainRules('the next-step model beats the "most common step" guess by a wide margin', 'the process is so regular that the most common step is nearly as good, so use a simple rule'),
    answerTheQuestion: 'If the model beats the simple guess by a clear margin, the order of steps carries a real signal, and it can warn you early about cases that are likely to go wrong.',
    nextAction: 'Pilot it on one process with a clear action, such as a call to the customer for orders at risk, and measure whether late cases fall.',
  },
  fitsWhen: [
    'You need warnings while cases are still open and there is time to act.',
    'You want a simple baseline to test whether a deep model pays off.',
  ],
  assumptions: [
    { text: 'Use at least about 1,000 finished cases, split by time into training and test.' },
    { text: 'Test on newer cases than you trained on, or results look better than they are.' },
    { text: 'The process stays much the same: a model trained on yesterday\'s process fails when it changes.' },
  ],
  alternatives: [
    { id: 'process-mining', pickWhen: 'When you want a map of how finished cases flowed, not predictions for open ones.' },
    { id: 'markov-chain', pickWhen: 'When you want simple step-to-step chances without a neural network.' },
  ],
  watchOutFor: [
    'Test on newer cases than you trained on. Random splits leak the future and make results look better than they are.',
    'Rare paths are hard to predict, and they are often the ones that matter.',
    'A model trained on yesterday\'s process fails when the process changes. Monitor its accuracy over time.',
    'Alerts that no one can act on are noise. Decide who does what before you switch it on.',
  ],
  python: {
    snippet: `import numpy as np
import torch
from torch import nn

rng = np.random.default_rng(42)
torch.manual_seed(42)

# 400 cases of 6 steps over 4 activities: the next activity usually follows the one before
cases = np.zeros((400, 6), dtype=int)
for c in range(400):
    for t in range(1, 6):
        cases[c, t] = (cases[c, t - 1] + 1) % 4 if rng.random() < 0.8 else rng.integers(0, 4)

x = torch.tensor(cases[:, :-1])
y = torch.tensor(cases[:, 1:])
train, test = slice(0, 300), slice(300, 400)

class NextStep(nn.Module):
    def __init__(self):
        super().__init__()
        self.embed = nn.Embedding(4, 8)
        self.lstm = nn.LSTM(8, 16, batch_first=True)
        self.out = nn.Linear(16, 4)

    def forward(self, steps):
        hidden, _ = self.lstm(self.embed(steps))
        return self.out(hidden)

model = NextStep()
opt = torch.optim.Adam(model.parameters(), lr=0.02)
for _ in range(60):
    opt.zero_grad()
    loss = nn.functional.cross_entropy(model(x[train]).reshape(-1, 4), y[train].reshape(-1))
    loss.backward()
    opt.step()

pred = model(x[test]).argmax(dim=-1)
most_common = np.bincount(cases[:300, 1:].ravel()).argmax()
print("next-step accuracy:", round(float((pred == y[test]).float().mean()), 3))
print("always guess the most common step:", round(float((y[test] == int(most_common)).float().mean()), 3))
`,
    packages: ['numpy', 'torch'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Mannheim with an aviation logistics company', year: 2025,
      question: 'How long until an order in an outbound warehouse process is finished?',
      whatTheyDid: 'Researchers compared four remaining-time prediction approaches on a real event log of 169,523 traces supplied by a logistics company in the aviation business.',
      sourceTitle: 'Remaining Time Prediction in Outbound Warehouse Processes: A Case Study (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2509.18986',
    },
    {
      kind: 'typical',
      question: 'Which open orders will miss their delivery date, early enough for us to step in?',
      whatTheyDid: 'An operations analyst trains a next-step and remaining-time model on a year of finished orders, tested on the latest two months. Each morning it scores open orders and lists those predicted to be late. A planner calls the carrier for the ten riskiest ones.',
    },
  ],
  repos: [
    { fullName: 'verenich/ProcessSequencePrediction', role: 'implements', module: 'LSTM next-activity and remaining-time models (code folder)' },
  ],
  keyPaper: {
    title: 'Predictive Business Process Monitoring with LSTM Neural Networks',
    authors: 'Niek Tax et al.',
    year: 2016,
    url: 'https://arxiv.org/abs/1612.02130',
  },
  sandbox: {
    prep: ['Keep only finished cases for training.', 'Sort each case\'s events by time.', 'Split by time: older cases to train, newer to test.'],
    sliderHelp: {
      cases: { meaning: 'How many finished cases the model learns from.', fromData: 'Count the distinct case ids that have reached their final step.' },
      memory: { meaning: 'How strongly the next step depends on the step just taken.', fromData: 'Count how often each activity is followed by the same next activity across cases.' },
      steps: { meaning: 'How many steps a case has before it finishes.', fromData: 'Count the events per case id and take the typical value.' },
    },
    kind: 'predictive-process-monitoring', mode: 'illustrative', headline: 'gain',
    params: [
      slider('cases', 'Finished cases to learn from', 50, 400, 50, 200),
      slider('memory', 'How much the next step depends on the last one', 0, 1, 0.1, 0.6),
      slider('steps', 'Steps per case', 3, 10, 1, 6),
      noiseSlider(0.5),
    ],
    labels: { gain: 'Next-step accuracy gain over the most common step (points)', baseline: 'Always guess the most common step (%)', methodScore: 'Next-step model (%)' },
    // Illustrative: the accuracy of always guessing the most common step is counted on the simulated cases. How accurate the LSTM gets is a made-up weight.
    compute: monitorRun,
  },
};
export default detail;
