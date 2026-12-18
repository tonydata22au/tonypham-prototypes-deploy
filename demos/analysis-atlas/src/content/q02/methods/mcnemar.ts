import { mcnemar } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { clamp01, pRules, tableChart, tex, unifs } from '../sim';

const detail: MethodDetail = {
  id: 'mcnemar',
  analogy: 'You ask the same 100 people "do you like it?" before and after an advert. People who said yes both times, or no both times, tell you nothing about the advert. Only the people who switched matter. If 20 switched to yes and 5 switched to no, the advert probably worked. McNemar\'s test asks whether that 20-to-5 split is bigger than luck.',
  formula: {
    latex: '\\sym{chi}{\\chi^2} = \\dfrac{(|\\sym{b}{b} - \\sym{c}{c}| - 1)^2}{b + c}',
    symbols: {
      chi: 'The test score: large when switches go mostly one way',
      b: 'How many people switched from yes to no',
      c: 'How many people switched from no to yes',
    },
    substituted: (o) => `\\chi^2 = ${tex(o.values.stat)},\\ \\ b = ${tex(o.values.b, 0)},\\ c = ${tex(o.values.c, 0)}`,
  },
  howToUse: {
    inputs: ['A yes or no answer for each person, measured twice (before and after, or two methods on the same cases)', 'A 2 × 2 table of how people moved between the answers', 'At least about 10 people who switched'],
    steps: [
      'Build the 2 × 2 table: yes-yes, yes-no, no-yes, no-no.',
      'Ignore the two boxes where nobody changed. Look at the two switch boxes, b and c.',
      'Compute the score from b and c and read the p-value. If b + c is under about 10, use the exact version.',
    ],
  },
  keyMetrics: [
    { name: 'χ²', range: '0 upwards', meaning: 'How lopsided the switches are. Large values mean they go mostly one way.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a split this lopsided. Below 0.05 is the usual bar.' },
    { name: 'Switchers b and c', range: 'whole numbers', meaning: 'The two counts the test uses. People who did not change are ignored.' },
  ],
  benefits: [
    'The right test when the same people answer yes or no twice, where chi-square would be wrong.',
    'Very simple: only the people who changed count.',
    'Also compares two diagnostic tests or two classifiers run on the same cases.',
  ],
  interpretingResults: {
    rules: pRules(
      'switches go one way more often than luck usually explains: the answers changed between the two measurements',
      'no clear change: switches in each direction are about equally common',
    ),
    answerTheQuestion: 'Yes, the share saying yes changed when the p-value is small. Compare b and c to see which direction.',
    nextAction: 'Report the two switch counts and the change in the yes-share. For three or more measurements on the same people, use Cochran\'s Q test.',
  },
  watchOutFor: [
    'It needs the same people (or matched pairs) in both measurements. Different people in each need chi-square or Fisher\'s test.',
    'It ignores everyone who gave the same answer both times, so it says nothing about how many stayed the same.',
    'With fewer than about 10 switchers the p-value is only a rough guide; use the exact binomial version.',
    'It tests whether the yes-share changed, not whether individual answers are consistent.',
  ],
  fitsWhen: [
    "The same people answered yes or no twice, such as before and after.",
    "You compare two tests or classifiers run on the same cases.",
    "Only the people who changed their answer matter to you.",
  ],
  assumptions: [
    { text: "Every person has an answer both times. Drop rows with a gap.", check: 'few-missing' },
    { text: "At least about 10 people switched; with fewer, use the exact binomial version." },
    { text: "The same people or matched pairs appear in both measurements. Different people need chi-square or Fisher's test." },
  ],
  alternatives: [
    { id: "cochrans-q-test", pickWhen: "When the same people answered yes or no under three or more conditions." },
    { id: "chi-square", pickWhen: "When different people answered in each group." },
  ],
  cues: { sql: "SELECT before_answer, after_answer, COUNT(*) AS people FROM responses GROUP BY before_answer, after_answer;" },
  python: {
    snippet: `import numpy as np
from statsmodels.stats.contingency_tables import mcnemar

rng = np.random.default_rng(42)
before = rng.random(150) < 0.35
after = before | (rng.random(150) < 0.15)  # some "no" people switch to "yes"
table = np.array([
    [np.sum(before & after), np.sum(before & ~after)],
    [np.sum(~before & after), np.sum(~before & ~after)],
])
res = mcnemar(table, exact=False, correction=True)
print(f"table = {table.tolist()}, chi2 = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Did a short training video change how many staff pass a safety quiz, when the same staff took it before and after?',
      whatTheyDid: 'A team builds a before-and-after table of pass and fail for the same 120 staff and runs McNemar\'s test on the people who changed result.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.contingency_tables.mcnemar' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.chi2_mcnemar' },
  ],
  sandbox: {
    prep: ["Match each row to one person and drop rows missing either answer.", "Turn both answers into yes or no.", "Count the four combinations: yes-yes, yes-no, no-yes, no-no."],
    kind: 'mcnemar', mode: 'real', headline: 'p',
    params: [
      { key: 'up', label: 'Share who switch from no to yes', min: 0, max: 0.5, step: 0.01, default: 0.2, meaning: "The share of people who switch from no to yes.", fromData: "People with no before and yes after, divided by all people." },
      { key: 'down', label: 'Share who switch from yes to no', min: 0, max: 0.5, step: 0.01, default: 0.08, meaning: "The share of people who switch from yes to no.", fromData: "People with yes before and no after, divided by all people." },
      { key: 'stay', label: 'Share who say yes both times', min: 0, max: 0.5, step: 0.01, default: 0.25, meaning: "The share of people who say yes both times.", fromData: "People with yes before and yes after, divided by all people." },
      { key: 'n', label: 'Number of people', min: 10, max: 300, step: 10, default: 100, meaning: "How many people answered twice.", fromData: "Count the rows with both a before and an after answer." },
    ],
    labels: { p: 'p-value', stat: 'χ²', b: 'Switched yes → no', c: 'Switched no → yes' },
    compute: (p, rng) => {
      const u = unifs(rng, 1)[0].slice(0, Math.round(p.n)), stay = clamp01(p.stay), up = stay + p.up, down = up + p.down;
      const both = u.filter((v) => v < stay).length, c = u.filter((v) => v >= stay && v < up).length, b = u.filter((v) => v >= up && v < down).length;
      const t = [[both, b], [c, u.length - both - b - c]], r = mcnemar(t);
      return { values: { p: r.p, stat: r.stat, b, c }, chart: tableChart(['', 'Yes after', 'No after'], [['Yes before', ...t[0]], ['No before', ...t[1]]]) };
    },
  },
};
export default detail;
