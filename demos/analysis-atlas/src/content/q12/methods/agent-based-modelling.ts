import type { MethodDetail } from '../../types';
import { abmRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'agent-based-modelling',
  analogy: 'A crowd leaving a stadium. No one plans the flow: each person follows a few simple rules, such as head for the exit and avoid bumping, and the lanes and jams appear by themselves. Agent-based modelling builds a pretend crowd of individuals with their own simple rules, lets them interact, and watches what large-scale pattern results.',
  formula: {
    latex: '\\Pr(\\text{agent } i \\text{ adopts at step } t) = 1 - (1 - \\sym{p}{p})^{\\,\\sym{m}{m_i(t)}}',
    symbols: {
      p: 'The chance that one adopting neighbour convinces agent i in one step',
      m: 'How many of agent i\'s neighbours have already adopted',
    },
    substituted: (o) => `\\text{simulated people} = ${tex(o.values.sim, 0)}\\%,\\ \\text{average formula} = ${tex(o.values.formula, 0)}\\%`,
  },
  howToUse: {
    inputs: ['The kinds of individuals involved (customers, drivers, patients) and what each can do', 'Simple rules for how each one decides, from research or observation', 'Who influences whom: the network, the places and the contacts'],
    steps: [
      'List the agents, what each one knows and the few rules they follow, and keep the rules simple.',
      'Build the world they live in, such as a network of friends or a street map, and set a starting situation.',
      'Run the model many times with different random draws, recording the overall results over time.',
      'Check that the model reproduces something you know to be true, then try changes such as a new rule or a campaign.',
    ],
  },
  keyMetrics: [
    { name: 'Share adopting over time', range: '0 to 100%', meaning: 'The overall pattern that emerges from the individual rules, such as how fast a habit spreads.' },
    { name: 'Spread across runs', range: 'a range', meaning: 'How different the outcome is between random runs. A wide spread means the outcome is fragile.' },
    { name: 'Tipping points', range: 'a setting value', meaning: 'The setting at which the result changes sharply, such as a spread chance above which everyone adopts.' },
  ],
  benefits: [
    'It shows how behaviour of individuals adds up to patterns that nobody planned.',
    'It can test rules and interventions that have never been tried.',
    'It captures who influences whom, which formulas based on averages cannot.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the average-based formula is off from the simulated people by 10 points or more', metric: 'gain', op: 'gte', value: 10, means: 'who sits next to whom matters, so averages mislead and a model of individuals is worth it' },
      { when: 'the average-based formula is within 10 points of the simulated people', metric: 'gain', op: 'lt', value: 10, means: 'a simple formula of averages is a fair guide, so a model of individuals adds little here' },
    ],
    answerTheQuestion: 'Read the pattern across many runs, not one. If it holds up as you change the random draws and the less certain rules, the pattern is a sound guess about what could happen.',
    nextAction: 'Check the model against something real, such as last year\'s uptake, before using it to test new ideas.',
  },
  fitsWhen: [
    'Individual behaviour adds up to patterns that nobody planned.',
    'You want to test rules and interventions that have never been tried.',
    'Who influences whom matters, which formulas based on averages cannot capture.',
  ],
  assumptions: [
    { text: 'Each person follows a few simple rules, taken from research or observation.' },
    { text: 'You know who influences whom: the network, the places and the contacts.' },
    { text: 'Many settings are guesses. Run a range of values for each and note which ones change the answer.' },
  ],
  alternatives: [
    { id: 'discrete-event-simulation', pickWhen: 'When people only queue for shared resources and do not influence each other.' },
    { id: 'monte-carlo-simulation', pickWhen: 'When a formula with uncertain inputs is enough and nobody influences anyone.' },
  ],
  watchOutFor: [
    'A model that reproduces a pattern does not prove the rules are right. Several rule sets can give the same picture.',
    'Many settings are guesses. Run it across a range of values for each and note which ones change the answer.',
    'It is easy to build something complicated and hard to explain. Keep the rules few.',
    'One run is one possible story. Use many runs.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n, neighbours, steps, p = 300, 4, 20, 0.15
adopted = np.zeros(n, dtype=bool)
adopted[:3] = True                                   # three first adopters on a ring of people

for _ in range(steps):
    new = adopted.copy()
    for i in range(n):
        if adopted[i]:
            continue
        near = [(i + d) % n for d in range(1, neighbours // 2 + 1)] + [(i - d) % n for d in range(1, neighbours // 2 + 1)]
        m = int(adopted[near].sum())                 # how many neighbours have adopted
        if rng.random() < 1 - (1 - p) ** m:
            new[i] = True
    adopted = new

print("share adopting:", round(float(adopted.mean()) * 100, 1), "%")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    { kind: 'case', org: "Imperial College London COVID-19 Response Team", year: 2020, question: "How much would school closures, case isolation and social distancing reduce COVID-19 deaths and hospital demand in the UK and US?", whatTheyDid: "The team applied a previously published individual-level microsimulation model, built for pandemic influenza planning, to the UK and the US, and compared mitigation and suppression strategies.", sourceTitle: "Report 9: Impact of non-pharmaceutical interventions (NPIs) to reduce COVID-19 mortality and healthcare demand (Imperial College London)", sourceUrl: "https://www.imperial.ac.uk/mrc-global-infectious-disease-analysis/disease-areas/covid-19/report-9-impact-of-npis-on-covid-19/" },
    
    {
      kind: 'typical',
      question: 'How fast would a new loyalty app spread through a town if people copy their friends?',
      whatTheyDid: 'A team simulates 10,000 customers placed on a map of who lives near whom, each with a small chance of installing the app each week for every neighbour who already has it. They seed the app with 50 customers, run the model 100 times and compare targeting the best-connected customers with picking at random. A formula of average uptake predicted a smooth curve; the simulated customers showed clusters that took off at different times.',
    },
  ],
  repos: [
    { fullName: 'projectmesa/mesa', role: 'implements', module: 'mesa.Agent, mesa.Model' },
    { fullName: 'JuliaDynamics/Agents.jl', role: 'implements', module: 'Agents.jl (agent-based modelling in Julia)' },
  ],
  sandbox: {
    prep: ['List each person once, with the traits the rules use.', 'Build the list of who influences whom, one row per link.', 'Remove people with no links or no recorded traits.'],
    kind: 'agent-based-modelling', mode: 'illustrative', headline: 'gain',
    params: [
      slider('people', 'People in the model', 100, 400, 50, 300, 'How many individuals the model holds.', 'Count the unique people in your customer or member list.'),
      slider('neighbours', 'People each one is influenced by', 2, 10, 2, 4, 'How many people influence each person.', 'Take the average number of links per person in your contact list.'),
      slider('chance', 'Chance one adopting neighbour convinces someone, per step', 0.02, 0.3, 0.02, 0.1, 'The chance that one adopting neighbour persuades someone in a step.', 'Divide new adopters by people who had an adopting neighbour, per period.'),
      slider('steps', 'Steps to run', 5, 40, 5, 20, 'How many rounds of influence the model runs.', 'Count the periods, such as weeks, from launch to the end of your adoption log.'),
      slider('seeds', 'People who start as adopters', 1, 10, 1, 3, 'How many people have adopted at the start.', 'Count the people marked as adopters on your launch date.'),
    ],
    labels: { gain: 'Gap between the average formula and the simulated people (points)', sim: 'Simulated people who adopted (%)', formula: 'Average formula says (%)' },
    // Illustrative: a ring of people, not a model of your world.
    compute: abmRun,
  },
};
export default detail;
