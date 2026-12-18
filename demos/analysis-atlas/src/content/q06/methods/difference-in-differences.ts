import { did } from '../../../lib/stats/causal';
import type { MethodDetail } from '../../types';
import { tex, zOf, zRules } from '../sim';

const detail: MethodDetail = {
  id: 'difference-in-differences',
  analogy: 'Two friends start a diet on the same day, but only one changes what they eat. Both lose some weight from the season alone. The extra weight the changer lost, over and above the other friend, is the effect of the change.',
  formula: {
    latex: '\\sym{did}{\\hat{\\delta}} = (\\sym{ta}{\\bar{y}_{T,\\mathrm{after}}} - \\sym{tb}{\\bar{y}_{T,\\mathrm{before}}}) - (\\sym{ca}{\\bar{y}_{C,\\mathrm{after}}} - \\sym{cb}{\\bar{y}_{C,\\mathrm{before}}})',
    symbols: {
      did: 'The estimated effect of the change',
      ta: 'Average result of the group that got the change, after it',
      tb: 'Average result of the group that got the change, before it',
      ca: 'Average result of the comparison group, after the date',
      cb: 'Average result of the comparison group, before the date',
    },
    substituted: (o) => `\\hat{\\delta} = (${tex(o.values.treatAfter, 1)} - ${tex(o.values.treatBefore, 1)}) - (${tex(o.values.controlAfter, 1)} - ${tex(o.values.controlBefore, 1)}) = ${tex(o.values.effect)}`,
  },
  howToUse: {
    inputs: ['One result per person, store or region, in a "before" and an "after" period', 'A group that got the change and a similar group that did not', 'Several "before" periods if you can, to check the two groups moved in step'],
    steps: [
      'Plot both groups over the "before" periods. Their lines should rise and fall together, even if one sits higher.',
      'Take each group\'s change from before to after, then subtract the comparison group\'s change from the changed group\'s change.',
      'Check the standard error and p-value, and plot the before periods again to confirm there was no gap opening up before the change.',
    ],
  },
  keyMetrics: [
    { name: 'DiD effect', range: 'any number, in the units of your result', meaning: 'How much more (or less) the changed group moved than the comparison group over the same dates.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often chance alone would give a gap this big. Below 0.05 is the usual bar.' },
    { name: 'Parallel before-trends', range: 'a picture check, not one number', meaning: 'Whether the two groups moved in step before the change. If not, the answer is not trustworthy.' },
  ],
  benefits: [
    'Works when you cannot run an A/B test, because the change already happened or cannot be randomised.',
    'Removes anything that hit both groups at once, such as season, holidays or the economy.',
    'Easy to explain: two before/after changes, one subtracted from the other.',
  ],
  interpretingResults: {
    rules: zRules('tstat',
      'the changed group moved up by more than the comparison group, beyond what noise explains',
      'the changed group moved down by more than the comparison group, beyond what noise explains',
      'the two groups moved by about the same amount: no clear effect'),
    answerTheQuestion: 'Yes, the change likely caused a shift when the effect is clearly away from 0 and the two groups moved in step before it. If the before-lines already drifted apart, you cannot say.',
    nextAction: 'Plot the before periods. If the lines run parallel, report the effect with its range. If they do not, look for a better comparison group or try Synthetic control.',
  },
  watchOutFor: [
    'The whole method rests on "parallel trends": without the change, both groups would have moved alike. You can look at the before periods, but you can never prove it.',
    'If something else hit only the changed group at the same time, it is counted as the effect.',
    'With few groups, or many periods in a row, the standard errors come out too small. Use clustered or permutation tests.',
    'If the groups affect each other (people move between them), the comparison group is no longer clean.',
  ],
  fitsWhen: ["The change already happened and you cannot run an A/B test.","A similar group was left untouched and you have numbers from before and after.","You want one number that is easy to explain to a manager."],
  assumptions: [
    {text: "Without the change, both groups would have moved alike (parallel trends). Look at the before periods to judge."},
    {text: "The result is a number you can average, such as revenue or minutes.", check: "interval-scale"},
    {text: "Each group has enough people or stores for its average to be steady.", check: "min-rows-per-group"},
  ],
  alternatives: [
    { id: "synthetic-control", pickWhen: "When only one place got the change and you have many untouched places to build a stand-in from." },
    { id: "interrupted-time-series", pickWhen: "When everyone got the change at once and no untouched group exists." },
  ],
  cues: {sql: "SELECT group_flag, period_flag, AVG(result) FROM table GROUP BY group_flag, period_flag; then subtract the two before-to-after gaps.",tool: "Spreadsheet: a pivot table of average result by group and period gives the four averages."},
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
n = 40  # people per group, per period
treat = np.repeat([0, 1], 2 * n)             # 0 = comparison, 1 = got the change
post = np.tile(np.repeat([0, 1], n), 2)      # 0 = before, 1 = after
y = 50 + 6 * treat + 3 * post + 5 * treat * post + rng.normal(0, 2, 4 * n)

X = sm.add_constant(np.column_stack([treat, post, treat * post]))
fit = sm.OLS(y, X).fit()
print(f"effect = {fit.params[3]:.2f}, p = {fit.pvalues[3]:.4g}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Spotify', year: 2023,
      question: 'Did off-platform marketing for a podcast raise how much people listened, when no A/B test was possible?',
      whatTheyDid: 'Spotify says it uses difference-in-differences when it cannot run an A/B test, such as for a marketing push or the annual Wrapped campaign. It compared listening for a promoted show with a show that had no campaign, over the same dates, and tested three ways to get honest significance levels from time-series data.',
      outcome: 'In its simulations, permutation tests worked best with few series and clustered standard errors worked best with many.',
      sourceTitle: 'How to Accurately Test Significance with Difference in Difference Models (Spotify Engineering)',
      sourceUrl: 'https://engineering.atspotify.com/2023/9/how-to-accurately-test-significance-with-difference-in-difference-models',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.api.OLS (treat × post interaction)' },
    { fullName: 'py-econometrics/pyfixest', role: 'implements', module: 'pyfixest.feols, pyfixest.did' },
  ],
  sandbox: {
    kind: 'did', mode: 'real', headline: 'effect',
    prep: ["Mark each row as changed group or untouched group.","Mark each row as before or after the change date.","Drop rows with a missing result and any duplicate rows."],
    params: [
      { key: 'effect', label: 'True effect of the change', min: -10, max: 10, step: 0.5, default: 5, meaning: "The real lift the change causes. The method tries to recover it.", fromData: 'Use the result column: after-minus-before average in the changed group, minus the same gap in the unchanged group.' },
      { key: 'noise', label: "Day-to-day swings", min: 0, max: 6, step: 0.25, default: 2, meaning: "Day-to-day swings in each person or store result", fromData: "Standard spread of the result column within one group and period." },
      { key: 'n', label: 'People per group', min: 3, max: 50, step: 1, default: 20, meaning: "How many people or stores sit in each group.", fromData: "Count of distinct people or stores in each group column value." },
      { key: 'gap', label: 'Starting gap between the groups', min: 0, max: 15, step: 1, default: 6, meaning: "How far apart the two groups already were before the change.", fromData: "Difference between the group averages in the period before the change." },
      { key: 'trend', label: 'Drift that hits both groups', min: -5, max: 10, step: 0.5, default: 3, meaning: "A shared rise or fall that hits both groups, such as a season.", fromData: "Change in the untouched group average from before to after." },
    ],
    labels: { effect: 'effect', se: 'Standard error', p: 'p-value', tstat: 'Effect ÷ error' },
    compute: (p, rng) => {
      const n = Math.round(p.n), y: number[] = [], treat: number[] = [], post: number[] = [];
      for (const g of [0, 1]) for (const t of [0, 1]) for (let i = 0; i < n; i++) {
        treat.push(g); post.push(t);
        y.push(50 + p.gap * g + p.trend * t + p.effect * g * t + p.noise * rng.normal());
      }
      const r = did(y, treat, post);
      const chart = Number.isFinite(r.effect) ? {
        type: 'line' as const, marker: 0.5,
        series: [
          { label: 'Group that got the change', points: [[0, r.treatBefore], [1, r.treatAfter]] as [number, number][] },
          { label: 'Comparison group', points: [[0, r.controlBefore], [1, r.controlAfter]] as [number, number][] },
          { label: 'Changed group if nothing had changed', points: [[0, r.treatBefore], [1, r.treatBefore + r.controlAfter - r.controlBefore]] as [number, number][] },
        ],
      } : undefined;
      return { values: { effect: r.effect, se: r.se, p: r.p, tstat: zOf(r.effect, r.se), treatBefore: r.treatBefore, treatAfter: r.treatAfter, controlBefore: r.controlBefore, controlAfter: r.controlAfter }, chart };
    },
  },
};
export default detail;
