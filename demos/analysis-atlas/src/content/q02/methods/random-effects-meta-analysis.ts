import { randomEffects } from '../../../lib/stats/multiple';
import type { MethodDetail } from '../../types';
import { normPool, pRules, tex, unifPool } from '../sim';

const detail: MethodDetail = {
  id: 'random-effects-meta-analysis',
  analogy: 'Ten clinics each ran a small trial of the same advice. The results differ: some clinics saw a big gain, some a small one, some none. Part of that is chance from small samples. Part may be real, because the clinics serve different people. A random-effects meta-analysis averages the ten results, trusts bigger and steadier studies more, and widens the error bar to admit that the true effect itself may vary from clinic to clinic.',
  formula: {
    latex: '\\begin{aligned} \\sym{mu}{\\hat\\mu} &= \\dfrac{\\sum_{i} \\sym{w}{w_i^{*}}\\, y_i}{\\sum_{i} w_i^{*}}, \\qquad w_i^{*} = \\dfrac{1}{v_i + \\sym{tau}{\\tau^{2}}} \\\\ \\tau^{2} &= \\max\\left(0,\\ \\dfrac{Q - (k-1)}{C}\\right) \\end{aligned}',
    symbols: {
      mu: 'The pooled effect: a weighted average of the effect found by each study',
      w: 'How much weight study i gets. Large, precise studies get more',
      tau: 'The true spread of effects between studies. Zero means all studies share one effect',
    },
    substituted: (o) => `\\hat\\mu = ${tex(o.values.effect)},\\ \\ \\tau^2 = ${tex(o.values.tau2)},\\ \\ \\text{95\\% range } ${tex(o.values.lo)} \\text{ to } ${tex(o.values.hi)}`,
  },
  howToUse: {
    inputs: ['The effect size from each study (a difference, a ratio on the log scale, and so on)', 'The variance (squared error bar) of each effect', 'At least a handful of studies that ask the same question'],
    steps: [
      'Weight each study by one over its variance, and measure how much the studies disagree beyond chance (Q).',
      'From that disagreement, estimate how much the true effect varies between studies (τ²).',
      'Reweight each study with τ² added to its variance and take the weighted average and its error bar.',
    ],
  },
  keyMetrics: [
    { name: 'Pooled effect', range: 'any number; 0 means no effect', meaning: 'The best single estimate of the average effect across studies.' },
    { name: 'Between-study spread τ²', range: '0 upwards', meaning: 'How much the true effect differs from study to study. Zero means they all agree.' },
    { name: 'I²', range: '0 to 1', meaning: 'The share of the differences between studies that is real rather than chance. Above 0.5 is a lot.' },
  ],
  benefits: [
    'Combines many small studies into one clearer answer, with an honest error bar.',
    'Admits that the effect may differ between studies, which is true in most real settings.',
    'Shows how much the studies disagree, which tells you whether a single number is a fair summary.',
  ],
  interpretingResults: {
    rules: pRules(
      'on average across studies there is an effect that is bigger than luck usually explains',
      'no clear average effect across the studies: the pooled range includes zero',
    ),
    answerTheQuestion: 'The pooled effect is the average result across studies. It is real when the p-value is small and the range excludes zero. Check the spread: a wide spread means the effect depends on the setting.',
    nextAction: 'If the spread (I²) is large, look at why studies differ (people, setting, dose) before quoting a single number. Plot the studies with the pooled value to see this.',
  },
  watchOutFor: [
    'With only a few studies, the estimate of the spread is very rough, and the error bar can be too narrow.',
    'It cannot fix bad studies. If the studies are biased, the pooled answer is biased too.',
    'Studies with unwelcome results are often unpublished, so the pooled effect can look larger than the truth.',
    'The studies must ask the same question. Mixing different outcomes makes the average meaningless.',
  ],
  fitsWhen: [
    "You want to combine many small studies into one clearer answer with an honest error bar.",
    "The true effect probably differs from study to study.",
    "You want to see how much the studies disagree.",
  ],
  assumptions: [
    { text: "The studies ask the same question. Mixing different outcomes makes the average meaningless." },
    { text: "You have at least a handful of studies. With only a few, the error bar can be too narrow." },
    { text: "The studies are sound and complete. Biased or unpublished studies bias the pooled answer." },
  ],
  alternatives: [
    { id: "stouffer-z", pickWhen: "When you have only p-values, not effect sizes." },
    { id: "fisher-combined-p", pickWhen: "When you have only p-values and want to catch one strong result." },
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.stats.meta_analysis import combine_effects

rng = np.random.default_rng(42)
k = 8
se = rng.uniform(0.15, 0.4, k)                    # each study's error bar
true = 0.4 + 0.2 * rng.standard_normal(k)         # true effects vary a little between studies
effect = true + se * rng.standard_normal(k)       # what each study reports
res = combine_effects(effect, se ** 2, method_re="dl")
print(f"pooled effect (random effects) = {res.mean_effect_re:.3f}, se = {res.sd_eff_w_re:.3f}")
print(f"between-study variance tau^2 = {max(0.0, res.tau2):.3f}, Q = {res.q:.2f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Twelve small trials tested whether a reminder text improves clinic attendance. Does it work on average?',
      whatTheyDid: 'The team took each trial\'s effect and error bar and ran a random-effects meta-analysis. They reported the pooled effect with its range, and the I² to show how much the trials disagreed.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.meta_analysis.combine_effects (method_re="dl")' },
    { fullName: 'wviechtb/metafor', role: 'implements', module: 'metafor::rma (method = "DL")' },
  ],
  sandbox: {
    prep: ["List the effect size from each study in one column and its variance in another.", "Put every effect on the same scale, such as the log scale for ratios.", "Check that every study asks the same question."],
    kind: 'random-effects-meta-analysis', mode: 'real', headline: 'effect',
    params: [
      { key: 'studies', label: 'Number of studies', min: 3, max: 12, step: 1, default: 8, meaning: "How many studies you combine.", fromData: "Count the rows in your table of studies." },
      { key: 'effect', label: 'Average true effect', min: 0, max: 1.5, step: 0.1, default: 0.4, meaning: "The average true effect across all studies.", fromData: "The simple average of the effect-size column." },
      { key: 'tau', label: 'How much the true effect differs between studies', min: 0, max: 1, step: 0.1, default: 0.3, meaning: "How much the true effect differs between studies.", fromData: "The spread of the effect-size column beyond what the error bars explain." },
      { key: 'se', label: 'Typical error bar of one study', min: 0.1, max: 0.6, step: 0.05, default: 0.25, meaning: "The typical error bar of one study.", fromData: "The average of the standard-error column across your studies." },
    ],
    labels: { effect: 'Pooled effect', p: 'p-value', tau2: 'Between-study variance', i2: 'I² (share that is real disagreement)', lo: 'Low end of range', hi: 'High end of range', fixed: 'Fixed-effect answer' },
    compute: (p, rng) => {
      const z = normPool(rng, 12), e = normPool(rng, 12), u = unifPool(rng, 12), k = Math.round(p.studies);
      const se = u.slice(0, k).map((v) => p.se * (0.6 + 0.8 * v)), y = se.map((s, i) => p.effect + p.tau * z[i] + s * e[i]);
      const r = randomEffects(y, se.map((s) => s * s));
      return {
        values: { effect: r.effect, p: r.p, tau2: r.tau2, i2: r.i2, lo: r.lo, hi: r.hi, fixed: r.fixed },
        chart: { type: 'scatter', points: y.map((v, i): [number, number] => [i + 1, v]), fit: [[0.5, r.effect], [k + 0.5, r.effect]] },
      };
    },
  },
};
export default detail;
