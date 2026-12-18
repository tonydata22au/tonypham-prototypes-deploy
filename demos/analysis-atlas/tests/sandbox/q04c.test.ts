import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['logistic-regression', 'probit', 'linear-discriminant-analysis', 'qda', 'naive-bayes', 'knn', 'svm', 'probability-calibration', 'autogluon-stacking', 'conformal-prediction', 'tabpfn'];
const REAL = ['logistic-regression', 'probit', 'conformal-prediction'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q04'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q04c sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only logistic, probit and conformal are real; the rest say they are illustrative', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('logistic regression recovers a planted odds ratio and reads flat with no effect', async () => {
    const strong = await run('logistic-regression', { effect: 1, n: 300, flip: 0 });
    expect(strong.o.values.ratio).toBeGreaterThan(Math.exp(1) * 0.6);
    expect(strong.o.values.ratio).toBeLessThan(Math.exp(1) * 1.6);
    expect(strong.o.values.p).toBeLessThan(0.001);
    expect((await run('logistic-regression', { effect: 0, n: 300 })).o.values.p).toBeGreaterThan(0.01);
  });
  it('probit reports a chance change per unit of x in the same direction as the planted effect', async () => {
    expect((await run('probit', { effect: 1, n: 300 })).o.values.change).toBeGreaterThan(0.05);
    expect((await run('probit', { effect: -1, n: 300 })).o.values.change).toBeLessThan(-0.05);
  });
  it('a curved boundary beats a straight one for KNN, SVM and QDA, but not for LDA', async () => {
    for (const id of ['knn', 'svm', 'qda']) expect((await run(id, { bend: 2.5, n: 300 })).o.values.gain, id).toBeGreaterThan((await run(id, { bend: 0, n: 300 })).o.values.gain);
    expect(Math.abs((await run('linear-discriminant-analysis', { bend: 0 })).o.values.gain)).toBeLessThan(2);
  });
  it('calibration cuts the miss when the scores are over-confident, and leaves honest scores alone', async () => {
    expect((await run('probability-calibration', { overconf: 3, n: 400 })).o.values.gain).toBeGreaterThan(2);
    expect(Math.abs((await run('probability-calibration', { overconf: 1, lean: 0, n: 400 })).o.values.gain)).toBeLessThan(3);
  });
  it('conformal intervals cover about as often as promised, and give up when there are too few calibration points', async () => {
    const big = await run('conformal-prediction', { level: 90, calib: 300, fan: 1 });
    expect(Math.abs(big.o.values.coverage - 90)).toBeLessThan(5);
    expect((await run('conformal-prediction', { level: 99, calib: 20 })).banner).toMatch(/Not enough variation/);
  });
});
