import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['kaplan-meier-estimator', 'nelson-aalen', 'log-rank-test', 'cox-ph', 'time-varying-cox', 'aft-model', 'fine-gray', 'deepsurv', 'xgboost-aft', 'conformal-survival'];
const REAL = ['kaplan-meier-estimator', 'nelson-aalen', 'log-rank-test', 'cox-ph', 'time-varying-cox'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q05'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q05a sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only the five exact methods are real; the rest say they are illustrative', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('Kaplan-Meier lands near the planted share still here, and beats dropping the people you lost track of', async () => {
    const r = await run('kaplan-meier-estimator', { n: 300, lost: 0.5 });
    expect(Math.abs(r.o.values.err)).toBeLessThan(8);
    expect(Math.abs(r.o.values.err)).toBeLessThan(Math.abs(r.o.values.naiveErr));
  });
  it('Nelson-Aalen reads rising, falling and steady risk', async () => {
    expect((await run('nelson-aalen', { shape: 2, n: 300 })).o.values.trend).toBeGreaterThan(0.3);
    expect((await run('nelson-aalen', { shape: 0.5, n: 300 })).o.values.trend).toBeLessThan(-0.3);
    expect(Math.abs((await run('nelson-aalen', { shape: 1, n: 300 })).o.values.trend)).toBeLessThan(0.5);
  });
  it('log-rank spots a planted gap and stays quiet when the groups are alike', async () => {
    expect((await run('log-rank-test', { hr: 2.5, n: 300 })).o.values.p).toBeLessThan(0.01);
    expect((await run('log-rank-test', { hr: 1, n: 300 })).o.values.p).toBeGreaterThan(0.05);
  });
  it('Cox recovers a planted hazard ratio and reads flat with no effect', async () => {
    const r = await run('cox-ph', { effect: 0.7, n: 300 });
    expect(r.o.values.hr).toBeGreaterThan(Math.exp(0.7) * 0.7);
    expect(r.o.values.hr).toBeLessThan(Math.exp(0.7) * 1.4);
    expect(r.o.values.p).toBeLessThan(0.001);
    expect(Math.abs((await run('cox-ph', { effect: 0, n: 300 })).o.values.z)).toBeLessThan(2);
  });
  it('the time-varying Cox model is closer to the truth than treating the change as fixed from day one', async () => {
    const r = await run('time-varying-cox', { effect: -0.7, n: 300, upShare: 0.7 });
    expect(Math.abs(Math.log(r.o.values.hr / r.o.values.trueHr))).toBeLessThan(Math.abs(Math.log(r.o.values.plainHr / r.o.values.trueHr)));
  });
  it.each(['deepsurv', 'xgboost-aft'])('%s beats a straight-line Cox when effects bend, and not when they do not', async (id) => {
    expect((await run(id, { bend: 2.5, n: 300, cols: 10 })).o.values.closer).toBeGreaterThan(0.5);
    expect(Math.abs((await run(id, { bend: 0, n: 300 })).o.values.closer)).toBeLessThan(0.5);
  });
  it('the AFT model cuts the miss on typical lifetimes when a factor stretches the wait', async () => {
    expect((await run('aft-model', { effect: 1.2, n: 300 })).o.values.closer).toBeGreaterThan(0.5);
    expect(Math.abs((await run('aft-model', { effect: 0, n: 300 })).o.values.closer)).toBeLessThan(0.5);
  });
  it('Fine-Gray corrects the plain 1 minus Kaplan-Meier when a rival ending is common', async () => {
    expect((await run('fine-gray', { rival: 1.5, n: 300 })).o.values.closer).toBeGreaterThan(0.5);
    expect(Math.abs((await run('fine-gray', { rival: 0, n: 300 })).o.values.closer)).toBeLessThan(0.5);
  });
  it('conformal bounds hold their promise when the model is over-confident, and give up with too few calibration people', async () => {
    const big = await run('conformal-survival', { level: 90, calib: 300, overconf: 0.5 });
    expect(Math.abs(big.o.values.coverage - 90)).toBeLessThan(5);
    expect(big.o.values.plainCoverage).toBeLessThan(big.o.values.coverage);
    expect((await run('conformal-survival', { level: 99, calib: 20 })).banner).toMatch(/Not enough variation/);
  });
});
