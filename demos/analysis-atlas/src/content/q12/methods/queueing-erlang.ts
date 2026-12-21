import type { MethodDetail } from '../../types';
import { erlangRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'queueing-erlang',
  analogy: 'A cafe has three baristas and a rush of customers. If people arrive evenly, three is plenty. But arrivals bunch up, and when a few take long, a line forms even though the baristas are not busy on average. Erlang C works out how likely it is that a customer has to wait, and for how long, from how many arrive and how long each takes.',
  formula: {
    latex: '\\sym{C}{C(n, A)} = \\frac{\\dfrac{A^n}{n!}\\cdot\\dfrac{n}{n - A}}{\\displaystyle\\sum_{k=0}^{n-1}\\frac{A^k}{k!} + \\dfrac{A^n}{n!}\\cdot\\dfrac{n}{n - A}},\\qquad \\text{answered in time} = 1 - C\\,e^{-(n - \\sym{A}{A})\\,t/\\sym{h}{h}}',
    symbols: {
      C: 'The chance that a caller has to wait at all',
      A: 'The workload in "agents\' worth": calls per second times seconds per call',
      h: 'The average time to handle one call, in seconds',
    },
    substituted: (o) => `\\text{chance of waiting} = ${tex(o.values.pWait, 1)}\\%,\\ \\text{average wait} = ${tex(o.values.avgWait, 1)}\\ \\text{s},\\ \\text{answered in time} = ${tex(o.values.serviceLevel, 1)}\\%`,
  },
  howToUse: {
    inputs: ['How many calls (or customers) arrive per hour, for the busiest period you plan for', 'The average time to handle one call, including wrap-up work', 'How fast you want calls answered, such as 80% within 20 seconds'],
    steps: [
      'Turn arrivals and handle time into the workload: calls per hour times seconds per call, divided by 3,600.',
      'Try a number of agents above that workload and compute the chance a caller waits, the average wait and the share answered within your target.',
      'Add agents one at a time until the target is met. That is the smallest team that meets it.',
      'Repeat for each part of the day. Calls are not evenly spread, so staff to the pattern.',
    ],
  },
  keyMetrics: [
    { name: 'Share answered in time (service level)', range: '0 to 100%', meaning: 'The part of callers answered within your target, such as 20 seconds. This is the number most teams set a goal for.' },
    { name: 'Chance a caller waits', range: '0 to 100%', meaning: 'How likely a new caller finds every agent busy.' },
    { name: 'Agent occupancy', range: '0 to 100%', meaning: 'The share of time agents are busy. Above about 90% the line grows fast and agents burn out.' },
  ],
  benefits: [
    'It answers "how many people do I need?" in seconds, from three simple inputs.',
    'It shows why a team that is busy 85% of the time can still leave customers waiting a long time.',
    'It is a closed formula, so you can check it in a spreadsheet.',
  ],
  interpretingResults: {
    rules: [
      { when: 'at least 80% of callers are answered within the target', metric: 'serviceLevel', op: 'gte', value: 80, means: 'this team size meets a common service goal' },
      { when: 'fewer than 80% of callers are answered within the target', metric: 'serviceLevel', op: 'lt', value: 80, means: 'too many callers wait too long, so add agents or shorten calls' },
    ],
    answerTheQuestion: 'The smallest number of agents whose service level meets your goal is the number to staff. Anything less leaves callers waiting longer than you said you accept.',
    nextAction: 'Check the staff number against each part of the day, then ask what cutting the average handle time by 10% would save.',
  },
  fitsWhen: [
    'You need a staffing number in seconds from three simple inputs.',
    'You want to see why a team busy 85% of the time can still leave callers waiting.',
    'You want a closed formula that you can check in a spreadsheet.',
  ],
  assumptions: [
    { text: 'Each call appears once in your log. Duplicate rows inflate the arrival rate.', check: 'no-duplicates' },
    { text: 'Calls arrive at random at a steady rate. A sudden burst, such as after an outage, breaks that.' },
    { text: 'Nobody hangs up. When callers abandon, the real line is shorter than the formula says.' },
    { text: 'Average handle time describes most calls. A few 20-minute calls make real waits longer.' },
  ],
  alternatives: [
    { id: 'discrete-event-simulation', pickWhen: 'When handle times vary widely, callers hang up or work arrives in bursts.' },
    { id: 'monte-carlo-simulation', pickWhen: 'When the call volume itself is uncertain and you need a range.' },
  ],
  cues: { sql: 'SELECT EXTRACT(HOUR FROM started_at) AS hr, COUNT(*) AS calls, AVG(handle_seconds) AS aht FROM calls GROUP BY 1' },
  watchOutFor: [
    'It assumes nobody hangs up. When callers abandon, the line is shorter than the formula says, so it overstates waits.',
    'It assumes calls arrive at random at a steady rate. A sudden burst, such as after an outage, breaks that.',
    'It uses averages. If some calls take 20 minutes, the average hides that and waits are longer.',
    'Staff are not at their desks all hours. Add allowance for breaks, training and sick days.',
  ],
  python: {
    snippet: `from scipy import stats
import numpy as np

calls_per_hour, handle_s, target_s = 120, 180, 20
load = calls_per_hour * handle_s / 3600           # agents' worth of work (Erlangs)

def erlang_c(agents, load):
    b = stats.poisson.pmf(agents, load) / stats.poisson.cdf(agents, load)   # Erlang B
    return b / (1 - (load / agents) * (1 - b))                              # Erlang C

for n in range(int(load) + 1, int(load) + 6):
    c = erlang_c(n, load)
    level = 1 - c * np.exp(-(n - load) * target_s / handle_s)
    print(n, "agents: chance of waiting", round(float(c) * 100, 1), "%, answered in", target_s, "s:", round(float(level) * 100, 1), "%")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How many agents does a support line need on Monday mornings so that most callers are answered within 20 seconds?',
      whatTheyDid: 'A planner takes the busiest half hour: 120 calls an hour, 3 minutes each, which is 6 agents\' worth of work. They run Erlang C for 7, 8, 9 and 10 agents and find that 9 agents answer 80% within 20 seconds. They roster 9, plus a few extra for breaks and sickness, and repeat the check for every half hour of the day.',
    },
  ],
  repos: [
    { fullName: 'CiwPython/Ciw', role: 'implements', module: 'ciw (queueing simulation, to check Erlang results)' },
  ],
  sandbox: {
    prep: ['Remove duplicate call records and test calls.', 'Count calls per hour for your busiest period.', 'Include wrap-up time in each call\'s handle time.'],
    kind: 'queueing-erlang', mode: 'real', headline: 'serviceLevel',
    params: [
      slider('calls', 'Calls per hour', 30, 300, 10, 120, 'How many calls arrive in the busiest hour.', 'Count the rows per hour in your call log and take the busiest hour.'),
      slider('aht', 'Seconds to handle one call', 60, 600, 30, 180, 'The average seconds an agent spends on one call, wrap-up included.', 'Take the average of the handle-time column, wrap-up time included.'),
      slider('agents', 'Agents on shift', 2, 40, 1, 9, 'How many agents are answering at the same time.', 'Count the agents logged in during that hour in your staffing roster.'),
      slider('target', 'Answer within (seconds)', 5, 120, 5, 20, 'How many seconds a caller may wait and still count as answered in time.', 'Count the rows in the seconds-to-answer column that fall under this limit.'),
    ],
    labels: { serviceLevel: 'Callers answered within the target (%)', pWait: 'Callers who have to wait (%)', avgWait: 'Average wait of all callers (seconds)', occupancy: 'Agents busy (%)', needed: 'Agents needed for 80% in time' },
    compute: erlangRun,
  },
};
export default detail;
