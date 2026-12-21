import type { MethodDetail, Outputs, Params, Rng, VerdictRule } from '../../types';
import { conditionalLogit } from '../../../lib/stats/rb6e';
import { barsChart } from '../../q02/sim';
import { slider, tex } from '../sim';

const PRICES = [20, 25, 30, 35, 40], OFFERS = 3, MID = 30;

/** Each person answers `tasks` choice tasks. A task shows 3 offers with a price ($20 to $40) and a feature (0 or 1); the person picks the offer with the highest utility = price weight x price + feature weight x feature + a Gumbel error (variance pi^2/6). */
function cbcRun(p: Params, rng: Rng): Outputs {
  const rows = Math.round(p.people) * Math.round(p.tasks), bp = -p.price / 10, bf = p.feature;
  const x: number[][][] = [], choice: number[] = [];
  for (let t = 0; t < rows; t++) {
    const offers = Array.from({ length: OFFERS }, () => [PRICES[Math.min(PRICES.length - 1, Math.floor(rng.next() * PRICES.length))] - MID, rng.next() < 0.5 ? 1 : 0]);
    const u = offers.map((o) => bp * o[0] + bf * o[1] - Math.log(-Math.log(Math.min(1 - 1e-12, Math.max(1e-12, rng.next())))));
    x.push(offers); choice.push(u.indexOf(Math.max(...u)));
  }
  const f = conditionalLogit(x, choice), [bP, bF] = f.coef, [sP, sF] = f.se;
  const priceOk = sP > 0 && bP < -2 * sP ? 1 : 0, wtp = bP < -1e-9 ? -bF / bP : 0, trueWtp = p.feature / (p.price / 10);
  const zFeat = sF > 0 ? bF / sF : 0;
  return { values: { wtp, trueWtp, bPrice: bP, bFeat: bF, sePrice: sP, seFeat: sF, zFeat, priceOk, rows },
    chart: barsChart([['True value of the feature ($)', trueWtp], ['Estimated from the choices ($)', wtp]]) };
}

const rules: VerdictRule[] = [
  { when: 'as a rule of thumb, the price weight is not at least 2 standard errors below zero', metric: 'priceOk', op: 'lt', value: 1,
    means: 'People barely react to price in these choices, so the dollar value of a feature is unreliable. Add more tasks or price levels that differ more.' },
  { when: 'as a rule of thumb, the feature weight is 2 or more standard errors from zero', metric: 'zFeat', op: 'abs-gte', value: 2,
    means: 'People clearly trade this feature against price. The dollar figure is what they say they would pay, not what they will do.' },
  { when: 'as a rule of thumb, the feature weight is within 2 standard errors of zero', metric: 'zFeat', op: 'abs-lt', value: 2,
    means: 'The choices show no clear value for this feature at this sample size. Treat the dollar figure as noise.' },
];

