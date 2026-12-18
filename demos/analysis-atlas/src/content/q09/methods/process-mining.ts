import type { MethodDetail } from '../../types';
import { gainRules, miningRun, noiseSlider, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'process-mining',
  analogy: 'Your company has a flow chart on the wall that says how an order should move. Process mining reads the digital footprints that every order leaves in your systems and redraws the chart from what really happened, with every detour, loop and waiting room.',
  formula: {
    latex: '\\sym{w}{w(a,b)} = \\bigl|\\{\\, \\text{cases where activity } b \\text{ directly follows activity } a \\,\\}\\bigr|, \\qquad \\text{fitness} = \\frac{\\sym{f}{\\text{cases the model replays}}}{\\text{all cases}}',
    symbols: {
      w: 'How many times activity b came straight after activity a across all cases. These counts are the arrows of the process map',
      f: 'The number of cases that the discovered model can replay step by step without a mismatch',
    },
    substituted: (o) => `\\text{plan covers } ${tex(o.values.baseline, 0)}\\%\\text{ of cases; the mined map shows about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['An event log with one row per event: a case id (such as an order number), an activity name and a time stamp', 'Logs from the real systems, covering complete cases from start to finish', 'A question, such as "where do orders wait?"'],
    steps: [
      'Pull events from the system and keep three columns: case id, activity, time. Clean up names so one step has one name.',
      'Discover the process map: count how often each activity directly follows another and draw the arrows.',
      'Filter to the common routes first, then read the rare routes, loops and waiting times between steps.',
      'Compare the map with the planned process, and rank the gaps by how many cases and how many days they cost.',
    ],
  },
  keyMetrics: [
    { name: 'Cases per route (variants)', range: '1 or more routes', meaning: 'The number of distinct paths cases take. Hundreds of routes for a simple process points to rework and workarounds.' },
    { name: 'Throughput time', range: 'minutes to days', meaning: 'Time from the first to the last event of a case. Look at the median and the slowest 10%.' },
    { name: 'Conformance (fitness)', range: '0 to 1', meaning: 'The share of cases that follow the planned process. A low value means the plan and reality differ.' },
  ],
  benefits: [
    'It starts from facts in your logs, not from what people remember about the process.',
    'It finds detours, loops and waiting time that interviews tend to miss.',
    'It measures how often the plan is followed, which makes gaps easy to rank by impact.',
  ],
  interpretingResults: {
    rules: gainRules('the mined map shows far more of the real flow than the plan does', 'the plan already describes most of what happens, so mining adds little'),
    answerTheQuestion: 'The mined map shows where cases really go. A big gap from the plan means rework, skipped steps or workarounds that cost time. Fix the most common and slowest detours first.',
    nextAction: 'Pick the most frequent detour, ask the people who do the work why it exists, and decide whether to remove it or change the plan to include it.',
  },
  fitsWhen: [
    'You want facts from your system logs, not from what people remember.',
    'You suspect detours, loops or waiting that interviews miss.',
    'You need to rank gaps against the plan by how many cases they hit.',
  ],
  assumptions: [
    { text: 'Use at least about 100 complete cases, from start to finish.' },
    { text: 'Every step has one consistent name and a reliable time stamp.' },
    { text: 'Steps done on paper or by phone are invisible to the log.' },
  ],
  alternatives: [
    { id: 'predictive-process-monitoring', pickWhen: 'When you want warnings on open cases, not a map of finished ones.' },
    { id: 'prefixspan', pickWhen: 'When you only need the most common sequences of actions, not the full flow.' },
  ],
  cues: { sql: `SELECT activity AS from_activity, next_activity, COUNT(*) AS cases
FROM (SELECT activity, LEAD(activity) OVER (PARTITION BY case_id ORDER BY event_time) AS next_activity
      FROM event_log) t
WHERE next_activity IS NOT NULL GROUP BY 1, 2 ORDER BY cases DESC;` },
  watchOutFor: [
    'It is only as good as the log. Steps done on paper or by phone are invisible.',
    'Activity names and time stamps must be consistent, or one step looks like five.',
    'Cases that are still open can look like they skipped steps. Use closed cases for timing.',
    'A detour is not always waste. Some are good judgement. Ask before you ban them.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
import pm4py

rng = np.random.default_rng(42)
rows = []
for case in range(200):
    steps = ["Create order", "Check credit", "Pick", "Ship", "Invoice"]
    if rng.random() < 0.2:                      # rework: some orders go back to the credit check
        steps.insert(3, "Check credit")
    if rng.random() < 0.1:                      # some orders skip the credit check
        steps.remove("Check credit")
    for i, act in enumerate(steps):
        rows.append({"case": case, "activity": act, "time": pd.Timestamp("2026-01-01") + pd.Timedelta(hours=case * 6 + i)})

log = pm4py.format_dataframe(pd.DataFrame(rows), case_id="case", activity_key="activity", timestamp_key="time")
dfg, start, end = pm4py.discover_dfg(log)       # the process map as counts of "b follows a"
for (a, b), n in sorted(dfg.items(), key=lambda kv: -kv[1])[:6]:
    print(f"{a} -> {b}: {n} cases")
`,
    packages: ['numpy', 'pandas', 'pm4py'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'PepsiCo',
      question: 'Where do finance and supply-chain processes lose time and money, and can that be seen across the whole company?',
      whatTheyDid: 'PepsiCo started with Accounts Payable in 2019 and now uses Celonis process mining across nine processes, including Accounts Receivable, Procure-to-Pay, Order-to-Cash and Make-to-Deploy.',
      outcome: 'The vendor\'s case-study list reports an 86% reduction in rejected sales orders and millions unlocked in Accounts Receivable. These are the vendor\'s figures.',
      sourceTitle: '12+ case studies that drive home the power of process mining (Celonis)',
      sourceUrl: 'https://www.celonis.com/blog/12-case-studies-that-drive-home-the-power-of-process-mining',
      year: 2019,
    },
  ],
  repos: [
    { fullName: 'process-intelligence-solutions/pm4py', role: 'implements', module: 'pm4py.discover_dfg, pm4py.discover_petri_net_inductive' },
  ],
  sandbox: {
    prep: ['Give every step one consistent name.', 'Keep only closed cases when you measure timing.', 'Remove duplicate events and fix wrong time stamps.'],
    sliderHelp: {
      cases: { meaning: 'How many cases the event log holds.', fromData: 'Count the distinct case ids, such as order numbers, after removing duplicates.' },
      rework: { meaning: 'What share of cases go back to an earlier step.', fromData: 'Count cases where an activity repeats within one case id, then divide by all cases.' },
      skip: { meaning: 'What share of cases leave out a planned step.', fromData: 'Count cases missing a planned activity in the activity column, then divide by all cases.' },
    },
    kind: 'process-mining', mode: 'illustrative', headline: 'gain',
    params: [
      slider('cases', 'Cases in the event log', 50, 500, 50, 200),
      slider('rework', 'Share of cases that loop back', 0, 0.5, 0.05, 0.2),
      slider('skip', 'Share of cases that skip a step', 0, 0.5, 0.05, 0.1),
      noiseSlider(0.5),
    ],
    labels: { gain: 'Extra real flow shown vs the plan (points)', baseline: 'Cases the plan describes (%)', methodScore: 'Cases the mined map describes (%)' },
    // Illustrative: the share of cases that follow the plan is counted on the simulated log. How much of the real flow the mined map shows is a made-up weight.
    compute: miningRun,
  },
};
export default detail;
