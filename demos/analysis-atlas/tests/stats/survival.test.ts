import { describe, it, expect } from 'vitest';
import { coxFit, kaplanMeier, logRank, nelsonAalen, survivalAt } from '@/lib/stats/survival';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
const d = inputs.survival;
const sets = { exact: d.time, tied: d.tiedTime } as const;

describe.each(['exact', 'tied'] as const)('survival (%s times) vs lifelines', (name) => {
  const time = sets[name], ref = reference.survival[name];
  const km = kaplanMeier(time, d.event), na = nelsonAalen(time, d.event);
  it('Kaplan-Meier curve matches at every event time to 1e-6', () => {
    expect(km.t).toEqual(ref.eventTimes);
    ref.surv.forEach((s, i) => expect(rel(km.s[i], s), `t=${ref.eventTimes[i]}`).toBeLessThan(1e-6));
  });
  it('median survival matches', () => expect(km.median).toBeCloseTo(ref.median, 9));
  it('Nelson-Aalen cumulative hazard matches to 1e-6', () =>
    ref.cumHazard.forEach((h, i) => expect(rel(na.h[i], h), `t=${ref.eventTimes[i]}`).toBeLessThan(1e-6)));
  it('log-rank statistic to 1e-6 and p-value to 1e-4', () => {
    const r = logRank(time, d.event, d.group);
    expect(rel(r.chi2, ref.logrank.chi2)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.logrank.p)).toBeLessThan(1e-4);
  });
});

describe('Cox proportional hazards (one input) vs lifelines', () => {
  const r = coxFit(d.time, d.event, d.x), ref = reference.survival.cox;
  it('coefficient and standard error to 1e-6, p-value to 1e-4', () => {
    expect(rel(r.coef, ref.coef)).toBeLessThan(1e-6);
    expect(rel(r.se, ref.se)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.p)).toBeLessThan(1e-4);
  });
});

describe('time-varying Cox (start-stop rows) vs lifelines CoxTimeVaryingFitter', () => {
  const tv = d.tv, r = coxFit(tv.stop, tv.event, tv.x, tv.start), ref = reference.survival.tvCox;
  it('coefficient and standard error to 1e-6, p-value to 1e-4', () => {
    expect(rel(r.coef, ref.coef)).toBeLessThan(1e-6);
    expect(rel(r.se, ref.se)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.p)).toBeLessThan(1e-4);
  });
});

describe('survival edge cases give NaN or sensible values, never a fake number', () => {
  it('survivalAt is 1 before the first event and holds the last value after the last', () => {
    const km = kaplanMeier([2, 4, 6], [1, 1, 0]);
    expect(survivalAt(km, 1)).toBe(1);
    expect(survivalAt(km, 100)).toBeCloseTo(1 / 3, 12);
  });
  it('no events: curve stays at 1 and median is Infinity', () => {
    const km = kaplanMeier([1, 2, 3], [0, 0, 0]);
    expect(survivalAt(km, 3)).toBe(1);
    expect(km.median).toBe(Infinity);
  });
  it('log-rank is NaN when a group is empty or nothing happens', () => {
    expect(logRank([1, 2, 3], [1, 1, 1], [0, 0, 0]).p).toBeNaN();
    expect(logRank([1, 2, 3, 4], [0, 0, 0, 0], [0, 0, 1, 1]).p).toBeNaN();
  });
  it('Cox is NaN with no events or an input that never changes', () => {
    expect(coxFit([1, 2, 3, 4], [0, 0, 0, 0], [1, 2, 3, 4]).coef).toBeNaN();
    expect(coxFit([1, 2, 3, 4], [1, 1, 1, 1], [5, 5, 5, 5]).coef).toBeNaN();
  });
});
