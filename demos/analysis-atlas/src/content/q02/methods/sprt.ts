import { sprt } from '../../../lib/stats/multiple';
import type { MethodDetail } from '../../types';
import { tex, unifPool } from '../sim';

const POOL = 400; // the most people the sandbox will look at

const detail: MethodDetail = {
  id: 'sprt',
  analogy: 'A referee watches a boxing match round by round. She does not wait for the final bell if one fighter is clearly ahead. She keeps a running score and stops the moment it crosses "this one is winning" or "this one is losing". The sequential probability ratio test does the same with your data: it updates a running evidence score after every person and stops as soon as the score is strong enough either way.',
  formula: {
    latex: '\\begin{aligned} \\sym{llr}{\\Lambda_n} &= \\sum_{i=1}^{n} \\ln \\dfrac{f(x_i \\mid \\sym{h1}{p_1})}{f(x_i \\mid \\sym{h0}{p_0})} \\\\ \\text{say yes if } \\Lambda_n &\\ge \\sym{up}{\\ln\\dfrac{1-\\beta}{\\alpha}}, \\quad \\text{say no if } \\Lambda_n \\le \\sym{lo}{\\ln\\dfrac{\\beta}{1-\\alpha}} \\end{aligned}',
    symbols: {
      llr: 'The running evidence score after n people. It goes up when data favours the new rate, down when it favours the old one',
      h1: 'The rate you hope to see if the change worked',
      h0: 'The rate you expect if nothing changed',
      up: 'The upper stopping line. Cross it and you stop and say the rate has risen',
      lo: 'The lower stopping line. Cross it and you stop and say it has not',
    },
    substituted: (o) => `\\Lambda = ${tex(o.values.llr)},\\ \\ \\text{lines at } ${tex(o.values.lower)} \\text{ and } ${tex(o.values.upper)}`,
  },
  howToUse: {
    inputs: ['A yes or no outcome for each person, in the order they arrive', 'The old rate, and the new rate you care about detecting', 'How many false "yes" (α) and false "no" (β) answers you can accept'],
    steps: [
      'Set the two stopping lines from your α and β before the test starts.',
      'After each person, add a positive amount to the evidence score for a "yes" outcome and a negative amount for a "no" outcome.',
      'Stop when the score crosses either line. Otherwise keep collecting people.',
    ],
  },
  keyMetrics: [
    { name: 'Evidence score (log ratio)', range: 'any number', meaning: 'How strongly the data so far favours the new rate over the old. Zero means no preference.' },
    { name: 'Stopping lines', range: 'set by α and β', meaning: 'The score at which you stop and decide. Tighter α and β push the lines further apart.' },
    { name: 'Average sample size', range: 'usually well below a fixed-size test', meaning: 'How many people you need on average. This test often needs about half as many as a fixed-size test.' },
  ],
  benefits: [
    'Often stops with about half the sample of a fixed-size test when the answer is clear.',
    'Stops early for both good and bad news, which saves time and traffic.',
    'Controls both kinds of mistakes (false yes and false no) by design.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the score crossed the upper line', metric: 'decision', op: 'gte', value: 1, means: 'stop and conclude the rate has risen to about the new level' },
      { when: 'the score crossed the lower line', metric: 'decision', op: 'lte', value: -1, means: 'stop and conclude the rate has not risen: the old rate is the better explanation' },
      { when: 'the score is between the lines', metric: 'decision', op: 'between', value: [-0.5, 0.5], means: 'no decision yet: keep collecting people' },
    ],
    answerTheQuestion: 'If the score crossed the upper line, yes: the rate is at the new level. If it crossed the lower line, no. In between, you do not know yet.',
    nextAction: 'Act on the decision the moment a line is crossed. If you have a hard cap on the sample, plan a fall-back rule for what to do when you run out before either line is hit.',
  },
  watchOutFor: [
    'It tests one old rate against one new rate. If the true rate is somewhere else, it may take a very long time to stop.',
    'It needs a yes or no (or counts) stream with the person-by-person order kept. It is not a fit for data that arrives in large daily batches.',
    'Set the two rates and the error levels before you start. Changing them after you see the data breaks the guarantees.',
    'Without a cap, a true rate between the two rates can keep the test running for a very long time.',
  ],
  fitsWhen: [
    "You want to stop a test early for both good and bad news.",
    "Your results arrive one person at a time and you keep their order.",
    "You want both kinds of mistakes, false yes and false no, controlled by design.",
  ],
  assumptions: [
    { text: "You test one old rate against one new rate. If the true rate sits elsewhere, the test can run very long." },
    { text: "You set both rates and both error levels before you start." },
    { text: "Results arrive person by person, not in large daily batches." },
  ],
  alternatives: [
    { id: "group-sequential-design", pickWhen: "When your data arrives in planned batches, such as days or weeks." },
    { id: "always-valid-p-values", pickWhen: "When you want to look at results at any moment, with no planned stopping rule." },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
p0, p1, alpha, beta = 0.20, 0.35, 0.05, 0.20  # old rate, hoped-for rate, error levels
upper, lower = np.log((1 - beta) / alpha), np.log(beta / (1 - alpha))

x = rng.random(400) < 0.35                     # the true rate is the new, higher one
k, n = np.cumsum(x), np.arange(1, 401)
llr = stats.binom.logpmf(k, n, p1) - stats.binom.logpmf(k, n, p0)  # running evidence score
hit = np.flatnonzero((llr >= upper) | (llr <= lower))
print(f"lines: {lower:.2f} and {upper:.2f}")
if len(hit):
    print(f"stopped after {hit[0] + 1} people, score {llr[hit[0]]:.2f}:", "yes" if llr[hit[0]] >= upper else "no")
else:
    print("no decision yet")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Uber', year: 2019,
      question: 'How can a new feature be rolled out in stages while quickly catching code defects that hurt the user experience?',
      whatTheyDid: 'Uber researchers built a staged rollout framework that monitors feature performance metrics with a mixture sequential probability ratio test (mSPRT), a variant of the SPRT. It uses the test to decide when to ramp up exposure or alert developers.',
      sourceTitle: 'Safely and Quickly Deploying New Features with a Staged Rollout Framework Using Sequential Test and Adaptive Experimental Design (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1905.10493',
    },
    {
      kind: 'typical',
      question: 'A manufacturer wants to know whether a new supplier\'s defect rate is the old 2% or has crept up to 5%, without inspecting a huge batch.',
      whatTheyDid: 'They inspected parts one at a time, kept the running evidence score, and stopped as soon as it crossed one of the two lines. A bad batch was rejected after a few dozen parts.',
    },
  ],
  repos: [
    { fullName: 'copperheadCrotch/Sequential-Probability-Ratio-Test', role: 'implements', module: 'sprt.SPRTBinomial' },
    { fullName: 'MeikeSteinhilber/sprtt', role: 'implements', module: 'sprtt::seq_ttest' },
  ],
  sandbox: {
    prep: ["Keep the yes or no outcome of each person in the order they arrived.", "Write down the old rate, the new rate and both error levels before you look.", "Set a maximum sample size so the test cannot run forever."],
    kind: 'sprt', mode: 'real', headline: 'llr',
    params: [
      { key: 'p0', label: 'Old rate (no change)', min: 0.05, max: 0.5, step: 0.05, default: 0.2, meaning: "The current yes rate you test against.", fromData: "Yes answers divided by all answers in your past data." },
      { key: 'lift', label: 'Smallest rise you care about', min: 0.05, max: 0.3, step: 0.05, default: 0.15, meaning: "The smallest rise in the yes rate worth detecting.", fromData: 'Use the column that holds the yes rate: pick the smallest rise that would change your decision.' },
      { key: 'trueRate', label: 'What the rate really is', min: 0.05, max: 0.7, step: 0.05, default: 0.35, meaning: "The rate the new version truly has.", fromData: "You cannot see this in your file. Guess from similar past tests." },
      { key: 'alpha', label: 'False "yes" level', min: 0.01, max: 0.1, step: 0.01, default: 0.05, meaning: "The chance you accept of a false yes.", fromData: 'Count the rows in your result column; pick the false-yes level before the test, usually 5 percent.' },
      { key: 'beta', label: 'False "no" level', min: 0.05, max: 0.3, step: 0.05, default: 0.2, meaning: "The chance you accept of a false no.", fromData: 'Count the rows in your result column; pick the false-no level before the test, usually 10 to 20 percent.' },
    ],
    labels: { llr: 'Evidence score', upper: 'Upper line', lower: 'Lower line', stopAt: 'Stopped after (people, 0 = not yet)', decision: 'Decision (1 yes, −1 no, 0 not yet)' },
    compute: (p, rng) => {
      const xs = unifPool(rng, POOL).map((u) => (u < p.trueRate ? 1 : 0));
      const r = sprt(xs, p.p0, p.p0 + p.lift, p.alpha, p.beta);
      const cut = r.stopAt || r.path.length, shown = r.path.slice(0, cut);
      const decision = r.stopAt ? (r.decision === 'accept-h1' ? 1 : -1) : 0;
      return {
        values: { llr: r.llr, upper: r.upper, lower: r.lower, stopAt: r.stopAt, decision },
        chart: Number.isFinite(r.upper) ? { type: 'line', marker: r.stopAt || undefined, series: [
          { label: 'Evidence score', points: shown.map((v, i): [number, number] => [i + 1, v]) },
          { label: 'Stop: rate has risen', points: [[1, r.upper], [Math.max(2, cut), r.upper]] },
          { label: 'Stop: no rise', points: [[1, r.lower], [Math.max(2, cut), r.lower]] },
        ] } : undefined,
      };
    },
  },
};
export default detail;
