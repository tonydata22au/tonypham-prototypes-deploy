import type { MethodDetail } from '../../types';
import { desRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'discrete-event-simulation',
  analogy: 'A flight simulator lets pilots crash without a real plane. Discrete-event simulation does that for a process. You build a moving copy of your clinic, warehouse or call line on a computer, with random arrivals and random service times. You run a year of it in seconds. Then you try adding a nurse or moving a desk to see what would happen.',
  formula: {
    latex: '\\sym{W}{W_{n+1}} = \\max\\bigl(0,\\ W_n + \\sym{S}{S_n} - \\sym{T}{T_{n+1}}\\bigr)',
    symbols: {
      W: 'How long job n+1 waits before service starts',
      S: 'How long the previous job takes to serve',
      T: 'The time between the previous arrival and this one',
    },
    substituted: (o) => `\\text{simulated average wait} = ${tex(o.values.simWait, 1)}\\ \\text{min},\\ \\text{server busy} = ${tex(o.values.busy, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A map of the process: the steps, who or what is waiting, and the resources used', 'Data on how often things arrive and how long each step takes, including how much those vary', 'The changes you want to test, such as extra staff or a new layout'],
    steps: [
      'Draw the flow: where things arrive, queue, get served and leave, and which resources they need.',
      'Fit each timing to your data, as a spread of values rather than one average, and build the model with simulation software or code.',
      'Check the model: run today\'s set-up and compare waits, queues and throughput with what you really see.',
      'Run each change many times with different random draws, and compare the averages and the worst cases.',
    ],
  },
  keyMetrics: [
    { name: 'Average and worst-case wait', range: '0 or more, in minutes', meaning: 'How long things wait in line, on average and in the bad runs. People feel the bad runs.' },
    { name: 'Resource utilisation', range: '0 to 100%', meaning: 'The share of time staff or machines are busy. Near 100%, waits grow quickly.' },
    { name: 'Throughput', range: 'items per hour', meaning: 'How much the process gets done in a time. Compare scenarios on this.' },
  ],
  benefits: [
    'It lets you test a change before you pay for it, with no disruption.',
    'It shows the effect of randomness, which a spreadsheet of averages cannot.',
    'It handles tangled processes with shared resources, priorities and breakdowns.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the simulated average wait is 5 minutes or more where the averages say no one waits', metric: 'gain', op: 'gte', value: 5, means: 'randomness is making a real queue that the averages hide, so size capacity from the simulation' },
      { when: 'the simulated average wait is under 5 minutes', metric: 'gain', op: 'lt', value: 5, means: 'waits are short here, and the averages are a fair guide' },
    ],
    answerTheQuestion: 'Compare scenarios by the same measures: average wait, worst-case wait and staff utilisation. The best change is the one that improves waits without pushing anyone past a safe level of busyness.',
    nextAction: 'Validate against a week of real data, then run each scenario many times and share the range, not a single run.',
  },
  fitsWhen: [
    'You want to test a change before you pay for it, with no disruption.',
    'Randomness matters, which a spreadsheet of averages cannot show.',
    'The process has shared resources, priorities or breakdowns.',
  ],
  assumptions: [
    { text: 'Arrival times and step durations are recorded for almost every job. Gaps hide how much your times vary.', check: 'few-missing' },
    { text: 'The model matches reality. Check it against real waits before you decide.' },
    { text: 'People act as the rules say. Real people change behaviour, for example speeding up when a queue grows.' },
  ],
  alternatives: [
    { id: 'queueing-erlang', pickWhen: 'When one simple queue and three inputs are enough for a staffing answer.' },
    { id: 'agent-based-modelling', pickWhen: 'When people influence each other rather than wait in line.' },
  ],
  watchOutFor: [
    'A model is only as good as its data and logic. Check it against reality before using it to decide.',
    'One run is one random story. Run each scenario many times and look at the spread.',
    'Detail takes time. Start with the main steps and add detail only where it changes the answer.',
    'Real people change behaviour, for example speeding up when a queue grows, which simple models miss.',
  ],
  python: {
    snippet: `import heapq
import random

random.seed(42)
rate_per_min, service_min, n_jobs = 40 / 60, 1.0, 1500   # 40 arrivals an hour, 1 minute each, one worker

events = []                                   # (time, kind) kept in time order
t = 0.0
for _ in range(n_jobs):
    t += random.expovariate(rate_per_min)
    heapq.heappush(events, (t, "arrive"))

queue, busy_until, waits = [], 0.0, []
while events:
    time, _ = heapq.heappop(events)
    start = max(time, busy_until)             # wait if the worker is still busy
    waits.append(start - time)
    busy_until = start + random.expovariate(1 / service_min)

print("average wait (minutes):", round(sum(waits) / len(waits), 2))
print("share who waited:", round(sum(w > 0 for w in waits) / len(waits), 2))
print("average-based guess for the wait: 0, because 40 per hour fits in 60 per hour")
`,
    packages: [],
  },
  realWorldExamples: [
    { kind: 'case', org: "St. Louis Veterans Affairs Medical Center", year: 2012, question: "Would putting a healthcare provider at emergency department triage shorten patients' length of stay?", whatTheyDid: "The team built discrete event simulation models of the department before and after adding a provider at triage, then compared the predictions with the real change after the intervention.", outcome: "The simulation predicted the share of stays over 6 hours would fall from 19.0% to 13.1% and mean stay from 249 to 200 minutes.", sourceTitle: "Decreased length of stay after addition of healthcare provider in emergency department triage (Emergency Medicine Journal, via PMC)", sourceUrl: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3582047" },
    
    {
      kind: 'typical',
      question: 'Will adding a second triage nurse cut waiting times in the emergency department, and by how much?',
      whatTheyDid: 'An analyst builds a model of patient arrival, triage, tests and discharge from a year of timestamps, with random times for each step. After checking it reproduces last winter\'s waits, they add a nurse on Monday and Friday evenings and run each version 200 times. The averages hid that some evenings had long queues, and the simulation showed the extra nurse removed most of them.',
    },
  ],
  repos: [
    { fullName: 'salabim/salabim', role: 'implements', module: 'salabim (discrete event simulation)' },
    { fullName: 'CiwPython/Ciw', role: 'implements', module: 'ciw (queueing network simulation)' },
  ],
  sandbox: {
    prep: ['Remove jobs with a missing start or end time.', 'Convert every time to one unit, such as minutes.', 'Split peak hours from quiet hours before measuring arrival rates.'],
    kind: 'discrete-event-simulation', mode: 'illustrative', headline: 'gain',
    params: [
      slider('rate', 'Arrivals per hour', 10, 55, 5, 40, 'How many jobs arrive in an hour.', 'Count the rows with an arrival time in each hour of your log.'),
      slider('minutes', 'Average minutes to serve one', 0.5, 1.4, 0.1, 1, 'The average time one job takes to serve.', 'Take the average of your minutes-to-serve column.'),
      slider('variability', 'How much service times vary (0 = fixed)', 0, 1, 0.25, 1, 'How much service times differ from job to job; 0 means identical.', 'Compare the standard deviation of the service-time column with its average.'),
      slider('jobs', 'Jobs simulated', 200, 2000, 200, 1000, 'How many jobs the simulation runs through.', 'Count the rows in your job log, then simulate at least that many.'),
    ],
    labels: { gain: 'Average wait the simulation finds (minutes)', simWait: 'Simulated average wait (minutes)', sheetWait: 'Wait from a spreadsheet of averages (minutes)', busy: 'Server busy on average (%)' },
    // Illustrative: a single server only, not a model of your process.
    compute: desRun,
  },
};
export default detail;
