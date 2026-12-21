import type { MethodDetail } from '../../types';
import { gainLabels, gainRules, llmRun, slider, textSliders } from '../sim';

const detail: MethodDetail = {
  id: 'llm-annotation',
  analogy: 'Hiring twenty people to label thousands of comments takes weeks. Instead, ask a language model to do the first pass, like a fast junior assistant, and have a person check a sample. If the checks show the assistant agrees with people, you keep its labels. If not, you fix the instructions and try again.',
  formula: {
    latex: '\\sym{a}{\\text{agreement}} = \\frac{\\sym{m}{m}}{\\sym{n}{n}}, \\qquad \\sym{k}{\\kappa} = \\frac{a - p_e}{1 - p_e}',
    symbols: {
      a: 'The share of checked texts where the model\'s label matches the person\'s label',
      m: 'The number of checked texts where they match',
      n: 'The number of texts a person checked',
      k: 'Cohen\'s kappa, which adjusts agreement for what chance would give; p_e is that chance agreement',
    },
    substituted: (o) => `\\text{category words} = ${o.values.baseline.toFixed(0)}\\%`,
  },
  howToUse: {
    inputs: ['The texts to label', 'A written guide for each label, with a definition and two or three examples', 'A sample of texts labelled by a person, to check the model against'],
    steps: [
      'Write the labelling guide as if for a new colleague: what each label means and how to treat unclear cases.',
      'Ask the model to label a small batch, with a fixed temperature, and compare with a person\'s labels on the same batch.',
      'Improve the guide where they disagree, repeat until agreement is good enough, then label the full set.',
      'Keep checking a random sample as you go, and send low-confidence or odd texts to a person.',
    ],
  },
  keyMetrics: [
    { name: 'Agreement with a person', range: '0 to 100%', meaning: 'How often the model\'s label matches a person\'s label on the checked sample.' },
    { name: 'Kappa', range: '0 to 1', meaning: 'Agreement corrected for chance. Compare it with how well two people agree with each other.' },
    { name: 'Cost per 1,000 labels', range: 'money', meaning: 'What the labels cost, compared with human labelling.' },
  ],
  benefits: [
    'It labels thousands of texts in hours at a small cost.',
    'You can change the label guide and re-run the whole set.',
    'Labels from the model can train a small, cheap classifier for later use.',
  ],
  interpretingResults: {
    rules: gainRules('model labels checked by a person are far more accurate than matching on category words', 'matching on category words is already about as accurate, so model labels add little here', 10),
    answerTheQuestion: 'If the model agrees with careful human labels as well as people agree with each other, its labels can be used for counts and charts, with a note on the check you ran.',
    nextAction: 'Report the agreement figure beside every result, and re-check a fresh sample every time you change the model or the guide.',
  },
  fitsWhen: [
    'You have thousands of texts and little time to label them by hand.',
    'You may change the label guide and re-run the whole set.',
    'You want labels to train a small, cheap classifier later.',
  ],
  assumptions: [
    { text: 'A person labels a random sample of at least about 100 texts, to check the model against.' },
    { text: 'You write a labelling guide with a definition and two or three examples per label.' },
    { text: 'You record the model version and the instructions, since results change when either does.' },
    { text: 'Your data rules allow sending the texts to an outside service.' },
    { text: 'Few rows are blank, since an empty text adds nothing.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'setfit', pickWhen: 'When you want a small model you run yourself, trained on labels you checked.' },
    { id: 'zero-shot-classification', pickWhen: 'When you want no outside service and no prompts, and a rough first split is enough.' },
  ],
  watchOutFor: [
    'Models can be confidently wrong, and wrong in the same direction for many texts. A sample check is not optional.',
    'Results can change when the model version or the instructions change, so record both.',
    'Texts sent to an outside service may contain private data. Check your rules first.',
    'Agreement on easy texts says little about the hard ones. Check the unclear cases on purpose.',
  ],
  python: {
    snippet: `import anthropic

client = anthropic.Anthropic()               # reads ANTHROPIC_API_KEY from the environment
guide = "Label the comment as one of: delivery, price, app, other. Reply with the label only."
comments = ["Parcel still not here after two weeks", "App crashes on start", "Way too expensive for what it is"]
for text in comments:
    reply = client.messages.create(
        model="claude-haiku-5-5", max_tokens=5, temperature=0,
        system=guide, messages=[{"role": "user", "content": text}],
    )
    print(text, "->", reply.content[0].text.strip())
`,
    packages: ['anthropic'],
  },
  realWorldExamples: [
    { kind: 'case', org: "University of Zurich", year: 2023, question: "Can ChatGPT label tweets and news articles as well as paid crowd-workers?", whatTheyDid: "The researchers had ChatGPT annotate four samples of tweets and news articles (6,183 texts in all) for relevance, stance, topic and frame detection, and compared its labels with crowd-workers and trained annotators.", outcome: "Zero-shot ChatGPT accuracy exceeded crowd-workers by about 25 percentage points on average, at about a thirtieth of the per-annotation cost.", sourceTitle: "ChatGPT Outperforms Crowd-Workers for Text-Annotation Tasks (arXiv)", sourceUrl: "https://arxiv.org/abs/2303.15056" },
    
    {
      kind: 'typical',
      question: 'We have 12,000 open-ended survey answers and one week. How do we code them by theme?',
      whatTheyDid: 'An analyst writes a one-page guide with six labels and labels 200 answers by hand. A language model labels the same 200 and agrees on 88%. After rewording two unclear labels, agreement reaches 93%, so the model labels the rest and the analyst re-checks 100 random answers.',
    },
  ],
  repos: [],
  keyPaper: { title: 'ChatGPT Outperforms Crowd-Workers for Text-Annotation Tasks', authors: 'Fabrizio Gilardi et al.', year: 2023, url: 'https://arxiv.org/abs/2303.15056' },
  sandbox: {
    prep: [
      'Remove blank rows and private details you may not send out.',
      'Write a labelling guide with a definition and examples for each label.',
      'Label a random sample of about 100 texts by hand.',
    ],
    sliderHelp: {
      checked: { meaning: 'How many model labels a person reviews and corrects.', fromData: 'Count the rows in your sample that a person labelled or corrected by hand.' },
      noise: { meaning: 'How unclear your written labelling guide is for borderline texts.', fromData: 'Have two people label 50 rows of your text column; count their disagreements.' },
    },
    kind: 'llm-annotation', mode: 'illustrative', headline: 'gain',
    params: [
      ...textSliders('Share of texts that use none of the category words', 'Vague labelling guide').slice(0, 2),
      slider('checked', 'Texts a person checks and fixes', 0, 50, 10, 20),
      textSliders('', 'Vague labelling guide')[3],
    ],
    labels: gainLabels('Category words', 'LLM labels, then checked'),
    // Illustrative: the category-word rule's accuracy is exact on the simulated texts; the model-plus-check score is a made-up weight. No model is called.
    compute: llmRun,
  },
};
export default detail;
