// Research-inspired proposals with deterministic example predictions. Nothing here is a measurement.
import { BATCH_ID, BEST_BEFORE, OTHER_BATCH_ID } from './fixture';
import { daysRemaining } from './format';

const T = (dayTime: string) => `2026-${dayTime}+07:00`;

export const FOULING = {
  equipment: 'HX-3 plate heat exchanger (simulated line)',
  /** Observed process data up to the recorded UHT event; nothing after it. */
  observed: [
    { at: T('10-22T02:40:00'), flow: 6040, outlet: 137.3, medium: 139.0 },
    { at: T('10-22T03:40:00'), flow: 6035, outlet: 137.3, medium: 139.3 },
    { at: T('10-22T04:40:00'), flow: 6030, outlet: 137.2, medium: 139.7 },
    { at: T('10-22T05:40:00'), flow: 6020, outlet: 137.2, medium: 140.2 },
    { at: T('10-22T06:40:00'), flow: 6010, outlet: 137.1, medium: 140.8 },
    { at: T('10-22T07:40:00'), flow: 5995, outlet: 137.1, medium: 141.5 },
    { at: T('10-22T08:40:00'), flow: 5980, outlet: 137.0, medium: 142.3 },
  ],
  /** Estimated deposit thickness. Points after 08:40 are a projection. */
  estimate: [
    { at: T('10-22T02:40:00'), um: 0, projected: false },
    { at: T('10-22T03:40:00'), um: 5, projected: false },
    { at: T('10-22T04:40:00'), um: 11, projected: false },
    { at: T('10-22T05:40:00'), um: 18, projected: false },
    { at: T('10-22T06:40:00'), um: 26, projected: false },
    { at: T('10-22T07:40:00'), um: 35, projected: false },
    { at: T('10-22T08:40:00'), um: 45, projected: false },
    { at: T('10-22T09:40:00'), um: 55, projected: true },
    { at: T('10-22T10:40:00'), um: 66, projected: true },
  ],
  alertUm: 60,
  projectedAlertAt: T('10-22T10:10:00'),
  leadTimeH: 1.5,
  method:
    'The deposit thickness comes from the process readings and the shape of the heat exchanger. This thickness is the target that the model learns (after Jiang & Ghanbari, 2026). The thickness is an estimate. Nobody measured it.',
  suggestion: 'If the trend continues, the deposit reaches the alert level of 60 µm at about 10:10. The proposal is an inspection before then.',
  decision: 'The operator has not decided yet. The separate quality release still has to happen.',
  evaluation: 'Later production runs will test two things: how early the warning comes (hours) and how many false alarms happen per run. These tests have not run yet.',
};

export interface ForecastRow {
  route: string;
  lastWeek: number;
  promo: boolean;
  tet: boolean;
  stockout: boolean;
  baseline: number;
  model: number;
  openOrders: number;
  proposed: number;
}

const FORECAST_DATE = T('10-25T16:00:00'); // after this batch's first cases reached the depot (dock read 25 Oct 06:20)

export const FORECAST = {
  madeAt: FORECAST_DATE,
  week: 'the week of 26 Oct – 1 Nov 2026',
  unit: 'cases of 48',
  rows: [
    { route: 'R-07 · District 7 stores', lastWeek: 118, promo: true, tet: false, stockout: false, baseline: 118, model: 141, openOrders: 126, proposed: 136 },
    { route: 'R-03 · Thủ Đức stores', lastWeek: 96, promo: false, tet: false, stockout: false, baseline: 96, model: 99, openOrders: 92, proposed: 96 },
    { route: 'R-11 · Bình Thạnh stores', lastWeek: 71, promo: false, tet: false, stockout: true, baseline: 71, model: 88, openOrders: 84, proposed: 86 },
  ] satisfies ForecastRow[],
  available: [
    { batchId: OTHER_BATCH_ID, cases: 140, bestBefore: '2027-05-28' },
    { batchId: BATCH_ID, cases: 210, bestBefore: BEST_BEFORE },
  ].map((a) => ({ ...a, shelfLifeDays: daysRemaining(a.bestBefore, Date.parse(FORECAST_DATE)) })),
  holdout: { weeks: 'Simulated later weeks 38–43', baselineWape: 21.6, modelWape: 13.9 },
  method:
    'The baseline repeats last week’s sales. The comparison model adds three flags: promotion, Tết and stockout. Mozher et al. (2025) reported lower error with XGBoost on 15 Moroccan dairy routes. That result inspired this model. This Vietnam comparison is simulated.',
  untested: 'Nobody has tested service level or expired cases yet. Until those tests run, the demo claims no business benefit.',
  decision: 'The planner proposes the allocation below. It is waiting for approval. The older batch goes out first (first expiry, first out).',
};
