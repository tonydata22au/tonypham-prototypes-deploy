import { npsOf } from '../../../lib/stats/prep';
import type { MethodDetail } from '../../types';
import { barsChart, normPool, tex, unifPool } from '../sim';

const detail: MethodDetail = {
  id: 'net-promoter-score',
  analogy: 'Think of a restaurant where every guest is asked at the door whether they would bring a friend. Count the guests who say a loud yes, subtract the guests who would warn friends off, and ignore the shrugs. What is left is your Net Promoter Score.',
  formula: {
    latex: '\\sym{nps}{\\text{NPS}} = 100\\,(\\sym{P}{P} - \\sym{D}{D}), \\quad P = \\dfrac{\\#\\{\\sym{xi}{x_i} \\ge \\fixed{promoter-cutoff}{9}\\}}{\\sym{n}{n}}, \\quad D = \\dfrac{\\#\\{x_i \\le \\fixed{detractor-cutoff}{6}\\}}{n}',
    symbols: {
      nps: 'The Net Promoter Score, from -100 to 100',
      P: 'The share of answers that come from promoters',
      D: 'The share of answers that come from detractors',
      xi: 'One answer to "how likely are you to recommend us?", from 0 to 10',
      n: 'How many answers you have',
    },
    substituted: (o) => `\\text{NPS} = 100\\,(${tex(o.values.promoters / 100)} - ${tex(o.values.detractors / 100)}) = ${tex(o.values.nps, 1)}`,
  },
  howToUse: {
    inputs: ['One column of answers from 0 to 10 to "How likely are you to recommend us to a friend or colleague?"', 'At least about 100 answers'],
    steps: [
      'Count the promoters: answers of 9 or 10.',
      'Count the detractors: answers of 0 to 6. The answers of 7 and 8 are passives and drop out.',
      'Divide each count by the total number of answers.',
      'Subtract the detractor share from the promoter share and multiply by 100.',
    ],
  },
  keyMetrics: [
    { name: 'NPS', range: '-100 to 100', meaning: 'Promoter share minus detractor share, in points. Above 0 means more promoters than detractors.' },
    { name: 'Standard error', range: '0 or more, in points', meaning: 'How much the score would wobble from sample to sample. Two standard errors either side is a rough margin of error.' },
    { name: 'Promoter, passive and detractor shares', range: '0% to 100%, adding to 100%', meaning: 'The three groups behind the score. Two very different mixes can give the same NPS.' },
  ],
  benefits: [
    'One question and one number: easy to track and to explain.',
    'Counts the loud fans and the unhappy customers, not the average mood.',
    'Needs no bell-shaped data.',
    'A standard error lets you say whether a change in score is real.',
  ],
  interpretingResults: {
    rules: [
      { when: 'detractors outnumber promoters', metric: 'nps', op: 'lt', value: 0, means: 'more customers would warn friends off than recommend you: find out why before chasing growth' },
      { when: 'promoters match or outnumber detractors', metric: 'nps', op: 'gte', value: 0, means: 'at least as many customers would recommend you as would warn friends off (a score of 0 is an even split): compare with your last period and your rivals' },
    ],
    answerTheQuestion: 'The score answers "do more of our customers recommend us than warn others away?", and the standard error tells you how firmly.',
    nextAction: 'Report the score with its answer count and a margin of about two standard errors, then read the comments from the detractors.',
  },
  fitsWhen: [
    'You ask customers how likely they are to recommend you, on a 0 to 10 scale.',
    'You track loyalty over time or compare it across segments with one number.',
    'You want a score with a standard error instead of a bare average.',
  ],
  assumptions: [
    { text: 'The question is the standard 0 to 10 recommend question, asked the same way every time.' },
    { text: 'Use at least about 100 answers, because the score swings a lot on small samples.', check: 'min-rows' },
    { text: 'Few answers are blank, and the people who skipped the question are not very different from those who answered.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'mean', pickWhen: 'When you want to use every point of the 0 to 10 scale and need the most precise comparison.' },
    { id: 'mann-whitney-u-test', pickWhen: 'When you compare two segments and want a test on the whole 0 to 10 scale.' },
  ],
  cues: {
    tool: '=100*(COUNTIF(A2:A500,">=9")-COUNTIF(A2:A500,"<=6"))/COUNT(A2:A500) in a spreadsheet.',
    sql: 'SELECT 100.0 * (AVG(CASE WHEN score >= 9 THEN 1.0 ELSE 0 END) - AVG(CASE WHEN score <= 6 THEN 1.0 ELSE 0 END)) AS nps FROM survey;',
  },
  fixedConstants: [
    {
      key: 'promoter-cutoff',
      value: '9',
      kind: 'convention',
      promise: 'Decide who counts as a promoter.',
      whatItIs: 'The Net Promoter System treats answers of 9 or 10 as promoters. This is a chosen rule, not a law of maths. Moving the line to 8 would give a different score that nobody else could compare with.',
      appliesWhen: ['Do you use the standard 0 to 10 recommend question?', 'Do you want a score you can compare with other firms or past periods?'],
      example: 'Of 200 customers, 110 answered 9 or 10. They are promoters, so the promoter share is 55%.',
      takeaway: 'Keep the line where the standard puts it. A moved line makes the score impossible to compare.',
      sourceUrl: 'https://www.netpromotersystem.com/about/measuring-your-net-promoter-score/',
    },
    {
      key: 'detractor-cutoff',
      value: '6',
      kind: 'convention',
      promise: 'Decide who counts as a detractor.',
      whatItIs: 'The Net Promoter System treats answers of 0 to 6 as detractors. Answers of 7 and 8 are passives and are left out of the sum. This is a chosen rule, not a law of maths.',
      appliesWhen: ['Do you use the standard 0 to 10 recommend question?', 'Do you want a score you can compare with other firms or past periods?'],
      example: 'Of 200 customers, 40 answered 6 or lower. They are detractors, so the detractor share is 20%.',
      takeaway: 'A 6 counts as a detractor even though it feels like a middling answer. Check that your readers know this.',
      sourceUrl: 'https://www.netpromotersystem.com/about/measuring-your-net-promoter-score/',
    },
  ],
  watchOutFor: [
    'Small samples make the score jump. Show the answer count and a margin with every score.',
    'A 6 counts as a detractor and a 7 or 8 counts as nothing, so a small shift in wording can move many people across a line.',
    'Two firms can reach the same score with very different mixes of promoters and detractors.',
    'Cultures differ in how they use the scale, so compare countries with care.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n = 200
scores = np.clip(np.round(rng.normal(7.5, 2.0, n)), 0, 10)
promoters = (scores >= 9).mean()
detractors = (scores <= 6).mean()
nps = 100 * (promoters - detractors)
# Standard error of promoters minus detractors, treated as one multinomial draw
se = 100 * np.sqrt((promoters + detractors - (promoters - detractors) ** 2) / n)
print(f"promoters {promoters:.1%}, detractors {detractors:.1%}, NPS = {nps:.1f} +/- {2 * se:.1f}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Did the new support process make customers more willing to recommend the company?',
      whatTheyDid: 'A software firm asks the 0 to 10 recommend question after each closed support ticket. It computes the score each quarter with its standard error, and calls a change real only when it is larger than about two standard errors.',
    },
  ],
  repos: [
    { fullName: 'brendan-r/NPS', role: 'implements', module: 'NPS R package' },
  ],
  sandbox: {
    prep: ['Remove blank answers and any value outside 0 to 10.', 'Check that every answer is a whole number, not text.', 'Keep one answer per customer and period.'],
    kind: 'net-promoter-score', mode: 'real', headline: 'nps',
    params: [
      { key: 'n', label: 'How many answers', min: 30, max: 1000, step: 10, default: 200,
        meaning: 'How many customers answered the recommend question.', fromData: 'Count the filled rows in your score column.' },
      { key: 'center', label: 'Typical score', min: 0, max: 10, step: 0.1, default: 8,
        meaning: 'The usual answer that most customers give on the 0 to 10 scale.', fromData: 'Take the average or the median of your score column.' },
      { key: 'spread', label: 'Spread of scores', min: 0.5, max: 4, step: 0.1, default: 2,
        meaning: 'How much customers differ from each other in their answers.', fromData: 'Take the standard deviation of your score column.' },
      { key: 'angry', label: 'Share who answer 0 (%)', min: 0, max: 30, step: 1, default: 5,
        meaning: 'The share of customers who are so unhappy that they answer 0 whatever the rest think.', fromData: 'Count the rows where the score is 0 and divide by the total number of rows.' },
    ],
    labels: { nps: 'NPS', se: 'Standard error', promoters: 'Promoters (%)', passives: 'Passives (%)', detractors: 'Detractors (%)' },
    compute: (p, rng) => {
      const z = normPool(rng, 1000), u = unifPool(rng, 1000), n = Math.round(p.n);
      const scores = z.slice(0, n).map((v, i) => (u[i] < p.angry / 100 ? 0 : Math.min(10, Math.max(0, Math.round(p.center + p.spread * v)))));
      const r = npsOf(scores);
      return {
        values: { nps: r.nps, se: r.se, promoters: 100 * r.promoters, passives: 100 * r.passives, detractors: 100 * r.detractors },
        chart: barsChart([['Detractors (%)', 100 * r.detractors], ['Passives (%)', 100 * r.passives], ['Promoters (%)', 100 * r.promoters]]),
      };
    },
  },
};
export default detail;
