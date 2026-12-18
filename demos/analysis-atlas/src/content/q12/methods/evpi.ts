import type { MethodDetail } from '../../types';
import { evpiRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'evpi',
  analogy: 'Before a big bet you could hire a fortune teller who is always right. Your top fee is what the bet gains from knowing: the winnings if you chose with full knowledge, minus what you expect to win choosing without it. No real study can be worth more than that, so it caps what you should pay for more information.',
  formula: {
    latex: '\\sym{V}{\\text{EVPI}} = \\mathbb{E}\\bigl[\\max_{a}\\ \\sym{u}{u(a, \\theta)}\\bigr] - \\max_{a}\\ \\mathbb{E}\\bigl[u(a, \\theta)\\bigr]',
    symbols: {
      V: 'The value of knowing the uncertain thing for sure before you decide',
      u: 'The payoff of choosing option a when the true state is theta',
    },
    substituted: (o) => `\\text{EVPI} = ${tex(o.values.evpi, 1)},\\ \\text{study cost} = ${tex(o.values.cost, 1)},\\ \\text{net} = ${tex(o.values.net, 1)}`,
  },
  howToUse: {
    inputs: ['The options you are choosing between', 'What each option is worth for each way the uncertain thing could turn out, with a probability for each', 'The cost of the study or test you are thinking of'],
    steps: [
      'Work out the expected payoff of each option today, with the uncertainty as it stands, and note the best one.',
      'For each way the world could turn out, note the payoff of the best option in that case. Average those, weighted by their probabilities.',
      'Subtract the first number from the second. That is EVPI, the most any information could be worth.',
      'Compare EVPI with what the study would cost. If EVPI is lower than the cost, skip the study.',
    ],
  },
  keyMetrics: [
    { name: 'EVPI', range: '0 or more, in money', meaning: 'The most you should pay for perfect information. It is zero when one option is best in every case.' },
    { name: 'Study cost', range: '0 or more', meaning: 'What the study or test would cost. It is compared with EVPI.' },
    { name: 'Net value', range: 'any number', meaning: 'EVPI minus study cost. Below zero means no study can pay for itself.' },
  ],
  benefits: [
    'It stops spending on research that cannot pay back, because EVPI is a hard ceiling.',
    'It ranks uncertainties by how much they matter to the decision, not by how large they feel.',
    'It needs only the numbers you already used to make the decision.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the value of knowing is at least the cost of the study', metric: 'net', op: 'gte', value: 0, means: 'a study could be worth paying for, if it removes most of the uncertainty' },
      { when: 'the value of knowing is below the cost of the study', metric: 'net', op: 'lt', value: 0, means: 'even a perfect study would not pay for itself, so decide now' },
    ],
    answerTheQuestion: 'If EVPI is smaller than the price of the study, more information is not worth buying. If it is larger, the study might be, but a real study is never perfect, so it must remove a good part of the doubt.',
    nextAction: 'If EVPI is high, work out which uncertain input drives it, then price a study aimed at that one input.',
  },
  fitsWhen: [
    'You want to stop spending on research that cannot pay back.',
    'You need to rank uncertainties by how much they matter to the decision.',
    'You only have the numbers you already used to make the decision.',
  ],
  assumptions: [
    { text: 'Payoffs are in money or another number where a gap means the same everywhere, so averaging makes sense.', check: 'interval-scale' },
    { text: 'Your chances for each way it could turn out are sound. If they are off, so is the EVPI.' },
    { text: 'Every option you might choose is in the list. EVPI says nothing about options you left out.' },
    { text: 'Only the money in your model counts. Delay, goodwill and learning for later decisions are not in it.' },
  ],
  alternatives: [
    { id: 'monte-carlo-simulation', pickWhen: 'When you want the full range of outcomes, not only the value of knowing.' },
    { id: 'multi-armed-bandits', pickWhen: 'When you can learn by trying options live instead of paying for a study.' },
  ],
  cues: { tool: 'List payoffs by option and scenario in a sheet. EVPI is the chance-weighted best payoff per scenario, minus the best average payoff.' },
  watchOutFor: [
    'It is a ceiling, not a price. Real studies are imperfect and are worth less than EVPI.',
    'It depends on your probabilities. If they are off, so is EVPI.',
    'It tells you nothing about options you left out of the list.',
    'It counts only the money in your model. Delay, goodwill and learning for later decisions are not in it.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

mu, sd = 2.0, 10.0           # A minus B: A looks better by 2, but the gap is uncertain (spread 10)
size = 5.0                   # how many units the decision applies to

# Without knowing: choose A if the expected gap is positive.
now = max(mu, 0) * size
# With perfect knowledge: choose A only in the cases where it is better.
rng = np.random.default_rng(42)
gap = rng.normal(mu, sd, 200_000)
knowing = np.maximum(gap, 0).mean() * size

print("expected value choosing now:", round(now, 2))
print("expected value if you knew:", round(float(knowing), 2))
print("EVPI (simulated):", round(float(knowing - now), 2))
print("EVPI (exact):", round(float((mu * stats.norm.cdf(mu / sd) + sd * stats.norm.pdf(mu / sd) - max(mu, 0)) * size), 2))
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Centre for Health Economics (University of York) and ScHARR (University of Sheffield), for NICE',
      question: 'Which research is worth recommending to the NHS, given that the evidence behind a new treatment decision is uncertain?',
      whatTheyDid: 'The two university research teams ran a pilot study that applied decision analysis and value of information analysis to inform the research recommendations NICE makes in its guidance to the NHS. The study asked how likely a wrong decision was and how far further research would reduce that risk, so research could be ranked by value against its cost.',
      sourceTitle: 'A pilot study of value of information analysis to support research recommendations for NICE',
      sourceUrl: 'http://eprints.whiterose.ac.uk/1177',
      year: 2005,
    },
  ],
  repos: [
    { fullName: 'edithatogo/voiage', role: 'implements', module: 'voiage analysis.evpi()' },
  ],
  sandbox: {
    prep: ['List each option and each way it could turn out in one table.', 'Put the payoff for every pairing in the same money units.', 'Check that the chances for the outcomes add up to 100%.'],
    kind: 'evpi', mode: 'real', headline: 'net',
    params: [
      slider('gap', 'How much better option A looks than B (expected, per unit)', -20, 20, 2, 2, 'How much better option A is expected to be than B, per unit.', 'Average the payoff column of option A minus option B across the scenario rows in your sheet.'),
      slider('spread', 'How uncertain that gap is (spread)', 1, 30, 1, 10, 'How widely that difference could swing, up or down.', 'Take the typical gap from the average of the A-minus-B payoff column across your scenario rows.'),
      slider('size', 'Units the decision applies to', 1, 20, 1, 5, 'How many units the decision applies to.', 'Count the stores, customers or orders that the choice would cover.'),
      slider('cost', 'Cost of the study', 0, 100, 5, 20, 'What the study would cost to run.', 'Use the study cost column in your budget sheet, in the same money units as the payoff column.'),
    ],
    labels: { net: 'Value of knowing minus study cost', evpi: 'Value of knowing for sure (EVPI)', cost: 'Study cost', now: 'Expected value of choosing now' },
    compute: evpiRun,
  },
};
export default detail;
