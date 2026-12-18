import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['two-proportion-z-test', 'sample-size-calculation', 'sample-ratio-check', 'bootstrap-ci', 'permutation-test', 'effect-size', 'wilson-interval', 'holm-correction', 'dunnetts-test', 'games-howell', 'repeated-measures-anova', 'survey-design-estimation'];
const REAL = ['two-proportion-z-test', 'sample-size-calculation', 'sample-ratio-check', 'effect-size', 'wilson-interval', 'holm-correction'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q02'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('rb2 sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only the tested-against-reference ones are real', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('effect size reads a large negative gap the same as a large positive one', async () => {
    const neg = await run('effect-size', { gap: -20 }), pos = await run('effect-size', { gap: 20 });
    expect(neg.o.values.d).toBeLessThan(0);
    expect(neg.banner.split('→')[1]).toBe(pos.banner.split('→')[1]);
    expect(neg.banner).toMatch(/large/);
  });
  it('every slider extreme gives finite headline numbers', async () => {
    for (const id of IDS) {
      const d = (await loadDetails('q02'))[id];
      for (const s of d.sandbox.params) for (const v of [s.min, s.max]) {
        const o = (await run(id, { [s.key]: v })).o;
        expect(Number.isFinite(o.values[d.sandbox.headline]), `${id} ${s.key}=${v}`).toBe(true);
      }
    }
  });
});
