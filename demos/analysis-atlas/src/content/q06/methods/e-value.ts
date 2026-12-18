import { eValue } from '../../../lib/stats/causal';
import type { MethodDetail } from '../../types';
import { barsOf, tex } from '../sim';

const detail: MethodDetail = {
  id: 'e-value',
  analogy: 'You found that coffee drinkers live longer. How big a "hidden health-nut" factor would have to link to both coffee and long life to make the whole result vanish? The E-value is that size. A big number means a sturdy result. A number near 1 means a weak breeze could blow it over.',
  formula: {
    latex: '\\sym{e}{E} = \\sym{rr}{RR} + \\sqrt{RR\\,(RR - 1)}',
    symbols: {
      e: 'The minimum strength a hidden factor would need, with both the change and the result, to explain the effect away',
      rr: 'The risk ratio you found, flipped to be above 1 if it was below 1',
    },
    substituted: (o) => `E = ${tex(o.values.evalue)}`,
  },
  howToUse: {
    inputs: ['An effect on the risk-ratio scale, with its error range (convert an odds ratio or a mean difference first)', 'A study you worry has a hidden factor', 'A view on how strong a real hidden factor could plausibly be'],
    steps: [
      'Put your result on the risk-ratio scale. If it is below 1, flip it (one over it).',
      'Compute the E-value for the result, and for the end of the error range closest to no effect (1 if the range covers no effect).',
      'Compare with the strongest links you know in this field. If no plausible hidden factor is that strong, the result is sturdy.',
    ],
  },
  keyMetrics: [
    { name: 'E-value for the result', range: '1 upwards', meaning: 'How strong a hidden factor must be, with both the change and the result, to make the effect zero.' },
    { name: 'E-value for the error range', range: '1 upwards (1 if the range covers no effect)', meaning: 'The strength needed to make the range reach no effect. This is the number to quote.' },
    { name: 'Benchmark hidden factor', range: 'a risk ratio from your field', meaning: 'The strongest known link a measured factor has. Compare the E-value with it.' },
  ],
  benefits: [
    'One number for how fragile an observational result is.',
    'Needs only the result and its error range, not the data.',
    'Replaces "could be confounded" with "a hidden factor would need a risk ratio of at least 3".',
  ],
  interpretingResults: {
    rules: [
      { when: 'the error range already covers no effect (E-value for the range is 1)', metric: 'evalueCi', op: 'lte', value: 1, means: 'the result is already within chance: no hidden factor is needed to explain it' },
      { when: 'the E-value for the range is under 2', metric: 'evalueCi', op: 'lt', value: 2, means: 'fragile: a modest hidden factor could explain the result away' },
      { when: 'the E-value for the range is 3.5 or more', metric: 'evalueCi', op: 'gte', value: 3.5, means: 'sturdy: only an unusually strong hidden factor could explain it away' },
      { when: 'the E-value for the range is from 2 to under 3.5', metric: 'evalueCi', op: 'between', value: [2, 3.5], means: 'moderately sturdy: only a fairly strong hidden factor could explain it away' },
    ],
    answerTheQuestion: 'The result is believable as a cause if the E-value is larger than any hidden factor you consider realistic, and it is still above 1 for the end of the error range.',
    nextAction: 'Write one sentence: "To explain this away, a hidden factor would need to be linked at least X-fold with both ...". Then ask which known factor could be that strong.',
  },
  watchOutFor: [
    'It does not say a hidden factor exists, only how strong one would have to be.',
    'Convert your effect to a risk ratio first. For common outcomes, an odds ratio overstates it.',
    'Compare against a realistic benchmark from your field, or the number means little.',
    'It covers one hidden factor. Several modest ones together can still do the damage.',
  ],
  fitsWhen: ["You found an effect in observational data and worry about a hidden factor.","You want one number for how fragile the result is.","You have only the result and its error range, not the data."],
  assumptions: [
    {text: "Your effect is on the risk-ratio scale. Convert an odds ratio or a mean difference first."},
    {text: "You can name a realistic benchmark from your field to compare the E-value with."},
  ],
  alternatives: [
    { id: "propensity-score-matching", pickWhen: "When you can still adjust for measured factors and want to compare like with like." },
    { id: "instrumental-variables", pickWhen: "When a random nudge exists and can handle hidden factors directly." },
  ],
  python: {
    snippet: `import numpy as np

def e_value(rr):
    rr = max(rr, 1 / rr)                      # flip to be at least 1
    return rr + np.sqrt(rr * (rr - 1))

rr, lo, hi = 2.0, 1.5, 2.7                    # the result and its error range
limit = lo if rr >= 1 else hi                 # the end nearest no effect
covers = lo <= 1 <= hi
print(f"E-value for the result = {e_value(rr):.2f}")
print(f"E-value for the range  = {1.0 if covers else e_value(limit):.2f}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'An observational study finds customers on a premium plan churn 30% less. Is that sturdy?',
      whatTheyDid: 'An analyst converts the result to a risk ratio of 0.7, gets an E-value of 2.2. The analyst notes that a hidden factor such as "already committed to the product" would need a risk ratio of 2.2 with both plan choice and churn to explain it away.',
    },
  ],
  repos: [
    { fullName: 'mayamathur/evalue_package', role: 'implements', module: 'EValue::evalues.RR (R)' },
  ],
  keyPaper: {
    title: 'Sensitivity Analysis in Observational Research: Introducing the E-Value',
    authors: 'Tyler J. VanderWeele et al.',
    year: 2017,
    url: 'https://pubmed.ncbi.nlm.nih.gov/28693043/',
  },
  sandbox: {
    kind: 'e-value', mode: 'real', headline: 'evalue',
    prep: ["Put your result on the risk-ratio scale.","Flip it to be above 1 if it is below 1.","Note the end of its error range closest to no effect."],
    params: [
      { key: 'rr', label: 'Risk ratio you found', min: 0.2, max: 5, step: 0.1, default: 2, meaning: "The risk ratio you found between the two groups.", fromData: "Rate in the changed group divided by rate in the other group, from your table." },
      { key: 'spread', label: 'Width of the error range (×/÷)', min: 1, max: 3, step: 0.1, default: 1.5, meaning: "How wide your error range is, as a multiple.", fromData: "Upper end of your error range divided by your result." },
      { key: 'hiddenT', label: 'Hidden factor link with the change', min: 1, max: 6, step: 0.25, default: 2, meaning: "How strongly a hidden factor links to who got the change.", fromData: 'Use a known link between the unrecorded factor and the change column, such as smoking and exposure.' },
      { key: 'hiddenY', label: 'Hidden factor link with the result', min: 1, max: 6, step: 0.25, default: 2, meaning: "How strongly a hidden factor links to the result.", fromData: 'Use a known link between the unrecorded factor and the result column, such as smoking and the outcome.' },
    ],
    labels: { evalue: 'E-value', evalueCi: 'E-value for the range', adjusted: 'Result after the hidden factor' },
    compute: (p) => {
      const { e, eCi } = eValue(p.rr, p.rr / p.spread, p.rr * p.spread);
      // Bias factor of a hidden factor with risk ratio hiddenT (change) and hiddenY (result): B = ab / (a + b - 1).
      const bias = (p.hiddenT * p.hiddenY) / (p.hiddenT + p.hiddenY - 1);
      const adjusted = p.rr >= 1 ? p.rr / bias : p.rr * bias;
      return { values: { evalue: e, evalueCi: eCi, adjusted }, chart: barsOf([['E-value', e], ['E-value, range', eCi], ['Hidden factor (weaker link)', Math.min(p.hiddenT, p.hiddenY)]]) };
    },
  },
};
export default detail;
