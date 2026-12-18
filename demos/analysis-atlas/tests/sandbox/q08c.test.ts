import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['factor-analysis', 'cca', 'pls', 'correspondence-analysis', 'irt', 'latent-class-analysis'];
const REAL = ['cca', 'pls', 'correspondence-analysis'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q08'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q08c sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('CCA, PLS and correspondence analysis are real; the other three say they are illustrative', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('CCA: a strong link beats chance by a wide margin, and no link leaves only chance', async () => {
    const strong = (await run('cca', { link: 2, noise: 0.4 })).o.values, none = (await run('cca', { link: 0 })).o.values;
    expect(strong.excess).toBeGreaterThan(0.4);
    expect(none.excess).toBeLessThan(0.25);
  });
  it('CCA: with few rows and many columns, luck alone already gives a large canonical correlation', async () => {
    expect((await run('cca', { link: 0, rows: 30, cols: 4 })).o.values.r1).toBeGreaterThan((await run('cca', { link: 0, rows: 150, cols: 4 })).o.values.r1);
  });
  it('PLS: when a loud factor hides the useful one, one PLS component beats one PCA component; with no loud factor they are close', async () => {
    expect((await run('pls', { loud: 4, noise: 0.4 })).o.values.gain).toBeGreaterThan(20);
    expect(Math.abs((await run('pls', { loud: 0, noise: 0.4 })).o.values.gain)).toBeLessThan(15);
  });
  it('correspondence analysis: no pull means the table looks unrelated; a strong pull gives a significant pattern', async () => {
    const flat = (await run('correspondence-analysis', { pull: 0, count: 300 })).o.values, strong = (await run('correspondence-analysis', { pull: 1, count: 800 })).o.values;
    expect(strong.total).toBeGreaterThan(flat.total);
    expect(strong.p).toBeLessThan(0.01);
    expect(flat.p).toBeGreaterThan(0.01);
  });
  it('correspondence analysis: the axis shares add up to 100%', async () => {
    const c = (await run('correspondence-analysis')).o.chart;
    expect(c?.type).toBe('bars');
    if (c?.type === 'bars') expect(c.bars.reduce((s, b) => s + b.value, 0)).toBeCloseTo(100, 6);
  });
  it.each(['factor-analysis', 'irt', 'latent-class-analysis'])('%s: the plain baseline is exact and the method never does worse than it', async (id) => {
    const v = (await run(id)).o.values;
    expect(v.baseline).toBeGreaterThanOrEqual(0);
    expect(v.baseline).toBeLessThanOrEqual(100);
    expect(v.methodScore).toBeGreaterThanOrEqual(v.baseline - 1e-9);
  });
  it('factor analysis helps most when the noise is uneven across columns', async () => {
    expect((await run('factor-analysis', { uneven: 1 })).o.values.gain).toBeGreaterThan((await run('factor-analysis', { uneven: 0 })).o.values.gain);
  });
  it('IRT helps most when items differ a lot', async () => {
    expect((await run('irt', { spread: 2, sharp: 1 })).o.values.gain).toBeGreaterThan((await run('irt', { spread: 0, sharp: 0 })).o.values.gain);
  });
  it('LCA helps most when the hidden types answer very differently', async () => {
    expect((await run('latent-class-analysis', { sep: 1 })).o.values.gain).toBeGreaterThan((await run('latent-class-analysis', { sep: 0.1 })).o.values.gain);
  });
});
