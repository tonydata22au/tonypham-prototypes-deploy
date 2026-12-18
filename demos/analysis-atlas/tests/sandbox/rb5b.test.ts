import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['croston', 'theta-method'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q07'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, p, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};
const verdict = async (id: string, metric: string, v: number) =>
  pickVerdict((await loadDetails('q07'))[id].interpretingResults.rules, { values: { [metric]: v } })?.means;

describe('rb5b sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic, finite at the slider ends, is real and gives a verdict', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
    expect(a.d.sandbox.mode).toBe('real');
    expect(a.d.sandbox.headline in a.o.values).toBe(true);
    for (const end of ['min', 'max'] as const) {
      const o = (await run(id, Object.fromEntries(a.d.sandbox.params.map((s) => [s.key, s[end]])))).o;
      for (const [k, v] of Object.entries(o.values)) expect(Number.isFinite(v), `${id} ${k} at ${end}`).toBe(true);
    }
  });
  it('SBA forecast is (1 - alpha / 2) times the classic forecast', async () => {
    const { o, p } = await run('croston', { alpha: 0.3 });
    expect(o.values.sba).toBeCloseTo((1 - p.alpha / 2) * o.values.classic, 9);
    expect(o.values.factor).toBeCloseTo(0.85, 12);
  });
  it('classic Croston overstates demand on average and SBA sits below it', async () => {
    const { o } = await run('croston', { alpha: 0.3, zeros: 0.7 });
    expect(o.values.classicBias).toBeGreaterThan(0);
    expect(o.values.sbaBias).toBeLessThan(o.values.classicBias);
  });
  it('Theta forecast is the SES level plus half the slope times the drift term', async () => {
    const { o } = await run('theta-method', { horizon: 1 });
    expect(o.values.forecast1).toBeCloseTo(o.values.level + 0.5 * o.values.slope * o.values.drift, 9);
  });
  it('Theta beats plain SES on a steady climb', async () => {
    expect((await run('theta-method', { trend: 2, noise: 1 })).o.values.gain).toBeGreaterThan(10);
  });
});

describe('rb5b verdict rules for negative values', () => {
  it('croston: a bias of -8 fires the understate rule, -2 the close rule, +8 the overstate rule', async () => {
    const [low, mid, high] = [await verdict('croston', 'classicBias', -8), await verdict('croston', 'classicBias', -2), await verdict('croston', 'classicBias', 8)];
    expect(new Set([low, mid, high]).size).toBe(3);
    expect(await verdict('croston', 'classicBias', 2)).toBe(mid);
  });
  it('theta: a gain of -20 fires a different rule from -2 and +20', async () => {
    const [low, mid, high] = [await verdict('theta-method', 'gain', -20), await verdict('theta-method', 'gain', -2), await verdict('theta-method', 'gain', 20)];
    expect(new Set([low, mid, high]).size).toBe(3);
  });
});
