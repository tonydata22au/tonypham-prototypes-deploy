import type { MethodDetail } from '../../types';
import { gainLabels, gainRules, setfitRun, slider, textSliders } from '../sim';

const detail: MethodDetail = {
  id: 'setfit',
  analogy: 'Teaching a new hire to sort mail from just eight examples per pile would be hard, unless they already read well. SetFit starts with a model that already knows what sentences mean, shows it a few pairs ("these two belong together, these two do not"), then adds a small sorter on top.',
  formula: {
    latex: '\\sym{L}{L} = \\bigl( \\sym{s}{\\cos(\\mathbf{u}, \\mathbf{v})} - \\sym{y}{y} \\bigr)^2',
    symbols: {
      L: 'The loss on one pair of texts, which training tries to make small',
      s: 'The cosine similarity of the two texts\' embeddings, from -1 to 1',
      y: 'The target: 1 if both texts have the same label, 0 if they differ',
    },
    substituted: (o) => `\\text{category words} = ${o.values.baseline.toFixed(0)}\\%`,
  },
  howToUse: {
    inputs: ['A handful of labelled texts per category, about 8 to 16', 'A pre-trained sentence-embedding model', 'A separate set of labelled texts to test on, so you can see how well it works'],
    steps: [
      'Label 8 to 16 texts for each category, and keep a separate test set of labelled texts.',
      'Build pairs of texts from your labelled set: same category (similar) and different category (not similar).',
      'Fine-tune the embedding model on those pairs, then train a small classifier on the new embeddings.',
      'Score the test set, read the mistakes and add a few labels for the categories it confuses.',
    ],
  },
  keyMetrics: [
    { name: 'Accuracy on the test set', range: '0 to 100%', meaning: 'The share of test texts given the right category.' },
    { name: 'Labels per category', range: '1 or more', meaning: 'How many examples you used. Accuracy rises quickly at first, then flattens.' },
    { name: 'Per-category recall', range: '0 to 100%', meaning: 'How many texts of each category it finds. A weak category needs more examples.' },
  ],
  benefits: [
    'It reaches useful accuracy from a few labels, so labelling takes an afternoon.',
    'It uses a small model that is cheap to train and run.',
    'It needs no hand-written prompts.',
  ],
  interpretingResults: {
    rules: gainRules('SetFit sorts texts far better than matching on category words', 'matching on category words already sorts these texts about as well, so SetFit adds little', 10),
    answerTheQuestion: 'If accuracy on the test set is good enough for your use, you can sort the rest of your texts by category without labelling them all.',
    nextAction: 'Look at the texts it gets wrong, add a few examples of each, retrain and check the test score again.',
  },
  fitsWhen: [
    'You can label only a few texts for each category.',
    'You want a small, cheap model rather than a large one.',
    'You prefer not to write prompts.',
  ],
  assumptions: [
    { text: 'Label at least 8 texts for each category; 8 to 16 is the usual range.', check: 'min-rows-per-group' },
    { text: 'A separate labelled test set exists, or the score looks too high.' },
    { text: 'Categories have clear one-line definitions and do not overlap.' },
    { text: 'No text appears twice, so training texts do not leak into the test set.', check: 'no-duplicates' },
  ],
  alternatives: [
    { id: 'zero-shot-classification', pickWhen: 'When you cannot label any examples and can name the categories in plain words.' },
    { id: 'llm-annotation', pickWhen: 'When you can check a sample and want labels for many categories quickly.' },
  ],
  watchOutFor: [
    'Eight examples are not enough if the categories are vague or overlap. Write a clear one-line definition for each category.',
    'The test set must be separate from the examples you train on, or the score is too high.',
    'Very rare categories are hard to learn from a handful of examples.',
    'Accuracy on your test set holds only for texts like it. Check again when the text changes.',
  ],
  python: {
    snippet: `from datasets import Dataset
from setfit import SetFitModel, Trainer, TrainingArguments

train = Dataset.from_dict({
    "text": ["parcel arrived late", "courier never came", "app keeps crashing", "cannot log in",
             "too expensive", "price went up again", "the app freezes", "delivery took weeks"],
    "label": [0, 0, 1, 1, 2, 2, 1, 0],
})
model = SetFitModel.from_pretrained("sentence-transformers/paraphrase-mpnet-base-v2")
trainer = Trainer(model=model, args=TrainingArguments(batch_size=8, num_epochs=1), train_dataset=train)
trainer.train()
print(model.predict(["the driver did not deliver", "login page is broken"]))   # 0 = delivery, 1 = app, 2 = price
`,
    packages: ['setfit', 'datasets'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Hugging Face',
      question: 'Can a text classifier be trained from only a few labelled examples, without hand-written prompts?',
      whatTheyDid: 'With research partners at Intel Labs and the UKP Lab, Hugging Face introduced SetFit, a framework for few-shot fine-tuning of sentence transformers. On the Customer Reviews sentiment dataset, with only 8 labelled examples per class, SetFit was competitive with fine-tuning a large model on the full training set of 3,000 examples.',
      outcome: 'On the RAFT few-shot benchmark, SetFit with a 355 million parameter model scored 71.3, ahead of GPT-3 at 62.7.',
      sourceTitle: 'SetFit: Efficient Few-Shot Learning Without Prompts',
      sourceUrl: 'https://huggingface.co/blog/setfit',
      year: 2022,
    },
  ],
  repos: [
    { fullName: 'huggingface/setfit', role: 'implements', module: 'setfit.SetFitModel, setfit.Trainer' },
  ],
  keyPaper: { title: 'Efficient Few-Shot Learning Without Prompts', authors: 'Lewis Tunstall et al.', year: 2022, url: 'https://arxiv.org/abs/2209.11055' },
  sandbox: {
    prep: [
      'Remove blank rows and duplicate texts.',
      'Write a one-line definition for each category.',
      'Set aside a test set of labelled texts before you train.',
    ],
    sliderHelp: {
      perClass: { meaning: 'How many labelled examples you give for each category.', fromData: 'Count the labelled rows for each value of your category column and take the smallest.' },
      noise: { meaning: 'How vague or overlapping your categories are.', fromData: 'Read 50 rows of your text column; count those two people would put in different categories.' },
    },
    kind: 'setfit', mode: 'illustrative', headline: 'gain',
    params: [
      ...textSliders('Share of texts that use none of the category words', 'Vague or overlapping categories').slice(0, 2),
      slider('perClass', 'Labelled examples per category', 2, 20, 2, 8),
      textSliders('', 'Vague or overlapping categories')[3],
    ],
    labels: gainLabels('Category words', 'SetFit'),
    // Illustrative: the category-word rule's accuracy is exact on the simulated texts; the SetFit score is a made-up weight, not a trained model.
    compute: setfitRun,
  },
};
export default detail;
