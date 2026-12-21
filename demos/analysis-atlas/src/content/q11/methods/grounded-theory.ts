import type { MethodDetail } from '../../types';
import { gainLabels, gainRules, groundedRun, noiseSlider, slider } from '../sim';

const detail: MethodDetail = {
  id: 'grounded-theory',
  analogy: 'A detective with no suspect in mind. You start with the first witness, jot down what stands out, then meet the next witness and ask: does this fit, or does it change the picture? You keep going, letting each new interview shape what you ask next, until new witnesses stop telling you anything new.',
  formula: {
    latex: '\\sym{S}{S_n} = \\frac{\\sym{new}{c_n^{\\text{new}}}}{\\sym{all}{c_n}}',
    symbols: {
      S: 'The share of the codes from interview n that are new, a simple check for saturation',
      new: 'The number of codes from interview n that no earlier interview produced',
      all: 'The total number of codes from interview n',
    },
    substituted: (o) => `\\text{fixed after 3 interviews} = ${o.values.baseline.toFixed(0)}\\%`,
  },
  howToUse: {
    inputs: ['Interviews, field notes or documents you can collect in rounds', 'Time to code as you go, not only at the end', 'A willingness to start without a theory and let the data shape the questions'],
    steps: [
      'Collect a first small round of data and code it line by line with short labels (open coding).',
      'Compare each new piece of data with the earlier codes and group codes into categories (constant comparison), writing short memos on your reasoning.',
      'Let the emerging categories decide who to talk to next and what to ask (theoretical sampling).',
      'Stop when new data adds no new categories, then write the explanation that links the main categories.',
    ],
  },
  keyMetrics: [
    { name: 'Number of categories', range: '1 or more', meaning: 'The groups of codes that make up the theory. Usually a handful of main ones.' },
    { name: 'New codes per interview', range: '0 or more', meaning: 'When this falls to about zero, you have reached saturation.' },
    { name: 'Memos written', range: '1 or more', meaning: 'Short notes that record why you grouped things as you did. They make the theory traceable.' },
  ],
  benefits: [
    'It builds an explanation that fits your data, not a theory taken off the shelf.',
    'It suits new topics where no good theory exists yet.',
    'The paper trail of codes and memos shows how you reached each conclusion.',
  ],
  interpretingResults: {
    rules: gainRules('going on until nothing new turns up finds far more categories than fixing the list early', 'the first three interviews already reveal most categories, so you may be near saturation', 10),
    answerTheQuestion: 'The result is an explanation made of a few linked categories, grounded in what people said. It tells you how and why something happens in the cases you studied.',
    nextAction: 'Turn the main categories into questions you can measure, and test them on a larger, more varied group.',
  },
  fitsWhen: [
    'No good theory exists yet for your topic.',
    'You want an explanation that fits your own data.',
    'You must show how you reached each conclusion.',
  ],
  assumptions: [
    { text: 'You can collect data in rounds and code it as you go.' },
    { text: 'You keep memos, so each conclusion can be traced back to the data.' },
    { text: 'You state how you decided that new data added nothing new.' },
    { text: 'Use at least about 10 interviews or sets of field notes.' },
  ],
  alternatives: [
    { id: 'thematic-analysis', pickWhen: 'When you only need the main themes and a theory is not the goal.' },
    { id: 'qca', pickWhen: 'When you have a modest number of known cases and want combinations of conditions.' },
  ],
  watchOutFor: [
    'Nobody starts with a blank mind. Write down your assumptions so you can spot when they steer the codes.',
    'It is slow. Coding as you collect takes far longer than coding at the end.',
    'Saturation is a judgement. State how you decided that new data added nothing.',
    'It describes the people you sampled. Do not present it as proven for everyone.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n_categories, n_interviews, p_mention = 10, 15, 0.3
# each interview mentions each hidden category with chance 0.3
mentions = rng.random((n_interviews, n_categories)) < p_mention

seen = set()
for i, row in enumerate(mentions, start=1):
    codes = set(np.flatnonzero(row))
    new = codes - seen
    seen |= codes
    print(f"interview {i:2d}: {len(codes)} categories, {len(new)} new, total {len(seen)}")
print("share found after 3 interviews:", round(len(set(np.flatnonzero(mentions[:3].any(axis=0)))) / n_categories, 2))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    { kind: 'case', org: "Urmia University of Medical Sciences (Iran)", year: 2017, question: "Why do nurses develop an intention to leave bedside nursing?", whatTheyDid: "The researchers interviewed 21 nurses using semi-structured interviews and analysed the data with the constant comparative method of Corbin and Strauss, building categories from the nurses' accounts.", outcome: "Participants named the social image of nursing and the culture and structure of the bedside as the two main contextual factors behind leaving.", sourceTitle: "A grounded theory study of the intention of nurses to leave the profession (PMC)", sourceUrl: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5479374" },
    
    {
      kind: 'typical',
      question: 'How do new managers in our company decide when to step in on a struggling team member?',
      whatTheyDid: 'A researcher interviews six managers and codes each interview right away. Early codes point to "waiting for proof" as a key idea, so the next interviews ask about proof. After 14 interviews no new categories appear. The write-up explains the main routes managers take, and the team turns them into a short guide.',
    },
  ],
  repos: [
    { fullName: 'lknelson/computational-grounded-theory', role: 'implements', note: 'Code that reproduces the pattern-detection and refinement steps of computational grounded theory.' },
    { fullName: 'zw-zhtlab/GTFlow', role: 'implements', note: 'A workspace with open, axial and selective coding, negative cases and saturation metrics.' },
  ],
  sandbox: {
    prep: [
      'Date and number every interview so you can code them in order.',
      'Keep a memo file next to the transcripts from the start.',
      'Anonymise names and details in the transcripts.',
    ],
    sliderHelp: {
      interviews: { meaning: 'How many interviews you hold before you stop.', fromData: 'Count the interviews or sets of notes already in your file.' },
      categories: { meaning: 'How many separate categories the data really holds.', fromData: 'Count the categories in your current list of grouped codes.' },
      mention: { meaning: 'How often one interview brings up a given category.', fromData: 'For one category, count the interviews that mention it and divide by all interviews.' },
      noise: { meaning: 'How much answers differ between interviews with no clear pattern.', fromData: 'Count the interviews that fit none of your current categories; divide by all interviews.' },
    },
    kind: 'grounded-theory', mode: 'illustrative', headline: 'gain',
    params: [
      slider('interviews', 'Interviews carried out', 3, 20, 1, 8),
      slider('categories', 'Categories hidden in the data', 4, 12, 1, 8),
      slider('mention', 'Chance an interview mentions a category', 0.1, 0.6, 0.1, 0.3),
      { ...noiseSlider(0.5), label: 'How much answers vary between interviews' },
    ],
    labels: gainLabels('Fixed after 3 interviews', 'Constant comparison'),
    // Illustrative: coverage after three interviews is counted on the simulated data; the benefit of continuing is a made-up weight.
    compute: groundedRun,
  },
};
export default detail;
