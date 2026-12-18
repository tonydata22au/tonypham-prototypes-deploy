import { describe, it, expect } from 'vitest';
import { PACKS } from '@/content';
import { PLAYBOOKS } from '@/content/playbooks';
import { buildIndex, search } from '@/lib/search';
import held from '../fixtures/scenarios-heldout.json';

type Item = { text: string; expect: string | { stopAt: string; methods: string[] } };
const items = held as Item[];
const idx = buildIndex(PACKS, PLAYBOOKS); // the index the palette ships; `search` returns technique and node results only

function passes(it: Item): boolean {
  const r = search(it.text, idx);
  const top3 = r.slice(0, 3).map((x) => x.id);
  if (typeof it.expect === 'string') return top3.includes(it.expect);
  return r[0]?.kind === 'node' && it.expect.methods.every((m) => top3.includes(m));
}

describe('held-out rewordings', () => {
  it('has 40 items', () => expect(items).toHaveLength(40));
  it('finds the expected method in the top 3 for at least 36 of 40', () => {
    const failed = items.filter((i) => !passes(i)).map((i) => i.text);
    expect(items.length - failed.length, `failed:\n${failed.join('\n')}`).toBeGreaterThanOrEqual(36);
  });
});
