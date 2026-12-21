import type { MethodDetail } from '../../types';
import { followSlider, nSlider, rateSlider, tex, tvCoxRun, zRules } from '../sim';

const detail: MethodDetail = {
  id: 'time-varying-cox',
  analogy: 'Imagine a customer is "on the free plan" for three months, then upgrades. A plain model has to label that person once, as either "free" or "paid". A label chosen after the fact makes paid customers look like heroes: they had to stick around long enough to upgrade. The time-varying model keeps a diary instead. For months 1 to 3 the person counts as free, from month 4 as paid.',
  formula: {
    latex: 'h(t \\mid x(t)) = \\sym{h0}{h_0(t)}\\, e^{\\sym{b}{\\beta}\\, \\sym{x}{x(t)}}',
    symbols: {
      h0: 'The baseline chance of leaving at time t, with no assumed shape',
      b: 'How much the log of the chance moves when the factor switches on',
      x: 'The value of the factor at time t. It can switch from 0 to 1 when someone upgrades',
    },
    substituted: (o) => `e^{\\beta} = ${tex(o.values.hr)}`,
  },
  howToUse: {
    inputs: ['One row per person per stretch of time during which the factor stays the same', 'Start and stop times for each stretch', 'The value of the factor in that stretch, and a 1/0 flag for whether the person left at the end of it'],
    steps: [
      'Split each person\'s history at every moment a factor changes (for example, the day they upgrade).',
      'Give each stretch its own start time, stop time and factor value, with the leaving flag only on the last stretch.',
      'Fit the Cox model on these rows, so each person is compared with others who were at risk at the same moment.',
      'Read the hazard ratio of the factor the same way as for a plain Cox model.',
    ],
  },
  keyMetrics: [
    { name: 'Hazard ratio of the changing factor', range: 'above 0; 1 = no effect', meaning: 'How the chance of leaving changes right after the factor switches on. 0.5 means it halves.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How surprising the ratio would be if the factor did nothing.' },
    { name: 'Rows per person', range: '1 or more', meaning: 'More stretches mean finer detail but a bigger table. Only split where something changes.' },
  ],
  benefits: [
    'Removes the "survivor looks lucky" bias that appears when you label people by something they did later.',
    'Uses a factor\'s true timing, such as a plan change or a campaign start.',
    'Keeps the readable hazard ratio of the Cox model.',
    'Works for events that happen in sequence, like the first purchase, then a coupon, then churn.',
  ],
  interpretingResults: {
    rules: zRules('z', 'switching the factor on makes leaving more likely, by more than chance', 'switching the factor on makes leaving less likely, by more than chance', 'no clear effect of switching the factor on at this sample size'),
    answerTheQuestion: 'Yes, you can say what happens to the chance of leaving once a factor switches on, without the false boost that labelling people afterwards gives.',
    nextAction: 'Compare it with a plain Cox model to see how big the bias would have been. Check that the factor really caused the change in behaviour, since people often upgrade because they were already happy.',
  },
  watchOutFor: [
    'The data layout is the hard part. Each person needs one row per stretch, with no gaps or overlaps.',
    'The factor must be known only from the past. Using a value that is filled in later leaks the answer.',
    'It still assumes the effect of the factor is the same at all times after it switches on.',
    'People who upgrade may differ from those who do not (they were happier). The model cannot fix that without more care.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from lifelines import CoxTimeVaryingFitter

rng = np.random.default_rng(42)
rows = []
for i in range(300):
    switch = rng.exponential(20) if rng.random() < 0.5 else np.inf   # month of the upgrade, if any
    t = rng.exponential(1 / 0.05)
    if t > switch:                                                   # after the upgrade the chance falls to e^-0.7 of before
        t = switch + rng.exponential(1 / (0.05 * np.exp(-0.7)))
    left, end = int(t <= 24), min(t, 24)
    if switch < end:
        rows += [(i, 0, switch, 0, 0), (i, switch, end, 1, left)]
    else:
        rows.append((i, 0, end, 0, left))
df = pd.DataFrame(rows, columns=["id", "start", "stop", "upgraded", "left"])

ctv = CoxTimeVaryingFitter().fit(df, id_col="id", event_col="left", start_col="start", stop_col="stop")
print(f"hazard ratio of upgrading = {np.exp(ctv.params_['upgraded']):.2f} (true value {np.exp(-0.7):.2f})")
print(f"p-value = {ctv.summary.loc['upgraded', 'p']:.4f}")
`,
    packages: ['numpy', 'pandas', 'lifelines'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do customers who upgrade their plan stay longer, or did the loyal ones just upgrade?',
      whatTheyDid: 'A software company records the date each customer upgrades. It splits every customer\'s history at that date and fits a time-varying Cox model. Labelling customers "upgraded" from day one made upgrades look more protective than they really were, because only people who stayed long enough could upgrade.',
    },
  ],
  repos: [
    { fullName: 'CamDavidsonPilon/lifelines', role: 'implements', module: 'lifelines.CoxTimeVaryingFitter' },
  ],
  fitsWhen: [
    'A factor switches on or off during the wait, such as an upgrade or a campaign.',
    'You want a how-much figure that avoids the survivor-looks-lucky bias.',
    'You want to keep the readable ratio of the Cox model.',
  ],
  assumptions: [
      { text: 'A factor is known only from the past, never filled in later.' },
      { text: 'Each person has one row per stretch, with no gaps or overlaps.' },
      { text: 'The effect of the factor is the same at all times after it switches on.' },
  ],
  alternatives: [
      { id: 'cox-ph', pickWhen: 'When every factor is fixed at the start and nothing changes during the wait.' },
      { id: 'fine-gray', pickWhen: 'When the wait can end in more than one way and one ending blocks the others.' },
      { id: 'log-rank-test', pickWhen: 'When you only need to know whether two fixed groups differ.' },
  ],
  sandbox: {
    kind: 'time-varying-cox', mode: 'real', headline: 'hr',
    prep: [
      'Split each person into stretches that each have one value of the factor.',
      'Give each stretch a start time, a stop time and an end flag set only on the last stretch.',
      'Remove overlaps, gaps and any factor value that was filled in later.',
    ],
    sliderHelp: {
      upShare: { meaning: 'The share of people who switch the factor on during the wait.', fromData: 'Count people with an upgrade date divided by everyone in the file.' },
      effect: { meaning: 'How much the switch changes the chance of leaving. Negative means they stay longer.', fromData: 'Compare leaving rates before and after the switch. The log of that ratio is this value.' },
    },
    params: [nSlider(20, 300, 200), { key: 'effect', label: 'How much the upgrade changes the chance of leaving (log scale)', min: -1.5, max: 0.5, step: 0.1, default: -0.7 }, { key: 'upShare', label: 'Share who upgrade along the way', min: 0.1, max: 0.9, step: 0.1, default: 0.5 }, rateSlider(), followSlider(24)],
    labels: { hr: 'Hazard ratio of upgrading (time-varying)', z: 'Weight ÷ error', p: 'p-value', plainHr: 'Plain Cox, fixed from day one', trueHr: 'True hazard ratio' },
    compute: (p, rng) => tvCoxRun(p, rng),
  },
};
export default detail;
