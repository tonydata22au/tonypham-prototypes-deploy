import type { MethodDetail } from '../../types';
import { gainLabels, gainRules, slider, thematicRun } from '../sim';

const detail: MethodDetail = {
  id: 'thematic-analysis',
  analogy: 'Read a stack of interview notes with a highlighter. Each time someone says something that matters, you write a short tag in the margin. After a while the tags repeat and you can group them: "no time", "too much admin" and "meetings" all belong under one theme, "time pressure".',
  formula: {
    latex: '\\sym{k}{\\kappa} = \\frac{\\sym{po}{p_o} - \\sym{pe}{p_e}}{1 - p_e}',
    symbols: {
      k: 'Cohen\'s kappa: how much two coders agree beyond chance, from -1 (worse than chance) through 0 (no better than chance) to 1 (perfect)',
      po: 'The share of passages where the two coders gave the same code',
      pe: 'The share of agreement you would expect if both coders picked codes at random',
    },
    substituted: (o) => `\\text{one coder alone} = ${o.values.baseline.toFixed(0)}\\%`,
  },
  howToUse: {
    inputs: ['Interview transcripts, open-ended survey answers or field notes', 'A clear research question that tells you what counts as relevant', 'One or two people to code, and time to read all the data'],
    steps: [
      'Read all the data once, start to finish, before you tag anything.',
      'Tag each relevant passage with a short code that says what it is about, and keep a list of codes with a one-line meaning each.',
      'Group related codes into candidate themes, and check each theme against the passages and against the whole data set.',
      'Name each theme, write one paragraph on what it says, and choose quotes that show it.',
    ],
  },
  keyMetrics: [
    { name: 'Themes found', range: '1 or more', meaning: 'The number of themes that survive the check. A handful is usual. Dozens usually mean they are really codes.' },
    { name: 'Support per theme', range: 'interviews or passages', meaning: 'How many people or passages a theme rests on. A theme from one person is a lead, not a finding.' },
    { name: 'Coder agreement (kappa)', range: '-1 to 1; 0 = chance', meaning: 'How well two people agree when they code the same passages, beyond chance. Higher means the codes are clear. Below 0 means they agree less often than chance would.' },
  ],
  benefits: [
    'It works on small sets of rich text where counting words would miss the point.',
    'It is flexible and needs no special software, only careful reading.',
    'The output is plain themes with quotes, which a busy reader can follow.',
  ],
  interpretingResults: {
    rules: gainRules('comparing codes across several coders finds far more of the real themes than one coder alone', 'one coder already finds most of the themes in this data, so extra coders add little', 10),
    answerTheQuestion: 'The themes are the ideas that come up again and again across people. How many people support each theme tells you how widespread it is.',
    nextAction: 'Show the themes and quotes to someone who was not involved, and ask what is missing. Then decide which themes need a bigger, numbers-based follow-up.',
  },
  fitsWhen: [
    'Your text is a small set of rich interviews or notes.',
    'You need plain themes with quotes that a busy reader can follow.',
    'You have time to read all the data but no special software.',
  ],
  assumptions: [
    { text: 'A clear research question tells you what counts as relevant.' },
    { text: 'Themes reflect the coder, so a second person checks a sample.' },
    { text: 'A theme rests on at least two people: one person alone is a lead, not a finding.' },
    { text: 'Use at least about 10 interviews or sets of open answers.' },
  ],
  alternatives: [
    { id: 'grounded-theory', pickWhen: 'When you want to build an explanation from the data, not only list themes.' },
    { id: 'llm-annotation', pickWhen: 'When you have thousands of answers and a person can check a sample.' },
  ],
  cues: { tool: 'A spreadsheet with one row per passage and columns for the code and the theme.' },
  watchOutFor: [
    'Themes reflect the coder. Write down your choices and have a second person check a sample.',
    'It is easy to find only the themes you expected. Look for passages that do not fit.',
    'Counts of how many people mentioned a theme are not a random sample of your whole customer base.',
    'Themes are not tested. They suggest what to measure next, not proof.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
codes = ["no time", "too much admin", "unclear pricing", "slow support"]
# two coders tag the same 40 passages, each agreeing with a hidden "true" code 80% of the time
truth = rng.integers(0, 4, size=40)
def coder():
    tags = truth.copy()
    wrong = rng.random(40) > 0.8
    tags[wrong] = rng.integers(0, 4, size=wrong.sum())
    return tags
a, b = coder(), coder()

po = float(np.mean(a == b))
pe = sum(float(np.mean(a == k)) * float(np.mean(b == k)) for k in range(4))
print("agreement:", round(po, 2), " kappa:", round((po - pe) / (1 - pe), 2))
counts = {codes[k]: int(np.sum(a == k)) for k in range(4)}
print("passages per code (coder A):", counts)
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Why do small-business customers stop using our invoicing tool after the first month?',
      whatTheyDid: 'A researcher reads 15 exit interviews, tags each reason and groups the tags into four themes. Two coders check the themes on a third of the transcripts and agree well. The team then sizes the two biggest themes with a short survey.',
    },
  ],
  repos: [
    { fullName: 'rpgauthier/ComputationalThematicAnalysisToolkit', role: 'implements', note: 'A desktop toolkit for coding and grouping text into themes.' },
    { fullName: 'muctadir/lama', role: 'implements', note: 'A web app to label text and group the labels into themes.' },
    { fullName: 'DaemonOnCode/DeTAILS', role: 'implements', note: 'A desktop app that uses a language model to suggest codes and themes for the researcher to review.' },
  ],
  sandbox: {
    prep: [
      'Anonymise names and details before you share transcripts.',
      'Put each interview or answer in one row with an id.',
      'Write down your research question before you start coding.',
    ],
    sliderHelp: {
      interviews: { meaning: 'How many interviews or sets of notes you code.', fromData: 'Count the transcripts, or the rows of open answers, in your file.' },
      themes: { meaning: 'How many separate themes the data really holds, found or not.', fromData: 'Count the themes in your first grouping of codes; expect more to appear.' },
      mention: { meaning: 'How often a given theme comes up in one interview.', fromData: 'For one theme, count the interviews that mention it and divide by all interviews.' },
      skill: { meaning: 'How reliably a coder spots a theme that is present.', fromData: 'Have two coders code five of the same interviews; count the themes one of them missed.' },
      coders: { meaning: 'How many people code the data and compare their codes.', fromData: 'Count the people who can read and code your transcripts.' },
    },
    kind: 'thematic-analysis', mode: 'illustrative', headline: 'gain',
    params: [
      slider('interviews', 'Interviews read', 5, 30, 5, 15),
      slider('themes', 'Themes hidden in the data', 3, 10, 1, 8),
      slider('mention', 'Chance a theme comes up in an interview', 0.05, 0.4, 0.05, 0.2),
      slider('skill', 'Chance a coder notices a theme that is there', 0.3, 0.9, 0.1, 0.6),
      slider('coders', 'Coders comparing their codes', 1, 4, 1, 2),
    ],
    labels: gainLabels('One coder alone', 'Coders comparing codes'),
    // Illustrative: one coder's coverage is counted on the simulated notes; the benefit of more coders is a made-up weight.
    compute: thematicRun,
  },
};
export default detail;