const detail: MethodDetail = {
  id: 'choice-based-conjoint',
  analogy: 'Show a shopper three boxes of cereal that differ in price and in one feature, and ask which she would buy. Do that many times. How often she trades a higher price for the feature tells you what the feature is worth to her.',
  formula: {
    latex: '\\sym{P}{P_j} = \\dfrac{e^{U_j}}{\\sum_k e^{U_k}},\\quad U_j = \\sym{bp}{\\beta_{\\text{price}}}\\,\\text{price}_j + \\sym{bf}{\\beta_{\\text{feat}}}\\,\\text{feat}_j + \\varepsilon_j,\\quad \\operatorname{Var}(\\varepsilon_j) = \\fixed{gumbelVar}{\\pi^2/6},\\quad \\sym{W}{\\text{WTP}} = -\\dfrac{\\beta_{\\text{feat}}}{\\beta_{\\text{price}}}',
    symbols: {
      P: 'The chance that a person picks offer j out of the offers on screen',
      bp: 'The price weight: how much the appeal of an offer falls per extra dollar. It is negative when higher prices put people off',
      bf: 'The feature weight: how much the appeal of an offer rises when it has the feature',
      W: 'Willingness to pay: the extra price at which the feature just cancels out, in dollars. It is an estimate of what people say, not what they will do',
    },
    substituted: (o) => `\\text{WTP} = -\\dfrac{${tex(o.values.bFeat)}}{${tex(o.values.bPrice, 3)}} = ${tex(o.values.wtp, 1)}`,
  },
  howToUse: {
    inputs: ['One row per choice task answered by one person: the price and features of each offer shown, and which offer was chosen', 'As a rough guide, at least 300 rows (choice tasks) in total', 'Offers whose prices and features were varied on purpose, not offers that always change together'],
    steps: [
      'Show each person several tasks, each with 3 offers that differ in price and features. Record the offer chosen.',
      'Fit the choice model (a conditional logit): it finds the weights that make the chosen offers most likely.',
      'Read the price weight and each feature weight with their standard errors. A feature weight divided by minus the price weight is the willingness to pay in dollars.',
      'Check the result on tasks you kept back, then use it to compare offers. Remember the figures come from a survey, not from real purchases.',
    ],
  },
  keyMetrics: [
    { name: 'Price weight (per $1)', range: 'Negative when higher prices put people off', meaning: 'How much the appeal of an offer drops per extra dollar. Weights only compare within one fitted model, because the size of the random error is fixed by convention.' },
    { name: 'Feature weight', range: 'Any number; 0 = no value', meaning: 'How much the appeal of an offer rises with the feature. A weight within 2 standard errors of zero is, as a rule of thumb, not clear.' },
    { name: 'Willingness to pay ($)', range: 'Any number in dollars', meaning: 'The feature weight divided by minus the price weight. It says what people claim in a survey, so check it against real sales before pricing on it.' },
  ],
  benefits: [
    'Mimics a real shopping choice, so people answer more like they buy than when you ask "how much would you pay?".',
    'Turns choices into dollar values for each feature, which a pricing team can compare.',
    'Lets you test offers that do not exist yet, before you build them.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Yes, customers trade the feature against price when its weight is clearly away from zero and the price weight is clearly negative. The dollar value is an estimate of what people say they would pay, not what they will do.',
    nextAction: 'Report the willingness to pay with its range, then check it against real sales or a pricing test before you change a price. If people differ a lot, fit a model with a weight that varies by person.',
  },
  fitsWhen: ['You want to know what customers will trade between price and features, in dollars.', 'You can show each person several sets of offers and record which one they pick.', 'You are pricing a product or feature that is new or not sold yet.'],
  assumptions: [
    { text: 'As a rough guide, you have at least 300 choice tasks in total (one row = one task answered by one person), so the weights have something to learn from.' },
    { text: 'Each person picks the offer with the highest appeal, and the random part of the choice is the same for everyone.' },
    { text: 'Offers vary on purpose: prices and features are not locked together, so the model can tell them apart.' },
    { text: 'Choices are about offers you could really sell, so survey answers carry over to the market.' },
  ],
  alternatives: [
    { id: 'logistic-regression', pickWhen: 'When each row is one yes/no answer about a single offer, not a pick among several offers.' },
    { id: 'monte-carlo-simulation', pickWhen: 'When you already have the weights and want to test many price plans under uncertainty.' },
  ],
  fixedConstants: [
    {
      key: 'gumbelVar',
      value: 'π²/6 ≈ 1.64',
      kind: 'math',
      promise: 'See why choice-model weights only compare within one model.',
      whatItIs: 'The multinomial logit model adds a random error to each offer. That error follows a Gumbel curve, and with the usual scale of 1 its variance is π²/6, about 1.64. The size of the error and the size of the weights trade off against each other, so the model fixes the error and reads the weights relative to it.',
      appliesWhen: ['Do people pick one offer from several?', 'Do you compare weights from two different fitted models?', 'Do you compare weights across studies that used different designs?'],
      example: 'A price weight of -0.06 per dollar in one study and -0.12 in another do not show that people in the second study care twice as much. The error scale may differ. Ratios such as willingness to pay do not depend on the scale.',
      takeaway: 'Compare ratios (dollars, shares of choices), not raw weights, across models.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Gumbel_distribution',
    },
  ],
  cues: { tool: 'In R, the cbcTools package designs the choice tasks and simulates choices; fit the weights with a conditional logit such as statsmodels ConditionalLogit in Python.' },
  watchOutFor: [
    'Willingness to pay from a stated-choice survey is an estimate of what people say, not what they will do. People can overstate it when nothing is at stake.',
    'The dollar figure is a ratio of two weights. When the price weight is close to zero the ratio blows up, so always check the price weight first.',
    'Offers that always change together, such as a pricier product that always has the feature, cannot be told apart.',
    'This page uses one weight for everyone. Real tastes differ between people, which is why practitioners also use mixed logit.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.discrete.conditional_models import ConditionalLogit

rng = np.random.default_rng(42)
n_tasks, n_offers = 800, 3
price = rng.choice([20, 25, 30, 35, 40], size=(n_tasks, n_offers)).astype(float)
feat = rng.integers(0, 2, size=(n_tasks, n_offers)).astype(float)
# Utility = price weight x price + feature weight x feature + Gumbel error (variance pi^2/6)
u = -0.06 * price + 0.9 * feat + rng.gumbel(size=(n_tasks, n_offers))
chosen = u.argmax(axis=1)

x = np.column_stack([(price - 30).ravel(), feat.ravel()])
y = (np.arange(n_offers)[None, :] == chosen[:, None]).ravel().astype(int)
fit = ConditionalLogit(y, x, groups=np.repeat(np.arange(n_tasks), n_offers)).fit(disp=0)

b_price, b_feat = fit.params
print("price weight per $1:", round(b_price, 3), "feature weight:", round(b_feat, 3))
print("willingness to pay for the feature ($):", round(-b_feat / b_price, 1))
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How much extra will customers pay for a longer battery life on a new phone?',
      whatTheyDid: 'A product team shows 600 people eight tasks each, with three phones that differ in price and battery life. They fit a conditional logit, divide the battery weight by minus the price weight to get dollars, and check it against a price test before launch.',
    },
    {
      kind: 'typical',
      question: 'Which subscription plan mix should we offer?',
      whatTheyDid: 'A software firm asks trial users to pick among three plan bundles that differ in price and in two features. The fitted weights show which feature customers trade price for, and the firm drops the plan option nobody picks.',
    },
  ],
  repos: [
    { fullName: 'jhelvy/cbcTools', role: 'implements', note: 'R package to design choice-based conjoint surveys, simulate choices and assess power.' },
    { fullName: 'pymc-labs/pymc-marketing', role: 'implements', module: 'pymc_marketing.customer_choice.mnl_logit' },
  ],
  sandbox: {
    prep: ['Put each offer shown on its own line with its price and features, and mark the one chosen.', 'Keep one row per choice task answered by one person.', 'Hold some tasks back to check the fit.'],
    kind: 'conjoint', mode: 'real', headline: 'wtp',
    params: [
      slider('people', 'People answering', 20, 400, 10, 100, 'How many people answered the choice tasks.', 'Count the distinct person IDs in your survey file.'),
      slider('tasks', 'Choice tasks per person', 4, 16, 1, 8, 'How many sets of 3 offers each person saw.', 'Count the rows per person ID in your survey file.'),
      slider('price', 'True price sensitivity (appeal lost per $10)', 0.2, 1.5, 0.1, 0.6, 'How strongly higher prices put people off. Higher means more sensitive.', 'Fit the choice model to your file (one row per offer shown, a column marking the chosen offer, a price column). Read the price weight; its size matches this setting.'),
      slider('feature', 'True appeal of the feature', 0, 2, 0.1, 0.9, 'How much having the feature raises the appeal of an offer. 0 means people ignore it.', 'Fit the choice model to your file (one row per offer shown, a column marking the chosen offer, a column for the feature). Read the feature weight; its size matches this setting.'),
    ],
    labels: { wtp: 'Estimated willingness to pay for the feature ($)', trueWtp: 'True value of the feature ($)', bPrice: 'Price weight (per $1)', bFeat: 'Feature weight', sePrice: 'Price weight standard error', seFeat: 'Feature weight standard error', zFeat: 'Feature weight ÷ standard error', priceOk: 'Price weight clearly negative (1 = yes)', rows: 'Choice tasks (rows)' },
    compute: cbcRun,
  },
};
export default detail;
