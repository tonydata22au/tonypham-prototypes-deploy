import type { MethodDetail } from '../../types';
import { absaRun, gainLabels, gainRules, slider, textSliders } from '../sim';

const detail: MethodDetail = {
  id: 'aspect-based-sentiment',
  analogy: 'A review that says "great food, slow service" is neither good nor bad overall. A single score of "neutral" hides both facts. Aspect-based sentiment is like marking each part of the review with its own thumbs up or thumbs down: food gets up, service gets down.',
  formula: {
    latex: '\\sym{S}{S_a} = \\frac{\\sym{pos}{n_a^{+}} - \\sym{neg}{n_a^{-}}}{\\sym{n}{n_a}}',
    symbols: {
      S: 'The net sentiment score for aspect a, from -1 (all negative) to +1 (all positive)',
      pos: 'The number of mentions of aspect a that are positive',
      neg: 'The number of mentions of aspect a that are negative',
      n: 'The total number of mentions of aspect a',
    },
    substituted: (o) => `\\text{one score per review} = ${o.values.baseline.toFixed(0)}\\%`,
  },
  howToUse: {
    inputs: ['Reviews or comments, one per row', 'A list of aspects you care about, such as price, delivery, support and quality', 'A model that can score the feeling toward one named aspect in a sentence'],
    steps: [
      'List the aspects. Either write them yourself or let a model find the most-mentioned ones.',
      'For each review, find the parts that talk about each aspect and score the feeling in each part as positive, neutral or negative.',
      'Add up the scores per aspect to get the net sentiment, and check the numbers on a sample of 100 reviews read by hand.',
      'Rank aspects by how negative they are and how many people mention them. Fix the ones that are both common and negative.',
    ],
  },
  keyMetrics: [
    { name: 'Net sentiment per aspect', range: '-1 to +1', meaning: 'Negative means mentions of that aspect are mostly unhappy, positive means mostly happy.' },
    { name: 'Mention count per aspect', range: '0 or more', meaning: 'How often people talk about the aspect. A negative aspect nobody mentions matters less.' },
    { name: 'Agreement with hand labels', range: '0 to 100%', meaning: 'The share of a hand-checked sample where the model agrees with a person.' },
  ],
  benefits: [
    'It tells you what to fix, not just that people are unhappy.',
    'It stops a good aspect and a bad aspect in one review from cancelling out.',
    'The result is easy to chart: one bar per aspect.',
  ],
  interpretingResults: {
    rules: gainRules('scoring each aspect separately reads the reviews far better than one score per review', 'one score per review already reads these reviews about as well, so aspect scores add little here', 10),
    answerTheQuestion: 'For each part of your product you see how people feel and how many of them mention it. The most negative, most mentioned aspect is the one to fix first.',
    nextAction: 'Take the worst aspect, read 20 of its negative mentions to find the cause, and set a target for its net sentiment next quarter.',
  },
  fitsWhen: [
    'One review mixes good and bad parts, so a single score hides the cause.',
    'You must decide which part of the product to fix first.',
    'You want a result that charts as one bar per aspect.',
  ],
  assumptions: [
    { text: 'You have a list of aspects to score, such as price, delivery and support.' },
    { text: 'The model was trained on text like yours, so test it on your own reviews.' },
    { text: 'Aspects that overlap, such as delivery and courier, are grouped before you count.' },
    { text: 'Use at least about 100 reviews, and show the mention count beside each score.' },
    { text: 'Few rows are blank, since an empty review adds nothing.', check: 'few-missing' },
    { text: 'No review appears twice, because copies inflate the mention counts.', check: 'no-duplicates' },
  ],
  alternatives: [
    { id: 'llm-annotation', pickWhen: 'When you have no trained model and can label aspects with a prompt and a checked sample.' },
    { id: 'zero-shot-classification', pickWhen: 'When you only need to sort reviews into topics you name, without feeling scores.' },
  ],
  watchOutFor: [
    'Sarcasm and mixed wording are hard. "Oh great, another delay" can be scored as positive.',
    'Aspects can overlap, such as "delivery" and "courier". Decide how to group them before you count.',
    'A model trained on restaurant reviews may do badly on bank or software reviews. Test it on your own text.',
    'Few mentions give shaky scores. Show counts next to every score.',
  ],
  python: {
    snippet: `import aspect_based_sentiment_analysis as absa

nlp = absa.load()
text = "We loved the food, but the delivery was slow and the app kept crashing."
price, delivery = nlp(text, aspects=["food", "delivery"])
print(price.aspect, price.sentiment, price.scores)
print(delivery.aspect, delivery.sentiment, delivery.scores)
`,
    packages: ['aspect-based-sentiment-analysis'],
  },
  realWorldExamples: [
    { kind: 'case', org: "Patil, Bacha, Yamani, Sun and Kejriwal (academic researchers)", year: 2026, question: "Which parts of the dining experience (aspects) drive restaurant ratings across millions of reviews?", whatTheyDid: "The authors used ChatGPT on sampled restaurant reviews to identify key dining aspects, trained sentiment classifiers on human-labelled reviews, and applied them to 4.7 million reviews collected over 17 years from a major online platform.", outcome: "Regression analysis showed the machine-labelled aspects significantly explain variance in overall restaurant ratings across aspects, cuisines and regions.", sourceTitle: "Beyond the Star Rating: A Scalable Framework for Aspect-Based Sentiment Analysis Using LLMs and Text Classification (arXiv)", sourceUrl: "https://arxiv.org/abs/2602.21082" },
    
    {
      kind: 'typical',
      question: 'Reviews average 3.8 stars. Which part of the product is dragging this down?',
      whatTheyDid: 'An analyst scores the feeling toward price, delivery, support and quality in 30,000 reviews. Delivery is the only aspect with negative net sentiment and it is also the most mentioned. The team moves courier contracts to the top of the quarter\'s plan.',
    },
  ],
  repos: [
    { fullName: 'songyouwei/ABSA-PyTorch', role: 'implements', module: 'train.py (models such as bert_spc)' },
    { fullName: 'ScalaConsultants/Aspect-Based-Sentiment-Analysis', role: 'implements', module: 'aspect_based_sentiment_analysis.load' },
  ],
  sandbox: {
    prep: [
      'Remove blank rows and duplicate reviews.',
      'Keep one review per row, with its star rating if you have it.',
      'Write down the aspects you will score and what each covers.',
    ],
    sliderHelp: {
      ambiguity: { meaning: 'Share of reviews that praise one part and criticise another.', fromData: 'Read 50 rows of your review column; count those mixing good and bad; divide by 50.' },
      classes: { meaning: 'How many parts of the product you score separately.', fromData: 'Count the aspects on your list, such as price, delivery, support and quality.' },
      noise: { meaning: 'How much sarcasm and unclear wording the reviews hold.', fromData: 'Read 50 rows of your review column; count the sarcastic or unclear ones.' },
    },
    kind: 'aspect-based-sentiment', mode: 'illustrative', headline: 'gain',
    params: [
      ...textSliders('Share of reviews mixing good and bad', 'Sarcasm and unclear wording').slice(0, 2),
      slider('classes', 'Aspects to score', 1, 6, 1, 3),
      textSliders('', 'Sarcasm and unclear wording')[3],
    ],
    labels: gainLabels('One score per review', 'Aspect-based sentiment'),
    // Illustrative: the one-score rule's accuracy is exact on the simulated reviews; the aspect-based score is a made-up weight, not a trained model.
    compute: absaRun,
  },
};
export default detail;
