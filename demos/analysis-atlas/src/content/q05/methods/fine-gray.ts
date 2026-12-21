import type { MethodDetail } from '../../types';
import { closerSurvRules, competingIllustrate, followSlider, nSlider, rateSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'fine-gray',
  analogy: 'Picture a race with two finish lines, where reaching either one ends the race for everyone else. A loan can end by default or by early repayment. A customer can cancel or be upgraded to a plan that cannot cancel. If you ask "who will default?" and pretend the early repayers just wandered off, you will overestimate defaults, because those people can never default now. Fine-Gray keeps them in the count.',
  formula: {
    latex: '\\sym{F}{F_1(t \\mid x)} = 1 - \\exp\\!\\left(-\\int_0^t \\lambda_0^{\\text{sub}}(u)\\, e^{\\sym{b}{\\beta}\\, x}\\, du\\right)',
    symbols: {
      F: 'The chance that the event you care about has happened by time t, counting that the rival ending may have happened first',
      b: 'How much the log of the subdistribution hazard moves per unit of x. A positive value means more of this ending by time t',
    },
    substituted: (o, p) => `F_1(${p.at}) = ${tex(o.values.truth, 1)}\\%`,
  },
  howToUse: {
    inputs: ['A time for each person', 'An ending code: 0 = still here or lost track of, 1 = the event you care about, 2 = the rival event', 'Factors known at the start'],
    steps: [
      'Decide which ending you care about, and count every other ending as a rival.',
      'Draw the cumulative incidence curve first (the chance of the event over time, with rivals counted properly).',
      'Fit the Fine-Gray model to see how each factor changes the chance of your event by a given time.',
      'Also fit a model for the rival event, so you know whether a factor changes the chance of the event, the rival, or both.',
    ],
  },
  keyMetrics: [
    { name: 'Cumulative incidence', range: '0% to 100%', meaning: 'The chance of the event by time t, accounting for rivals. It is never as high as one minus the Kaplan-Meier curve.' },
    { name: 'Subdistribution hazard ratio', range: 'above 0; 1 = no effect', meaning: 'How a factor moves the chance of the event by a given time. 2 means the cumulative chance goes up faster.' },
    { name: 'Rival-event share', range: '0% to 100%', meaning: 'How many people end through the rival event. If it is tiny, a plain Kaplan-Meier curve is nearly right.' },
  ],
  benefits: [
    'Gives a true chance of the event by a given time, which a plain survival curve cannot do when rivals exist.',
    'Directly answers "what share will default / cancel by month 12?" with a number that adds up.',
    'Shows which factors push people toward the event and which toward the rival.',
    'Keeps the familiar hazard-ratio layout of Cox models.',
  ],
  interpretingResults: {
    rules: closerSurvRules(
      'the plain one-minus-Kaplan-Meier curve overstates the chance of the event, and Fine-Gray brings it back close to the truth',
      'the plain curve lands closer, so the rival ending changes little',
      'both land about equally close, since the rival ending is rare'),
    answerTheQuestion: 'Yes, you can state the chance that the event happens by a given month while allowing for the rival ending. Use the cumulative incidence curve, not one minus Kaplan-Meier.',
    nextAction: 'Plan with the cumulative incidence. If you want to know why a factor matters, also fit a cause-specific Cox model for each ending and compare it with the Fine-Gray result.',
  },
  watchOutFor: [
    'A subdistribution hazard ratio is about the cumulative chance, not the risk per month. Do not read it as "twice as fast to the event" in a causal sense.',
    'A factor can raise the rival event and so look like it lowers your event, without any direct effect on it.',
    'Python has little support for Fine-Gray regression. The usual tools are R packages such as cmprsk and riskRegression.',
    'It assumes rivals and lost-track people behave like the rest of the group at that time.',
  ],
  python: {
    snippet: `import numpy as np
from lifelines import AalenJohansenFitter, KaplanMeierFitter

rng = np.random.default_rng(42)
n = 500
default_at = rng.exponential(1 / 0.03, n)         # months until default
early_at = rng.exponential(1 / 0.06, n)           # months until early repayment (the rival ending)
watched = rng.uniform(12, 36, n)
months = np.minimum.reduce([default_at, early_at, watched])
ending = np.where(months == watched, 0, np.where(default_at < early_at, 1, 2))   # 0 = still here, 1 = default, 2 = early repayment

ajf = AalenJohansenFitter(calculate_variance=False).fit(months, ending, event_of_interest=1)
km = KaplanMeierFitter().fit(months, ending == 1)  # treats early repayers as lost track of
print(f"chance of default by month 24, rivals counted = {float(ajf.cumulative_density_.loc[:24].iloc[-1, 0]):.1%}")
print(f"plain 1 minus Kaplan-Meier at month 24 = {float(1 - km.predict(24)):.1%}")
`,
    packages: ['numpy', 'lifelines'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Gdańsk (data from a Polish financial institution)', year: 2019,
      question: 'How likely is a personal loan to default over its life, when customers can also repay it early?',
      whatTheyDid: 'Ewa Wycinka compared five competing-risks models, including Fine-Gray subdistribution hazard regression, on 5,000 consumer credit accounts from a 24-month personal loan portfolio of a Polish financial institution. Early repayment was treated as the rival to default.',
      sourceTitle: 'Competing risk models of default in the presence of early repayments (Econometrics, 2019)',
      sourceUrl: 'https://www.dbc.wroc.pl/Content/70166/Wycinka_Competing_risk_models_of_default.pdf',
    },
  ],
  repos: [
    { fullName: 'sebp/scikit-survival', role: 'implements', module: 'sksurv.nonparametric.cumulative_incidence_competing_risks', note: 'Cumulative incidence only; it does not fit the Fine-Gray regression.' },
    { fullName: 'tagteam/riskRegression', role: 'implements', module: 'FGR (Fine-Gray formula interface, in R)' },
    { fullName: 'cran/cmprsk', role: 'implements', module: 'crr and cuminc (in R)' },
  ],
  fitsWhen: [
    'A wait can end in more than one way and one ending stops the others.',
    'You want a share that adds up, such as the chance of cancelling by month 12.',
    'You want to keep the Cox-style layout.',
  ],
  assumptions: [
      { text: 'People who leave by the rival ending behave like the rest of the group at that time.' },
      { text: 'You code each ending as 0, 1 or 2 with no mix-ups.' },
      { text: 'You read the ratios as effects on the cumulative chance, not the monthly risk.' },
  ],
  alternatives: [
      { id: 'cox-ph', pickWhen: 'When there is only one way for the wait to end, or the rival is rare.' },
      { id: 'kaplan-meier-estimator', pickWhen: 'When you only need a quick curve and rivals are rare enough to ignore.' },
      { id: 'time-varying-cox', pickWhen: 'When endings are not rivals but a factor changes during the wait.' },
  ],
  sandbox: {
    kind: 'fine-gray', mode: 'illustrative', headline: 'closer',
    prep: [
      'Code each person as 0 (still here), 1 (event you care about) or 2 (rival event).',
      'Check that no person has two endings.',
      'Count how many have each ending so the rival is not too rare.',
    ],
    sliderHelp: {
      rival: { meaning: 'How common the rival ending is compared with the main one. 1 means equally common.', fromData: 'Divide the number of rival endings by the number of main endings in your file.' },
      at: { meaning: 'The month where you read the chance of the event.', fromData: 'Use the column that holds time until the event; pick the month of your question, such as 12.' },
    },
    params: [nSlider(20, 300, 150), { key: 'rival', label: 'How common the rival ending is (× the main one)', min: 0, max: 3, step: 0.1, default: 1 }, rateSlider(0.04), followSlider(24), { key: 'at', label: 'Month to read the chance at', min: 1, max: 36, step: 1, default: 18 }],
    labels: { closer: 'Overstatement removed by Fine-Gray (points)', bias: 'Overstatement of plain 1 − Kaplan-Meier (points)', left: 'Overstatement left (points)', plain: 'Plain chance at that month (%)', truth: 'True chance at that month (%)' },
    // Illustrative: how much of the plain curve's overstatement Fine-Gray removes is a made-up weight (more people help). The sample curve, the true chance and the plain bias are exact.
    compute: (p, rng) => competingIllustrate(p, rng, (q) => 0.95 * (1 - Math.exp(-q.n / 60))),
  },
};
export default detail;
