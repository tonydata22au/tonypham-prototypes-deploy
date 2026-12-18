import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';
import { fisherZInterval } from '@/lib/stats/rb3';

const Q03 = ['fisher-z-interval', 'key-driver-analysis', 'vif-regression-checks', 'partial-correlation'];
const Q04 = ['ordinal-logistic-regression', 'tobit-regression', 'multinomial-logistic-regression', 'class-imbalance', 'classifier-evaluation', 'cross-validation', 'tweedie-glm', 'price-elasticity'];
const REAL = ['fisher-z-interval', 'vif-regression-checks', 'partial-correlation'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails(Q03.includes(id) ? 'q03' : 'q04'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, p, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('rb3 sandboxes', () => {
  it.each([...Q03, ...Q04])('%s has 4-5 sliders, is deterministic, finite at the slider ends and gives a verdict', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
    expect(a.d.sandbox.mode).toBe(REAL.includes(id) ? 'real' : 'illustrative');
    for (const end of ['min', 'max'] as const) {
      const o = (await run(id, Object.fromEntries(a.d.sandbox.params.map((s) => [s.key, s[end]])))).o;
      for (const [k, v] of Object.entries(o.values)) expect(Number.isFinite(v), `${id} ${k} at ${end}`).toBe(true);
    }
  });
  it('fisher-z sandbox matches the stats module, and a negative r mirrors a positive one', async () => {
    const pos = await run('fisher-z-interval', { r: 0.4, n: 40, skipped: 0 }), neg = await run('fisher-z-interval', { r: -0.4, n: 40, skipped: 0 });
    const f = fisherZInterval(0.4, 40, pos.p.level);
    expect(pos.o.values.lo).toBeCloseTo(f.lo, 9);
    expect(pos.o.values.hi).toBeCloseTo(f.hi, 9);
    expect(neg.o.values.lo).toBeCloseTo(-pos.o.values.hi, 9);
    expect(neg.banner.split('→')[1]).toBe(pos.banner.split('→')[1]);
  });
  it('partial correlation drops toward zero when a shared driver explains the link, whatever its sign', async () => {
    const o = (await run('partial-correlation', { drive: 1.5, direct: 0 })).o.values;
    expect(Math.abs(o.partial)).toBeLessThan(Math.abs(o.rxy));
  });
  it('VIF is near 1 with no overlap and above 10 with heavy overlap', async () => {
    expect((await run('vif-regression-checks', { overlap: 0, mix: 0, extra: 0 })).o.values.maxVif).toBeLessThan(1.5);
    expect((await run('vif-regression-checks', { overlap: 0.99 })).o.values.maxVif).toBeGreaterThan(10);
  });
});

describe('rb3 verdicts for negative values', () => {
  it('tobit reads a negative true effect the same as a positive one', async () => {
    const pos = await run('tobit-regression', { slope: 1, room: 0.5 }), neg = await run('tobit-regression', { slope: -1, room: 0.5 });
    expect(neg.o.values.tobit).toBeLessThan(0);
    expect(neg.o.values.gap).toBeGreaterThan(0.05);
    expect(neg.banner.split('→')[1]).toBe(pos.banner.split('→')[1]);
  });
  it('partial correlation reads a strong negative value by its size, not its sign', async () => {
    const d = (await loadDetails('q03'))['partial-correlation'];
    const verdict = (partial: number) => pickVerdict(d.interpretingResults.rules, { values: { partial } })?.means;
    expect(verdict(-0.6)).toBe(verdict(0.6));
    expect(verdict(-0.1)).toBe(verdict(0.1));
    expect(verdict(-0.6)).not.toBe(verdict(-0.1));
  });
  it.each(['ordinal-logistic-regression', 'multinomial-logistic-regression'])('%s gives a verdict and finite values when the true effect is negative', async (id) => {
    const d = (await loadDetails('q04'))[id];
    const slider = d.sandbox.params.find((s) => s.min < 0);
    expect(slider, `${id} needs a slider that reaches a negative effect`).toBeDefined();
    const r = await run(id, { [slider!.key]: slider!.min });
    expect(r.banner).toMatch(/→/);
    Object.values(r.o.values).forEach((v) => expect(Number.isFinite(v)).toBe(true));
  });
});
