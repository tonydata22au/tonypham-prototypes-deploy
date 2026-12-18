import type { MethodDetail } from '../../types';
import { delphiRun, gainLabels, gainRules, slider } from '../sim';

const detail: MethodDetail = {
  id: 'delphi-method',
  analogy: 'Ask ten experts how big a market will be, and the loudest voice in the room can sway everyone. In a Delphi, each expert writes an answer alone. You show everyone the group\'s summary, without names, and ask again. People move toward the middle when others\' reasons convince them, and the answers settle.',
  formula: {
    latex: '\\text{IQR}_r = \\sym{Q3}{Q_{3,r}} - \\sym{Q1}{Q_{1,r}}, \\qquad \\text{stop when } \\text{IQR}_r \\le \\sym{c}{c}',
    symbols: {
      Q3: 'The 75th percentile of the experts\' answers in round r',
      Q1: 'The 25th percentile of the experts\' answers in round r',
      c: 'The width of spread you accept as agreement, chosen before you start',
    },
    substituted: (o) => `\\text{one round} = ${o.values.baseline.toFixed(0)}\\%\\ \\text{close}`,
  },
  howToUse: {
    inputs: ['A panel of 10 to 30 people who know the topic', 'A clear question with an answer as a number or a rating', 'An agreed rule for when to stop, such as a spread that is small enough or three rounds'],
    steps: [
      'Send each expert the question and ask for an answer and the reasons for it. Answers are anonymous.',
      'Summarise the answers (middle value, spread and main reasons) and send the summary back to everyone.',
      'Ask the experts to answer again, and say why if they stay far from the group.',
      'Repeat until the stop rule is met, then report the final middle value and how much the experts still disagree.',
    ],
  },
  keyMetrics: [
    { name: 'Middle answer (median)', range: 'the unit of the question', meaning: 'The group\'s central answer in each round.' },
    { name: 'Spread (IQR)', range: '0 or more', meaning: 'How far apart the middle half of the experts are. It should shrink over rounds.' },
    { name: 'Share who change answers', range: '0 to 100%', meaning: 'How many experts moved after seeing the summary. If nobody moves, more rounds will not help.' },
  ],
  benefits: [
    'It collects expert views when there is no data to analyse.',
    'Anonymity stops the most senior or loudest person from deciding the outcome.',
    'It can run by email or online with people in different places.',
  ],
  interpretingResults: {
    rules: gainRules('feedback rounds bring the group far closer to the true value than one round of averaging', 'one round of averaging is already close to the true value, so extra rounds add little', 10),
    answerTheQuestion: 'The final answer is where the experts settled after seeing each other\'s reasons. The spread tells you how firm that agreement is.',
    nextAction: 'Report both the final answer and the spread, and treat a wide spread as a sign the question needs more evidence.',
  },
  fitsWhen: [
    'There is no data to analyse, only expert opinion.',
    'You want the loudest or most senior person not to decide the outcome.',
    'Your experts work in different places and cannot meet.',
  ],
  assumptions: [
    { text: 'Use a panel of at least 10 people, usually 10 to 30, who know the topic.' },
    { text: 'Answers stay anonymous, so no single voice decides.' },
    { text: 'The panel holds different views, and you say how you chose it.' },
    { text: 'You set a stop rule before you start, such as a small enough spread or three rounds.' },
    { text: 'Few experts miss a round, since dropouts shrink the panel.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'median', pickWhen: 'When one round of answers is enough and you only need the middle value.' },
    { id: 'thematic-analysis', pickWhen: 'When you want the experts\' reasons grouped into themes, not one agreed number.' },
  ],
  cues: { tool: 'Collect answers in a shared form, then use =MEDIAN and =QUARTILE.INC on each round\'s column.' },
  watchOutFor: [
    'Agreement is not accuracy. Experts can settle on a wrong answer together.',
    'The result depends on who is on the panel. Choose people with different views, and say how you chose them.',
    'People drop out over rounds, so plan for it.',
    'A weak summary between rounds can push people to the middle for no good reason. Share reasons, not only numbers.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
truth, experts = 100.0, 15
answers = truth + 10 + 20 * rng.normal(size=experts)        # round 1: spread out, biased high
for r in range(1, 4):
    q1, med, q3 = np.percentile(answers, [25, 50, 75])
    print(f"round {r}: median {med:5.1f}, IQR {q3 - q1:5.1f}")
    # each expert moves 40% of the way toward the group median after seeing the summary
    answers = answers + 0.4 * (med - answers)
print("true value:", truth)
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'World Bank Group, Independent Evaluation Group',
      question: 'What are the emerging opportunities and challenges for renewable energy in client countries?',
      whatTheyDid: 'As one of several methods in its evaluation of support for renewable energy, the evaluation group ran an expert panel. It used a structured, iterative Delphi process with a set of global experts, who helped identify and prioritise emerging opportunities and challenges.',
      sourceTitle: 'Using Qualitative Comparative Analysis to Explore Causal Links in Scaling Up Investments, chapter 2',
      sourceUrl: 'https://ieg.worldbankgroup.org/evaluations/using-qualitative-comparative-analysis-explore-causal-links-scaling-investments/2-0',
      year: 2020,
    },
  ],
  repos: [
    { fullName: 'IhorMarkevych/Traditional-Delphi-Method', role: 'implements', module: 'traditional_delphi.delphiMethod', note: 'A script that combines expert ratings with the fuzzy Delphi method. It does not run the survey rounds for you.' },
  ],
  sandbox: {
    prep: [
      'Send the same question and answer scale to every expert.',
      'Record each answer with an anonymous expert id and a round number.',
      'Chase missing answers before you summarise a round.',
    ],
    sliderHelp: {
      experts: { meaning: 'How many experts answer in each round.', fromData: 'Count the people on your panel who answered the first round.' },
      spread: { meaning: 'How far apart the experts\' first answers sit.', fromData: 'Find the gap between the highest and lowest answers in your first round column.' },
      bias: { meaning: 'How far the group average starts from the true value.', fromData: 'Subtract a known past result from the average of your round-one answers column, if you have one.' },
      rounds: { meaning: 'How many times experts see the summary and answer again.', fromData: 'Count the round columns of answers you plan to collect.' },
    },
    kind: 'delphi-method', mode: 'illustrative', headline: 'gain',
    params: [
      slider('experts', 'Experts on the panel', 5, 30, 5, 15),
      slider('spread', 'How far apart experts start (points)', 5, 40, 5, 20),
      slider('bias', 'How far the group starts from the true value (points)', 0, 30, 10, 10),
      slider('rounds', 'Feedback rounds', 1, 5, 1, 3),
    ],
    labels: gainLabels('Average of one round', 'Delphi after feedback rounds'),
    // Illustrative: the closeness of one round's average is computed on the simulated answers; the effect of feedback rounds is a made-up weight.
    compute: delphiRun,
  },
};
export default detail;
