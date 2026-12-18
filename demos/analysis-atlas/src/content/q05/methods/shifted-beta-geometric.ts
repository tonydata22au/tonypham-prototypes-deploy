import type { MethodDetail } from '../../types';
import { tex } from '../sim';

const detail: MethodDetail = {
  id: 'shifted-beta-geometric',
  analogy: 'Picture a gym where members decide at each renewal whether to stay. Some members are keen and almost never quit. Others are on the fence and quit early. As the fence-sitters leave, the people left behind are the keen ones, so the renewal rate creeps up. This model builds that mix of keen and fickle customers from the first few renewals, then extends the curve forward.',
  formula: {
    latex: '\\sym{S}{S(t)} = \\frac{\\sym{Bf}{B}(\\sym{a}{\\alpha},\\; \\sym{b}{\\beta} + t)}{B(\\alpha,\\; \\beta)}',
    symbols: {
      S: 'The share of a sign-up group still subscribed after t renewal periods',
      Bf: 'The beta function, a standard maths function (scipy.special.beta in Python)',
      a: 'A shape number. Together with the second number it sets how much customers differ: the smaller the two add up, the more they differ in how likely they are to quit',
      b: 'A shape number. Large values mean most customers are unlikely to quit at any renewal',
    },
    substituted: (o) => `S(t) = ${tex(o.values.surv / 100, 3)}`,
  },
  howToUse: {
    inputs: ['For one sign-up group, the number of customers still subscribed at the start and after each renewal so far', 'One row per period: the start plus each renewal so far, so at least 3 renewals means at least 4 rows. A group of about 100 customers or more keeps the counts steady', 'Customers who can leave only at a renewal date, such as monthly or yearly plans'],
    steps: [
      'Count how many customers from one sign-up group are still subscribed after each renewal.',
      'Fit the two shape numbers so the model matches those counts.',
      'Project the share still subscribed for later renewals, and check the projection against the next renewal as it arrives.',
      'Use the curve to estimate lifetime value, and compare sign-up groups by their fitted numbers.',
    ],
  },
  keyMetrics: [
    { name: 'Projected share still subscribed', range: '0 to 1', meaning: 'How many customers from the group you expect to still be subscribed after a chosen number of renewals.' },
    { name: 'Renewal rate per period', range: '0 to 1', meaning: 'The share of current subscribers who renew at each date. The model says it rises over time.' },
    { name: 'Projection error band', range: '0 to 100 points', meaning: 'How far the projection could be off. It shrinks with more customers and more renewals observed.' },
  ],
  benefits: [
    'Projects a retention curve from only a few renewal periods.',
    'Explains why the renewal rate rises over time, without extra inputs.',
    'Needs only head counts per period, not one row per customer.',
    'Gives a lifetime value you can compare across sign-up groups.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, the error band is under 3 points', metric: 'err', op: 'lt', value: 3, means: 'the projection is tight enough to plan with' },
      { when: 'as a rough guide, the error band is between 3 and 8 points', metric: 'err', op: 'between', value: [3, 8], means: 'the projection is usable but plan with a range, not one number' },
      { when: 'as a rough guide, the error band is above 8 points', metric: 'err', op: 'gt', value: 8, means: 'the projection is too loose, so wait for more renewals or pool more customers' },
    ],
    answerTheQuestion: 'Yes, you can project retention beyond what you have seen when the curve fits your first renewals and the error band is small. The further out you project, the wider the band.',
    nextAction: 'Check the projection against the renewal that arrives next. If groups differ in plan or price, fit each group separately. If customers can leave at any time, use Kaplan-Meier instead.',
  },
  watchOutFor: [
    'It assumes each customer keeps the same quit chance forever. If a price rise or a bad month changes it, the projection misses.',
    'It fits one sign-up group at a time. Mixing groups with different plans blurs the curve.',
    'Projecting many periods past your data rests on the shape alone. Treat far-out numbers as rough.',
    'It only fits customers who can leave at renewal dates. Customers who cancel mid-period break the setup.',
  ],
  python: {
    snippet: `import numpy as np
from scipy.optimize import minimize
from scipy.special import betaln

rng = np.random.default_rng(42)
n = 2000
theta = rng.beta(0.7, 3.0, n)                     # each customer's own chance of not renewing
life = rng.geometric(theta)                       # renewal period in which they leave (1, 2, ...)
seen = 5                                          # renewal periods you have data for
alive = np.array([(life > t).sum() for t in range(seen + 1)])   # alive[0] = n

def nll(w):
    al, be = np.exp(w)
    t = np.arange(1, seen + 1)
    left = alive[:-1] - alive[1:]                 # left in period t
    p_left = np.exp(betaln(al + 1, be + t - 1) - betaln(al, be))
    s_end = np.exp(betaln(al, be + seen) - betaln(al, be))
    return -(np.sum(left * np.log(p_left)) + alive[-1] * np.log(s_end))
al, be = np.exp(minimize(nll, np.log([1, 1]), method="Nelder-Mead").x)

def survival(t):                                  # S(t) = B(a, b + t) / B(a, b)
    return np.exp(betaln(al, be + t) - betaln(al, be))
for t in (5, 12):
    print(f"period {t}: projected {survival(t):.3f}, actual {(life > t).mean():.3f}")
print(f"fitted alpha = {al:.2f}, beta = {be:.2f}")
print(f"renewal rate in period 1 = {survival(1):.2f}, in period 12 = {survival(12) / survival(11):.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'What share of this quarter\'s new subscribers will still be paying after 12 months?',
      whatTheyDid: 'An analyst counts the subscribers left after each of the first five monthly renewals, fits the model, and projects the share still paying at month 12. They check it once month 6 arrives.',
    },
    {
      kind: 'typical',
      question: 'Is the new onboarding flow keeping customers longer?',
      whatTheyDid: 'The team fits the model to the old and new sign-up groups separately and compares the projected share still subscribed at month 12 for each.',
    },
  ],
  repos: [
    { fullName: 'pymc-labs/pymc-marketing', role: 'implements', module: 'pymc_marketing.clv.ShiftedBetaGeoModel' },
  ],
  fitsWhen: [
    'Customers pay on a fixed cycle and can leave only at a renewal date.',
    'You have only the first few renewals of a new sign-up group.',
    'You need a retention curve to estimate lifetime value.',
  ],
  assumptions: [
    { text: 'You have at least 4 rows, one per period: the start plus 3 renewals.', check: 'min-rows' },
    { text: 'Customers can leave only at a renewal date.' },
    { text: 'Each customer keeps the same quit chance at every renewal, though customers differ from each other.' },
  ],
  alternatives: [
    { id: 'kaplan-meier-estimator', pickWhen: 'When customers can leave at any time, or you have one row per customer with exact leave dates.' },
    { id: 'cox-ph', pickWhen: 'When you want to know how plan, price or sign-up source changes the chance of leaving.' },
    { id: 'cohort-analysis', pickWhen: 'When you only want to see each sign-up group\'s retention so far, without projecting.' },
  ],
  cues: {
    sql: 'SELECT signup_month, renewal_number, COUNT(DISTINCT customer_id) AS still_subscribed FROM renewals GROUP BY signup_month, renewal_number ORDER BY signup_month, renewal_number;',
  },
  sandbox: {
    kind: 'shifted-beta-geometric', mode: 'illustrative', headline: 'surv',
    prep: [
      'Pick one sign-up group, such as customers who joined in March.',
      'Count how many are still subscribed after each renewal, starting from the group size.',
      'Check that nobody left between renewal dates, or drop those customers.',
    ],
    sliderHelp: {
      alpha: { meaning: 'With the second number, it sets how much customers differ in how likely they are to quit: the smaller the two add up, the more they differ.', fromData: 'Fit the model to your renewal counts and read the first shape number.' },
      beta: { meaning: 'Large values mean most customers rarely quit at a renewal.', fromData: 'Fit the model to your renewal counts and read the second shape number.' },
    },
    params: [
      { key: 'alpha', label: 'First shape number', min: 0.2, max: 5, step: 0.1, default: 0.8,
        meaning: 'With the second number, it sets how much customers differ in how likely they are to quit: the smaller the two add up, the more they differ.', fromData: 'Fit the model to your renewal counts and read the first shape number.' },
      { key: 'beta', label: 'Second shape number', min: 0.5, max: 10, step: 0.1, default: 3,
        meaning: 'Large values mean most customers rarely quit at a renewal.', fromData: 'Fit the model to your renewal counts and read the second shape number.' },
      { key: 'n', label: 'Customers in the group', min: 50, max: 5000, step: 50, default: 1000,
        meaning: 'How many customers signed up in the group you track.', fromData: 'Count the customers who joined in one sign-up month.' },
      { key: 'seen', label: 'Renewals you have seen', min: 3, max: 12, step: 1, default: 4,
        meaning: 'How many renewal periods of data you have for the group.', fromData: 'Count the renewal dates that have already passed for the group.' },
      { key: 'ahead', label: 'Renewals to project to', min: 3, max: 24, step: 1, default: 12,
        meaning: 'How far out you want the projection.', fromData: 'Pick the planning point you care about, such as the twelfth renewal.' },
    ],
    labels: { surv: 'Projected share still subscribed (%)', first: 'Renewal rate at the first renewal (0 to 1)', late: 'Renewal rate at the last projected renewal (0 to 1)', err: 'Projection error band (points)' },
    // Illustrative: the retention curve is the exact formula for the shape numbers you set. The error band is a rough made-up size
    // that shrinks with more customers and more renewals seen; a real fit would give it from the data.
    compute: (p) => {
      const h = Math.round(p.ahead), pts: [number, number][] = [[0, 100]];
      let s = 1;
      for (let t = 1; t <= h; t++) { s *= (p.beta + t - 1) / (p.alpha + p.beta + t - 1); pts.push([t, 100 * s]); }
      const err = Math.min(100, 100 * Math.sqrt((s * (1 - s)) / p.n) * (1 + h / p.seen));
      return { values: { surv: 100 * s, first: p.beta / (p.alpha + p.beta), late: (p.beta + h - 1) / (p.alpha + p.beta + h - 1), err },
        chart: { type: 'line', series: [{ label: 'Share still subscribed (%)', points: pts }], marker: Math.min(h, Math.round(p.seen)) } };
    },
  },
};
export default detail;
