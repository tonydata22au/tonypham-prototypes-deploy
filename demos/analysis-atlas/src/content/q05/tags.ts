import type { MethodTags } from '../types';

export const tags: Record<string, MethodTags> = {
  'kaplan-meier-estimator': { objective: 'See what share of customers or machines are still going after each week or month.', outcome: ['time-to-event'], inputs: [], shape: 'one-column', minRows: 20, tier: 'baseline', checks: [] },
  'nelson-aalen': { objective: 'Find the weeks or months when customers or machines are most likely to leave or fail.', outcome: ['time-to-event'], inputs: [], shape: 'one-column', minRows: 20, tier: 'baseline', checks: [] },
  'log-rank-test': { objective: 'Decide whether two or more groups really last for different lengths of time or the gap is chance.', outcome: ['time-to-event'], inputs: ['category'], shape: 'two-groups', minRows: 20, tier: 'classical', checks: [] },
  'cox-ph': { objective: 'Measure how much each factor, such as plan or age, speeds up or slows down leaving.', outcome: ['time-to-event'], inputs: ['number','category'], shape: 'table', minRows: 50, tier: 'classical', checks: [] },
  'time-varying-cox': { objective: 'Measure the effect of something that happens part-way through the wait, such as a plan upgrade.', outcome: ['time-to-event'], inputs: ['number','category','date'], shape: 'journeys', minRows: 30, tier: 'classical', checks: [] },
  'aft-model': { objective: 'Predict the length of the wait in months and say a factor makes it twice as long.', outcome: ['time-to-event'], inputs: ['number','category'], shape: 'table', minRows: 30, tier: 'classical', checks: [] },
  'fine-gray': { objective: 'Work out the true chance of one ending by a given month when other endings can block it.', outcome: ['time-to-event'], inputs: ['number','category'], shape: 'table', minRows: 50, tier: 'advanced', checks: [] },
  deepsurv: { objective: 'Rank who is most at risk of leaving when many factors interact in tangled ways.', outcome: ['time-to-event'], inputs: ['number','category'], shape: 'table', minRows: 1000, tier: 'advanced', checks: [] },
  'xgboost-aft': { objective: 'Predict how long each customer or machine lasts when you have many columns and tangled effects.', outcome: ['time-to-event'], inputs: ['number','category'], shape: 'table', minRows: 500, tier: 'advanced', checks: [] },
  'conformal-survival': { objective: 'Give each person a safe lower bound on their wait, with a promised reliability.', outcome: ['time-to-event'], inputs: ['number','category'], shape: 'table', minRows: 200, tier: 'advanced', checks: [] },
  'bg-nbd-clv': { objective: 'Estimate who is still an active customer and what each customer is worth over the coming months.', outcome: ['number'], inputs: ['count', 'number', 'time-to-event'], shape: 'table', minRows: 200, tier: 'advanced', checks: ['min-rows', 'no-duplicates'] },
  'shifted-beta-geometric': { objective: 'Project how many subscribers from one sign-up group will still be paying after later renewals.', outcome: ['time-to-event'], inputs: ['count', 'time-to-event'], shape: 'series', minRows: 4, tier: 'advanced', checks: ['min-rows'] },
  'random-survival-forest': { objective: 'Rank people by how soon they are likely to leave, using many columns and curved effects.', outcome: ['time-to-event'], inputs: ['number', 'count', 'category', 'yes-no', 'ordered-scale'], shape: 'table', minRows: 300, tier: 'advanced', checks: ['min-rows', 'few-missing'] },
};
