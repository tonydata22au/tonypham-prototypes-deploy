import type { MethodDetail } from '../../types';
import { tex } from '../sim';
import { barsChart } from '../../q02/sim';

const detail: MethodDetail = {
  id: 'bg-nbd-clv',
  analogy: 'Think of a shop that never asks anyone to cancel. A regular who has gone quiet might be on holiday or might have left for good. This method watches each person\'s buying rhythm. A long silence from a frequent buyer is a warning sign. The same silence from a rare buyer means little. It turns those clues into a chance the person is still active, then multiplies by what they usually spend.',
  formula: {
    latex: '\\sym{clv}{\\text{CLV}} = \\sym{pa}{P(\\text{active})} \\times \\sym{n}{E[\\text{orders in next } T]} \\times \\sym{m}{E[\\text{order value}]}',
    symbols: {
      clv: 'The money you expect from this customer over the next T months, before any discounting',
      pa: 'The chance the customer is still buying, from how often they bought and how long ago they last did',
      n: 'The orders you expect over the next T months if they are still active',
      m: 'The average order value you expect, pulled toward the all-customer average when the customer has few orders',
    },
    substituted: (o) => `\\text{CLV} = ${tex(o.values.alive)} \\times ${tex(o.values.buys)} \\times ${tex(o.values.value, 0)} = ${tex(o.values.clv, 0)}`,
  },
  howToUse: {
    inputs: ['One row per customer: the number of repeat orders, the time of their last order, and how long you have watched them', 'The average order value for each customer with at least one repeat order', 'At least 200 customers, each on one row'],
    steps: [
      'Build one row per customer from your order list: repeat orders, time of last order, and age of the account, all in the same unit.',
      'Fit the buying-and-dropping-out model on the rows. Fit the order-value model on customers who bought more than once.',
      'Read the chance each customer is still active, the orders you expect, and the value per order.',
      'Multiply them into a customer value, then sort customers to pick who to keep, win back or leave alone.',
    ],
  },
  keyMetrics: [
    { name: 'Chance still active', range: '0 to 1', meaning: 'How likely the customer is to still be buying. It falls as the silence grows, and falls faster for frequent buyers.' },
    { name: 'Orders ahead if still active', range: '0 or more', meaning: 'How many orders you expect from this customer over the period you choose, if they are still buying.' },
    { name: 'Customer lifetime value', range: '0 or more', meaning: 'Chance still active times orders ahead if active times value per order. Use it to rank customers, not as a promise.' },
  ],
  benefits: [
    'Works when nobody formally cancels, so you cannot see who has left.',
    'Gives each customer a chance of being active, not a hard yes or no.',
    'Needs only order dates and amounts, which most shops already hold.',
    'Separates a quiet frequent buyer, who has probably gone, from a rare buyer, who is just between orders.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, the chance of being active is 70% or more', metric: 'alive', op: 'gte', value: 0.7, means: 'the customer is probably still buying, so treat them as active and protect them' },
      { when: 'as a rough guide, the chance of being active is between 30% and 70%', metric: 'alive', op: 'between', value: [0.3, 0.7], means: 'it is unclear whether they have left, so a light nudge is worth testing' },
      { when: 'as a rough guide, the chance of being active is under 30%', metric: 'alive', op: 'lt', value: 0.3, means: 'the customer has probably left, so spend little on them unless the win-back is cheap' },
    ],
    answerTheQuestion: 'A customer is probably still active when the chance of being active is high. What they are worth depends on that chance, the orders you expect and the value per order. Rank customers by that value.',
    nextAction: 'Check the model against a held-back period: predict, then compare to the orders that really came. If customers are on contracts, use a retention model such as sBG instead. If you only need simple groups, use RFM.',
  },
  watchOutFor: [
    'It assumes a customer can leave only right after an order. Someone who stops without a last order looks like an active quiet customer.',
    'It assumes order value does not depend on how often someone buys. If big spenders buy rarely, the value estimate is off.',
    'It ignores season, promotions and price changes. A sale month looks like a change in buying rhythm.',
    'Customers with a single order tell it little, so their value rests mostly on the all-customer average.',
  ],
  python: {
    snippet: `import numpy as np
from scipy.optimize import minimize
from scipy.special import betaln, gammaln, hyp2f1

rng = np.random.default_rng(42)
n, T = 1500, 52.0                       # customers, weeks watched (calibration)
lam = rng.gamma(0.8, 1 / 3.0, n)        # purchase rate per week, differs by customer
p = rng.beta(0.8, 3.0, n)               # dropout chance right after each purchase
x = np.zeros(n); tx = np.zeros(n); mbar = np.zeros(n)
for i in range(n):
    t, alive = 0.0, True
    while True:
        t += rng.exponential(1 / lam[i])
        if t > T: break
        if alive: x[i] += 1; tx[i] = t
        if alive and rng.random() < p[i]: alive = False
    if x[i] > 0:                        # average order value, differs by customer
        mbar[i] = rng.gamma(6 * x[i], (40 / 6) / x[i])

def bgnbd_nll(w):
    r, a, aa, b = np.exp(w)             # r, alpha, a, b
    ll1 = betaln(aa, b + x) - betaln(aa, b) + gammaln(r + x) - gammaln(r) + r * np.log(a) - (r + x) * np.log(a + T)
    ll2 = np.where(x > 0, betaln(aa + 1, b + x - 1) - betaln(aa, b) + gammaln(r + x) - gammaln(r) + r * np.log(a) - (r + x) * np.log(a + tx), -np.inf)
    return -np.sum(np.logaddexp(ll1, ll2))
r, a, aa, b = np.exp(minimize(bgnbd_nll, np.log([1, 5, 1, 2]), method="Nelder-Mead", options={"maxiter": 2000}).x)

def palive(x, tx):
    return 1 / (1 + np.where(x > 0, aa / (b + x - 1.0 + (x == 0)), 0) * ((a + T) / (a + tx)) ** (r + x))
def orders_if_active(x, tx, t):
    return (aa + b + x - 1) / (aa - 1) * (1 - ((a + T) / (a + T + t)) ** (r + x) * hyp2f1(r + x, b + x, aa + b + x - 1, t / (a + T + t)))

buyers = x > 0
def gg_nll(w):
    pp, q, g = np.exp(w); xs, ms = x[buyers], mbar[buyers]
    return -np.sum(gammaln(pp * xs + q) - gammaln(pp * xs) - gammaln(q) + q * np.log(g) + (pp * xs - 1) * np.log(ms) + pp * xs * np.log(xs) - (pp * xs + q) * np.log(g + ms * xs))
pp, q, g = np.exp(minimize(gg_nll, np.log([6, 4, 15]), method="Nelder-Mead", options={"maxiter": 2000}).x)

horizon = 52.0                          # weeks ahead
value = (g + x * mbar) * pp / (pp * x + q - 1)        # expected order value per customer
alive = palive(x, tx)
buys = orders_if_active(x, tx, horizon)
clv = alive * buys * value                            # chance active x orders if active x value (no discounting)
print(f"mean chance still active: {alive[buyers].mean():.2f}")
print(f"orders per buyer next {horizon:.0f} weeks, if still active: {buys[buyers].mean():.2f}")
print(f"CLV, mean over buyers: {clv[buyers].mean():.0f}; top 10% of buyers hold {np.sort(clv[buyers])[-buyers.sum() // 10:].sum() / clv[buyers].sum():.0%} of it")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which online-shop customers are still active, and who is worth a win-back offer?',
      whatTheyDid: 'An analyst builds one row per customer from the order list, fits the model, and ranks customers by expected value over the next year. The marketing team sends the win-back offer to the high-value customers with a middling chance of being active.',
    },
    {
      kind: 'typical',
      question: 'How much should a shop spend to win a new customer?',
      whatTheyDid: 'The team averages the expected value of recent new customers, as the model predicts it, and sets the spend per new customer well below that figure.',
    },
  ],
  keyPaper: { title: 'Counting Your Customers the Easy Way: An Alternative to the Pareto/NBD Model', authors: 'Peter S. Fader, Bruce G. S. Hardie and Ka Lok Lee', year: 2005, url: 'https://doi.org/10.1287/mksc.1040.0098' },
  repos: [
    { fullName: 'CamDavidsonPilon/lifetimes', role: 'implements', module: 'lifetimes.BetaGeoFitter, lifetimes.GammaGammaFitter (archived: no longer updated; use pymc-marketing for new work)' },
    { fullName: 'pymc-labs/pymc-marketing', role: 'implements', module: 'pymc_marketing.clv.BetaGeoModel, GammaGammaModel' },
  ],
  fitsWhen: [
    'Customers buy whenever they like and nobody formally cancels.',
    'You have order dates and amounts for a few hundred customers or more.',
    'You want a value for each customer, not only a group label.',
  ],
  assumptions: [
    { text: 'You have at least 200 customers.', check: 'min-rows' },
    { text: 'Each customer appears on one row only.', check: 'no-duplicates' },
    { text: 'A customer can stop only right after an order, and does not come back once gone.' },
    { text: 'How much a customer spends per order does not depend on how often they buy.' },
  ],
  alternatives: [
    { id: 'rfm', pickWhen: 'When you want simple groups of customers by recency, frequency and spend, with no model to fit.' },
    { id: 'cohort-analysis', pickWhen: 'When you want to see how each sign-up month holds on to its customers over time.' },
    { id: 'kaplan-meier-estimator', pickWhen: 'When customers sign a contract, so you can see exactly when each one left.' },
  ],
  cues: {
    sql: 'SELECT customer_id, COUNT(*) - 1 AS repeat_orders, MAX(order_date) - MIN(order_date) AS days_to_last_order, CURRENT_DATE - MIN(order_date) AS days_watched, AVG(order_value) AS avg_order_value FROM orders GROUP BY customer_id;',
    tool: 'lifetimes.utils.summary_data_from_transaction_data builds this table from an order list.',
  },
  sandbox: {
    kind: 'bg-nbd-clv', mode: 'illustrative', headline: 'alive',
    prep: [
      'Group the order list by customer and count repeat orders (the first order does not count).',
      'Record the time of the last order and how long each customer has been watched, in the same unit.',
      'Find the average order value for customers with at least one repeat order.',
    ],
    params: [
      { key: 'rate', label: 'Orders per month while active', min: 0.1, max: 4, step: 0.1, default: 1,
        meaning: 'How many orders the customer places per month while they are still active.', fromData: 'Divide the customer\'s repeat orders by the months between their first and last order.' },
      { key: 'drop', label: 'Chance of leaving after each order', min: 0.05, max: 0.6, step: 0.05, default: 0.2,
        meaning: 'The chance the customer leaves for good right after any given order.', fromData: 'Read it from the fitted model: it reports the dropout chance it estimates from the repeat-order counts and last-order dates in your customer rows.' },
      { key: 'silent', label: 'Months since the last order', min: 0, max: 24, step: 1, default: 3,
        meaning: 'Months since the customer\'s last order.', fromData: 'Take today\'s date minus the date of the customer\'s last order, in months.' },
      { key: 'ahead', label: 'Months ahead to value', min: 1, max: 36, step: 1, default: 12,
        meaning: 'How many months into the future you want the value for.', fromData: 'Pick the planning period you care about, such as 12 months.' },
      { key: 'order', label: 'Average order value', min: 5, max: 200, step: 5, default: 40,
        meaning: 'The average amount of one order.', fromData: 'Average the order_value column for this customer, or for all customers.' },
    ],
    labels: { alive: 'Chance still active (0 to 1)', buys: 'Orders ahead if still active', value: 'Expected value per order', clv: 'Customer lifetime value' },
    // Illustrative: a one-customer version with a known buying rate and dropout chance. The fitted model learns both from many customers; here you set them.
    compute: (p) => {
      const stay = (1 - p.drop) * Math.exp(-p.rate * p.silent);
      const alive = stay / (p.drop + stay);
      const orders = (h: number) => (1 - Math.exp(-p.drop * p.rate * h)) / p.drop; // orders over h months if still active
      const buys = orders(p.ahead);
      return { values: { alive, buys, value: p.order, clv: alive * buys * p.order },
        chart: barsChart([3, 6, 12, 24].map((h) => [`Value over ${h} months`, alive * orders(h) * p.order] as [string, number])) };
    },
  },
};
export default detail;
