import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['tf-idf', 'lda-topic-model', 'bertopic', 'ner', 'aspect-based-sentiment', 'embedding-clustering', 'thematic-analysis', 'grounded-theory', 'qca',
  'delphi-method', 'setfit', 'zero-shot-classification', 'llm-annotation'];
const REAL = ['tf-idf'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q11'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q11a sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only TF-IDF is real', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('TF-IDF: a word planted in every document scores below a word planted in a few', async () => {
    const v = (await run('tf-idf')).o.values;
    expect(v.rareWeight).toBeGreaterThan(v.commonWeight);
    expect(v.ratio).toBeGreaterThan(1);
  });
  it('TF-IDF: more documents make a rare word stand out more', async () => {
    const few = (await run('tf-idf', { docs: 10 })).o.values, many = (await run('tf-idf', { docs: 60 })).o.values;
    expect(many.rareWeight).toBeGreaterThanOrEqual(few.rareWeight - 1e-9);
  });
  it.each(IDS.filter((i) => !REAL.includes(i)))('%s: the method never does worse than the plain baseline', async (id) => {
    expect((await run(id)).o.values.gain).toBeGreaterThanOrEqual(-1e-9);
  });
});
