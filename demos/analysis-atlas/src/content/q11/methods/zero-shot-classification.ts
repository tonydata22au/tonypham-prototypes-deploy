import type { MethodDetail } from '../../types';
import { gainLabels, gainRules, textSliders, zeroShotRun } from '../sim';

const detail: MethodDetail = {
  id: 'zero-shot-classification',
  analogy: 'Hand a smart new colleague a pile of customer emails and say: "Sort these into delivery, price or app problems." They have never seen your data, but they understand the words. The method does the same, by asking a language model, for each category: "Does this text imply that this label fits?"',
  formula: {
    latex: '\\sym{p}{p}(c \\mid \\text{text}) = \\frac{e^{\\sym{z}{z_c}}}{\\sum_{j=1}^{\\sym{K}{K}} e^{z_j}}',
    symbols: {
      p: 'The chance that the text belongs to category c',
      z: 'The model\'s entailment score for the pair "text, This text is about c"',
      K: 'The number of categories you named',
    },
    substituted: (o) => `\\text{category words} = ${o.values.baseline.toFixed(0)}\\%`,
  },
  howToUse: {
    inputs: ['The texts you want to sort', 'A list of category names written in plain words', 'A pre-trained language-inference model, which the library downloads'],
    steps: [
      'Write each category as a short, clear phrase, such as "a delivery problem" or "a price complaint".',
      'For each text, ask the model how well each category fits and take the one with the highest score.',
      'Check the result on 100 texts you label by hand and compute accuracy. Read the mistakes.',
      'Reword the category names to fix the confusions, or move to SetFit when you can label a few examples.',
    ],
  },
  keyMetrics: [
    { name: 'Accuracy on a hand-labelled sample', range: '0 to 100%', meaning: 'How often the top category matches a person\'s label.' },
    { name: 'Score of the top category', range: '0 to 1', meaning: 'How sure the model is. Low scores point to texts that fit no category well.' },
    { name: 'Share of texts with a low top score', range: '0 to 100%', meaning: 'Texts you may want to send to a person.' },
  ],
  benefits: [
    'It needs no labelled examples, so you can start the same day.',
    'You can add or reword categories at any time and re-run it.',
    'It is a quick way to test whether a set of categories makes sense.',
  ],
  interpretingResults: {
    rules: gainRules('the zero-shot classifier sorts texts far better than matching on category words', 'matching on category words already sorts these texts about as well, so the classifier adds little', 10),
    answerTheQuestion: 'Each text gets the category the model finds most fitting. The share in each category is a first estimate, not a final count, until you have checked a sample.',
    nextAction: 'Label 100 texts yourself, measure accuracy, and keep the low-score texts for a person to read.',
  },
  fitsWhen: [
    'You have no labelled examples and want to start today.',
    'You may reword or add categories and re-run.',
    'You want a quick test of whether your categories make sense.',
  ],
  assumptions: [
    { text: 'Category names are clear, short phrases that do not overlap, as "price" and "value" do.' },
    { text: 'Check the result on about 100 texts labelled by hand, and use at least that many.' },
    { text: 'Your text is mostly general language: industry words and abbreviations may be missed.' },
    { text: 'Few rows are blank, since an empty text adds nothing.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'setfit', pickWhen: 'When you can label 8 to 16 examples per category and want higher accuracy.' },
    { id: 'llm-annotation', pickWhen: 'When you can write a labelling guide and have a person check a sample.' },
  ],
  watchOutFor: [
    'Wording matters. Small changes to a category name can change the results.',
    'It is slower and less accurate than a model trained on your own labels. Treat it as a start.',
    'Categories that overlap, such as "price" and "value", confuse it.',
    'It is trained mostly on general text, so it can miss industry words and abbreviations.',
  ],
  python: {
    snippet: `from transformers import pipeline

classifier = pipeline("zero-shot-classification", model="facebook/bart-large-mnli")
texts = ["My parcel still has not arrived after two weeks", "The app crashes every time I open it"]
labels = ["delivery problem", "price complaint", "app problem"]
for text in texts:
    out = classifier(text, candidate_labels=labels)
    print(text, "->", out["labels"][0], round(out["scores"][0], 2))
`,
    packages: ['transformers', 'torch'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'We got 8,000 survey comments this week. How many are about our new pricing page?',
      whatTheyDid: 'An analyst names five categories in plain words and runs a zero-shot classifier over all comments. They read 100 of them to check, find 82 right, and reword two categories to fix most mistakes. The pricing share becomes the first figure in that week\'s update.',
    },
  ],
  repos: [
    { fullName: 'huggingface/transformers', role: 'implements', module: 'transformers.pipeline("zero-shot-classification")' },
    { fullName: 'davidberenstein1957/classy-classification', role: 'implements', module: 'classy_classification.ClassyClassifier', note: 'Zero-shot or few-shot classification as a spaCy component.' },
  ],
  keyPaper: { title: 'Benchmarking Zero-shot Text Classification: Datasets, Evaluation and Entailment Approach', authors: 'Wenpeng Yin et al.', year: 2019, url: 'https://arxiv.org/abs/1909.00161' },
  sandbox: {
    prep: [
      'Remove blank rows and duplicate texts.',
      'Write each category as a short phrase in plain words.',
      'Label about 100 texts by hand for checking.',
    ],
    sliderHelp: {
      noise: { meaning: 'How many texts use industry terms, abbreviations or slang.', fromData: 'Read 50 rows of your text column; count those with jargon or abbreviations.' },
    },
    kind: 'zero-shot-classification', mode: 'illustrative', headline: 'gain',
    params: textSliders('Share of texts that use none of the category words', 'Industry words and slang'),
    labels: gainLabels('Category words', 'Zero-shot classifier'),
    // Illustrative: the category-word rule's accuracy is exact on the simulated texts; the zero-shot score is a made-up weight, not a real model.
    compute: zeroShotRun,
  },
};
export default detail;
