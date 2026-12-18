import type { MethodDetail } from '../../types';
import { normPool, unifPool } from '../sim';

const detail: MethodDetail = {
  id: 'careless-responses',
  analogy: 'In a pub quiz, one person ticks C for every answer and hands the sheet in after two minutes. You would not trust that sheet. Careless-response checks look for those two signs in every respondent: the same answer over and over, and a finish far faster than anyone could read.',
  formula: {
    latex: '\\sym{flag}{\\text{flag}_i} = \\Big[\\, \\sym{L}{L_i} \\ge \\sym{a}{a} \\,\\Big]\\ \\text{or}\\ \\Big[\\, \\sym{t}{t_i} < \\sym{c}{c} \\times \\text{median}(t) \\,\\Big]',
    symbols: {
      flag: 'Whether respondent i is flagged as careless',
      L: 'The longest run of identical answers that respondent i gave in a row of the grid',
      a: 'The longest run you allow before flagging: your own choice',
      t: 'How long respondent i took to finish the survey',
      c: 'Your speed cut-off, as a share of the median time: for example, 0.4 flags anyone under 40% of the median time',
    },
    substituted: (o) => `\\text{caught} = ${o.values.caught} \\text{ of } ${o.values.planted}\\ \\ (\\text{false alarms} = ${o.values.falseAlarms})`,
  },
  howToUse: {
    inputs: ['One row per respondent', 'A grid of at least about 8 rating questions on one scale', 'The time each respondent took to finish', 'At least about 30 respondents'],
    steps: [
      'For each respondent, find the longest run of identical answers in the grid.',
      'Divide each completion time by the median time of all respondents.',
      'Flag respondents with a run above your limit, or a time below your share of the median.',
      'Review the flags. Drop, down-weight or keep those respondents, and report how many you flagged.',
    ],
  },
  keyMetrics: [
    { name: 'Longest identical run', range: '1 to the number of grid questions', meaning: 'A run as long as the whole grid is a straight-liner.' },
    { name: 'Time as a share of the median', range: '0 or more', meaning: 'Values far below the median point to speeders.' },
    { name: 'Respondents flagged', range: '0 to all respondents', meaning: 'How many respondents the two signs pick out together.' },
  ],
  benefits: [
    'Needs no extra questions, only the answers and the finish time.',
    'The two signs catch different careless habits.',
    'Each flag has a plain reason you can show to a colleague.',
    'Works with any rating grid.',
  ],
  interpretingResults: {
    rules: [
      { when: 'no careless respondent is in the file', metric: 'planted', op: 'lt', value: 1, means: 'nothing to find: any flag is a false alarm, so tighten the limits: raise the run limit and lower the speed cut-off' },
      { when: 'some careless respondents were missed', metric: 'missed', op: 'gte', value: 1, means: 'some careless respondents passed: lower the run limit, raise the speed cut-off, or add a check such as Mahalanobis distance' },
      { when: 'every careless respondent was caught', metric: 'missed', op: 'lt', value: 1, means: 'both signs work on this file: review the flags and any false alarms before you drop anyone' },
    ],
    answerTheQuestion: 'Careless-response checks answer "which respondents answered without reading, and should I trust their answers?".',
    nextAction: 'Run the analysis with and without the flagged respondents. If results barely move, keep them. If they move, report both.',
  },
  fitsWhen: [
    'Your survey has a grid of rating questions and a finish time for each respondent.',
    'You suspect some respondents ticked the same box or rushed through.',
    'You must clean the file before reporting averages or percentages.',
  ],
  assumptions: [
    { text: 'You have at least about 30 respondents, so the median time is steady.', check: 'min-rows' },
    { text: 'Most respondents answered every question in the grid, because a blank cell breaks a run.', check: 'few-missing' },
    { text: 'The grid mixes positive and negative wording where possible, so honest respondents rarely give identical answers.' },
  ],
  alternatives: [
    { id: 'mahalanobis-distance', pickWhen: 'When respondents answer in a pattern unlike everyone else, even if it is neither repeated nor fast.' },
    { id: 'z-score', pickWhen: 'When you only need to flag unusually short or long completion times.' },
  ],
  cues: {
    tool: 'In R, the careless package: longstring() gives the longest run of identical answers for each respondent.',
  },
  fixedConstants: [],
  watchOutFor: [
    'Some honest respondents give identical answers, for example when every statement is positive and they love the product.',
    'A fast reader is not always careless. Set the speed cut-off by testing on a small pilot.',
    'Dropping flagged respondents can bias the results if they differ from the rest. Compare results with and without them.',
    'Careless respondents can vary their answers on purpose, so these two signs miss them.',
  ],
  python: {
    snippet: `from itertools import groupby

import numpy as np

rng = np.random.default_rng(42)
n, items = 60, 12
answers = rng.integers(1, 6, (n, items))               # 1-to-5 grid
minutes = 10 * np.exp(rng.normal(0, 0.3, n))
answers[:3] = 4                                        # three straight-liners
minutes[3:6] = [1.8, 2.2, 2.5]                         # three speeders

longest = np.array([max(len(list(g)) for _, g in groupby(row)) for row in answers])
speed = minutes / np.median(minutes)
flag = (longest >= 6) | (speed < 0.4)
print(f"flagged respondents = {np.flatnonzero(flag).tolist()}")
print(f"longest run of the flagged straight-liners = {longest[:3].tolist()}")
print(f"time as share of median for the speeders = {np.round(speed[3:6], 2).tolist()}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Before we report brand-tracker scores, how many respondents just clicked through the rating grid?',
      whatTheyDid: 'A research analyst counts the longest run of identical answers in the grid and compares each finish time with the median. Respondents with one answer all the way down, or with a very short time, are flagged and reviewed. The team reports results with and without them.',
    },
  ],
  repos: [
    { fullName: 'ryentes/careless', role: 'implements', note: 'R package with longstring, response variability and Mahalanobis distance indices.' },
  ],
  sandbox: {
    prep: ['Check that every grid question uses the same scale.', 'Put each respondent\'s finish time in one numeric column.', 'Decide how many flagged respondents you can review by hand.'],
    kind: 'careless-responses', mode: 'illustrative', headline: 'caught',
    params: [
      { key: 'respondents', label: 'Respondents', min: 30, max: 100, step: 1, default: 60,
        meaning: 'How many people answered the survey.', fromData: 'Count the rows in your response file, not counting the header.' },
      { key: 'careless', label: 'Careless respondents', min: 0, max: 20, step: 1, default: 6,
        meaning: 'How many people answered without reading: half repeat one answer, half rush.', fromData: 'Count the respondents you already know to have failed an attention check.' },
      { key: 'items', label: 'Questions in the grid', min: 8, max: 30, step: 1, default: 12,
        meaning: 'How many rating questions sit in one grid on the same scale.', fromData: 'Count the questions in your longest grid that share one scale.' },
      { key: 'runLimit', label: 'Longest identical run allowed', min: 3, max: 15, step: 1, default: 6,
        meaning: 'The number of identical answers in a row at which a respondent is flagged.', fromData: 'Compute the longest run per respondent, then pick a value well above what most respondents show.' },
      { key: 'speedCut', label: 'Speed cut-off (% of median time)', min: 20, max: 80, step: 5, default: 40,
        meaning: 'Respondents who finish faster than this share of the median time are flagged.', fromData: 'Divide each finish time by the median time in your file, then look at how many respondents fall below this share.' },
    ],
    labels: { caught: 'Careless respondents caught', planted: 'Careless respondents', missed: 'Missed', falseAlarms: 'Honest respondents flagged' },
    // Illustrative: honest answers are random on a 5-point scale and honest times are lognormal; careless ones repeat one answer (even) or finish very fast (odd).
    compute: (p, rng) => {
      const u = unifPool(rng, 3000), z = normPool(rng, 100), v = unifPool(rng, 100);
      const n = Math.round(p.respondents), k = Math.min(Math.round(p.careless), n), m = Math.round(p.items);
      const run = (r: number[]) => r.reduce((best, a, i) => { const len = i > 0 && a === r[i - 1] ? (best.cur + 1) : 1; return { cur: len, max: Math.max(best.max, len) }; }, { cur: 0, max: 0 }).max;
      const longest: number[] = [], time: number[] = [];
      for (let i = 0; i < n; i++) {
        const row = Array.from({ length: m }, (_, j) => 1 + Math.floor(5 * u[i * 30 + j]));
        const straight = i < k && i % 2 === 0, rush = i < k && i % 2 === 1;
        longest.push(straight ? m : run(row));
        time.push(rush ? 100 * (0.15 + 0.2 * v[i]) : 100 * Math.exp(0.45 * z[i]));
      }
      const sorted = [...time].sort((a, b) => a - b), median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
      const share = time.map((t) => (100 * t) / median);
      const flagged = longest.map((l, i) => l >= p.runLimit || share[i] < p.speedCut);
      const caught = flagged.filter((f, i) => f && i < k).length;
      return {
        values: { caught, planted: k, missed: k - caught, falseAlarms: flagged.filter(Boolean).length - caught },
        chart: { type: 'scatter' as const, points: longest.map((l, i): [number, number] => [l, share[i]]) },
      };
    },
  },
};
export default detail;
