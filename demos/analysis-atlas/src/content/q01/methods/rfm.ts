import type { MethodDetail } from '../../types';
import { barsChart, normPool, unifPool } from '../sim';

const detail: MethodDetail = {
  id: 'rfm',
  analogy: 'A shop owner knows three things about a regular: when they last came in, how often they come and how much they spend. A customer who came yesterday, comes weekly and spends a lot is a gem. One who spent a lot once, two years ago, is a different story. RFM scores every customer on those three questions so you can treat each group in the right way.',
  formula: {
    latex: '\\sym{score}{\\text{RFM}_i} = \\sym{R}{R_i}\\ \\sym{F}{F_i}\\ \\sym{M}{M_i}',
    symbols: {
      score: 'The customer\'s RFM code, such as 555 for the best and 111 for the worst',
      R: 'Recency score: 5 for the most recent buyers down to 1 for the longest gone',
      F: 'Frequency score: 5 for the most frequent buyers down to 1 for the fewest orders',
      M: 'Monetary score: 5 for the biggest spenders down to 1 for the smallest',
    },
  },
  howToUse: {
    inputs: ['One row per order: customer, date, amount', 'A cut-off date to measure "recency" from', 'At least a few hundred customers, so each group has people in it'],
    steps: [
      'For each customer, work out days since their last order (recency), number of orders (frequency) and total spend (monetary).',
      'Split each of the three measures into 5 equal bands (quintiles) and score each customer 1 to 5.',
      'Join the three scores into one code, or group them into named segments such as "champions", "at risk" and "lost".',
      'Plan a different action for each segment: reward, nudge, win back.',
    ],
  },
  keyMetrics: [
    { name: 'Recency', range: '0 days or more', meaning: 'Days since the last order. Lower is better.' },
    { name: 'Frequency', range: '1 order or more', meaning: 'How many orders in the period. Higher is better.' },
    { name: 'Monetary value', range: '0 or more', meaning: 'Total spend in the period. Higher is better.' },
    { name: 'Segment size', range: '0% to 100%', meaning: 'The share of customers in each named group.' },
  ],
  benefits: [
    'Turns an order log into groups you can act on, with no model to train.',
    'Easy for marketing and sales teams to understand and own.',
    'Finds the customers worth rewarding and the ones about to leave.',
    'Works in a spreadsheet.',
  ],
  interpretingResults: {
    rules: [
      { when: 'a quarter or more of customers are champions', metric: 'championShare', op: 'gte', value: 0.25, means: 'a large core of recent, frequent, high-spending customers: protect and reward it' },
      { when: 'between 10% and 25% are champions', metric: 'championShare', op: 'gte', value: 0.1, means: 'a healthy core of champions, with room to move others up' },
      { when: 'fewer than 10% are champions', metric: 'championShare', op: 'lt', value: 0.1, means: 'few champions: the base is mostly casual or lapsed, so build frequency first' },
    ],
    answerTheQuestion: 'RFM answers "which customers are my best, which are slipping away, and which are lost?".',
    nextAction: 'Pick the "at risk" group, the people who used to buy often, and send them a win-back message. Compare their response with a group you left alone.',
  },
  fitsWhen: [
    'You need groups you can act on, with no model to train.',
    'Marketing and sales teams must understand and own the groups.',
    'You want to find customers worth rewarding and customers about to leave.',
  ],
  assumptions: [
    { text: 'Use at least a few hundred customers, so each group has people in it.' },
    { text: 'The three scores overlap: big spenders often buy often too, so do not treat them as independent.' },
    { text: 'The window fits the purchase habit. A 12-month window on a once-a-year purchase makes everybody look lapsed.' },
  ],
  alternatives: [
    { id: 'cohort-analysis', pickWhen: 'When you want to follow one sign-up group over months, not score customers today.' },
    { id: 'pareto-abc', pickWhen: 'When you only need the biggest spenders ranked by one amount.' },
  ],
  cues: { sql: 'SELECT customer_id, MAX(order_date) AS last_order, COUNT(*) AS orders, SUM(amount) AS spend FROM orders GROUP BY customer_id;', tool: 'Pivot table of orders by customer, then rank each measure into bands of 1 to 5.' },
  watchOutFor: [
    'Scores are relative: the top band is "top 20% of your customers", whatever their absolute spend.',
    'The three measures overlap: big spenders often also buy often. Do not treat them as independent.',
    'The groups are descriptions, not predictions. A "champion" can still leave.',
    'Pick the window with care. A 12-month window on a once-a-year purchase makes everybody look lapsed.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd

rng = np.random.default_rng(42)
n = 500
df = pd.DataFrame({
    "recency": rng.exponential(60, n).round(),         # days since last order
    "frequency": rng.poisson(3, n) + 1,                # number of orders
    "monetary": rng.gamma(2, 60, n).round(2),          # total spend
})
for col, ascending in [("recency", False), ("frequency", True), ("monetary", True)]:
    ranked = df[col].rank(method="first", ascending=ascending)
    df[col[0].upper()] = pd.qcut(ranked, 5, labels=[1, 2, 3, 4, 5]).astype(int)
champions = df[(df.R >= 4) & (df.F >= 4) & (df.M >= 4)]
print(f"{len(champions)} champions of {n}")
`,
    packages: ['numpy', 'pandas'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How can a ride-booking service keep first-time riders and frequent business travellers coming back?',
      whatTheyDid: 'A retention team scores each customer on how recently they booked, how often, and how much they spend, then groups customers by those three scores. Each group gets its own message: a welcome series for new riders, a thank-you offer for the best ones, a win-back note for those who have gone quiet.',
    },
  ],
  repos: [
    { fullName: 'CamDavidsonPilon/lifetimes', role: 'implements', module: 'lifetimes.utils.summary_data_from_transaction_data' },
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'pandas.qcut' },
  ],
  sandbox: {
    prep: ['Give every order a customer, a date and an amount.', 'Choose a cut-off date to measure recency from.', 'Pick a window that fits how often people really buy.'],
    sliderHelp: {
      customers: { meaning: 'How many customers the scored list holds.', fromData: 'Count the distinct customer IDs in your order log.' },
      loyal: { meaning: 'The share of customers who buy often and recently.', fromData: 'Count customers with several orders in the last year and divide by all customers.' },
      lapsed: { meaning: 'The share of customers who have not bought for a long time.', fromData: 'Count customers whose last order is older than your window and divide by all customers.' },
      window: { meaning: 'How many days since the last order still count as recent.', fromData: 'Use the order date column: pick the usual gap between purchases, such as 30 days for monthly buyers.' },
      orders: { meaning: 'How many orders make a customer count as frequent.', fromData: 'Count orders per customer and take roughly the top fifth as your line.' },
    },
    kind: 'rfm', mode: 'illustrative', headline: 'championShare',
    params: [
      { key: 'customers', label: 'How many customers', min: 20, max: 300, step: 10, default: 150 },
      { key: 'loyal', label: 'Share of loyal customers', min: 0, max: 0.8, step: 0.05, default: 0.3 },
      { key: 'lapsed', label: 'Share of lapsed customers', min: 0, max: 0.8, step: 0.05, default: 0.25 },
      { key: 'window', label: 'Days counted as "recent"', min: 7, max: 90, step: 1, default: 30 },
      { key: 'orders', label: 'Orders counted as "frequent"', min: 2, max: 10, step: 1, default: 5 },
    ],
    labels: { championShare: 'Share of champions', champions: 'Champions', atRisk: 'At risk', lost: 'Lost', others: 'Everyone else' },
    // Illustrative: customers are simulated from three behaviour types; the champion rule (recent, frequent, high spend) stands in for the 1-5 quintile scores.
    compute: (p, rng) => {
      const u = unifPool(rng, 300), z = normPool(rng, 900), n = Math.round(p.customers);
      let champions = 0, atRisk = 0, lost = 0;
      for (let i = 0; i < n; i++) {
        const loyal = u[i] < p.loyal, lapsed = !loyal && u[i] < p.loyal + p.lapsed;
        const recency = Math.max(0, (loyal ? 8 : lapsed ? 120 : 45) + (loyal ? 6 : 30) * z[i]);
        const orders = Math.max(1, Math.round((loyal ? 9 : lapsed ? 4 : 2) + 1.5 * z[300 + i]));
        const spend = Math.max(5, (loyal ? 450 : lapsed ? 200 : 90) + 60 * z[600 + i]);
        if (recency <= p.window && orders >= p.orders && spend >= 250) champions++;
        else if (recency > 90 && orders >= 3) atRisk++;
        else if (recency > 90) lost++;
      }
      return {
        values: { championShare: champions / n, champions, atRisk, lost, others: n - champions - atRisk - lost },
        chart: barsChart([['Champions', champions], ['At risk', atRisk], ['Lost', lost], ['Everyone else', n - champions - atRisk - lost]]),
      };
    },
  },
};
export default detail;
