import { describe, it, expect } from 'vitest';
import { PACKS, loadDetails } from '@/content';
import { deepText } from '@/lib/search/deep-text';
import stored from '@/content/search-text.json';

describe('search-text.json', () => {
  it('matches the method details (run npm run build:search-text after editing details)', async () => {
    const all = Object.assign({}, ...(await Promise.all(PACKS.map((p) => loadDetails(p.id)))));
    const fresh = Object.fromEntries(Object.keys(all).sort().map((id) => [id, deepText(all[id])]));
    expect(stored).toEqual(fresh);
  });
});
