import type { MethodDetail } from '../../types';
import { gainLabels, gainRules, nerRun, slider, textSliders } from '../sim';

const detail: MethodDetail = {
  id: 'ner',
  analogy: 'Think of reading a news story with a highlighter: yellow for people, blue for companies, green for places and pink for dates. Named entity recognition is a program that does the highlighting for you, using the words around each name to decide what kind of name it is.',
  formula: {
    latex: '\\sym{F}{F_1} = \\frac{2 \\, \\sym{P}{P} \\, \\sym{R}{R}}{P + R}, \\qquad P = \\frac{\\text{correct names found}}{\\text{names found}}, \\quad R = \\frac{\\text{correct names found}}{\\text{names that exist}}',
    symbols: {
      F: 'One score for how good the tagger is, from 0 to 1',
      P: 'Precision: of the names the tagger marked, the share that were right',
      R: 'Recall: of the names in the text, the share the tagger found',
    },
    substituted: (o) => `\\text{list lookup} = ${o.values.baseline.toFixed(0)}\\%`,
  },
  howToUse: {
    inputs: ['Free text such as articles, emails or contracts', 'A list of the kinds of names you care about, such as person, company, place and date', 'A pre-trained tagger for your language, or labelled examples to train your own'],
    steps: [
      'Load a pre-trained tagger and run it over each text. It returns each name, its kind and where it sits in the text.',
      'Check a sample by hand: count names it missed and names it got wrong, and compute precision and recall.',
      'Clean the output, for example by merging "Acme Ltd" and "Acme Limited" into one company.',
      'Count or link the names, such as how often each company is mentioned, and use that in your analysis.',
    ],
  },
  keyMetrics: [
    { name: 'Precision', range: '0 to 1', meaning: 'Of the names the tagger marked, how many were right. Low precision means a lot of false alarms.' },
    { name: 'Recall', range: '0 to 1', meaning: 'Of the names that are really in the text, how many it found. Low recall means it misses names.' },
    { name: 'F1 score', range: '0 to 1', meaning: 'One number that balances precision and recall.' },
  ],
  benefits: [
    'It turns free text into a table of names you can count and filter.',
    'Good pre-trained taggers exist for many languages, so you often need no training.',
    'It finds names you did not list in advance, unlike a lookup list.',
  ],
  interpretingResults: {
    rules: gainRules('the tagger finds far more of the right names than a lookup list', 'a lookup list already finds about as many names, so a tagger may not be worth the effort', 10),
    answerTheQuestion: 'The tagger tells you which people, companies, places and dates are mentioned and where. Check precision and recall on a sample before you trust the counts.',
    nextAction: 'Label 100 sentences by hand, measure precision and recall, and decide whether the tagger is good enough or needs training on your own texts.',
  },
  fitsWhen: [
    'You need a table of names you can count and filter.',
    'A pre-trained tagger exists for your language, so you need no training.',
    'You want names you did not list in advance.',
  ],
  assumptions: [
    { text: 'Your texts look like what the tagger learned from: product codes, slang and industry terms do worse.' },
    { text: 'Spelling variants of a name are merged before you count them.' },
    { text: 'Check a sample of about 100 texts by hand, and use at least that many.' },
    { text: 'Names of private people are personal data and need the same care as any other.' },
    { text: 'Few rows are blank, since an empty text adds nothing.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'llm-annotation', pickWhen: 'When your kinds of names are unusual and a pre-trained tagger misses them.' },
    { id: 'tf-idf', pickWhen: 'When you only need which words matter, not who or what they name.' },
  ],
  watchOutFor: [
    'Pre-trained taggers do worse on text unlike what they learned from, such as product codes, slang or industry terms.',
    'The same name can mean different things: "Apple" can be a company or a fruit.',
    'Spelling variants of a name are counted separately until you merge them.',
    'Names of private people in text are personal data. Handle them as you would any personal data.',
  ],
  python: {
    snippet: `import spacy

nlp = spacy.load("en_core_web_sm")   # download once: python -m spacy download en_core_web_sm
texts = [
    "Maria Lopez joined Acme Corp in Berlin in March 2024.",
    "The delivery from Globex to Hanoi arrived on Friday.",
]
for doc in nlp.pipe(texts):
    for ent in doc.ents:
        print(ent.text, "->", ent.label_)
`,
    packages: ['spacy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which companies do our customers mention when they say why they left?',
      whatTheyDid: 'An analyst runs a pre-trained tagger over 10,000 cancellation notes and keeps the "organisation" names. They merge spelling variants, count mentions and find that three competitors account for most of them. The sales team then writes a comparison sheet for those three.',
    },
  ],
  repos: [
    { fullName: 'explosion/spaCy', role: 'implements', module: 'spacy (Doc.ents)' },
    { fullName: 'flairNLP/flair', role: 'implements', module: 'flair.models.SequenceTagger' },
    { fullName: 'huggingface/transformers', role: 'implements', module: 'transformers.pipelines.token_classification' },
  ],
  sandbox: {
    prep: [
      'Keep the original capitalisation, since it helps the tagger.',
      'Remove blank rows and private details you should not process.',
      'Split very long texts into paragraphs.',
    ],
    sliderHelp: {
      ambiguity: { meaning: 'Share of names in your texts that your lookup list does not contain.', fromData: 'Read 50 sentences from your text column; count names missing from your list; divide by names found.' },
      classes: { meaning: 'How many kinds of names you ask the tagger to find.', fromData: 'Count the kinds of names on your list, such as person, company, place and date.' },
      noise: { meaning: 'How much slang, typos and odd spelling the texts hold.', fromData: 'Read 50 rows of your text column; count those with slang or misspelt names.' },
    },
    kind: 'ner', mode: 'illustrative', headline: 'gain',
    params: [
      ...textSliders('Share of names missing from your lookup list', 'Messy spelling and slang').slice(0, 2),
      slider('classes', 'Kinds of names to find', 2, 8, 1, 4),
      textSliders('', 'Messy spelling and slang')[3],
    ],
    labels: gainLabels('Lookup list', 'NER model'),
    // Illustrative: the lookup list's accuracy is exact on the simulated texts; the NER score is a made-up weight, not a trained tagger.
    compute: nerRun,
  },
};
export default detail;
