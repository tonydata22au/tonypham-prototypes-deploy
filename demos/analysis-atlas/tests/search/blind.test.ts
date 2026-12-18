import { describe, it, expect } from 'vitest';
import { PACKS } from '@/content';
import { PLAYBOOKS } from '@/content/playbooks';
import { buildIndex, search } from '@/lib/search';
import blind from '../fixtures/scenarios-blind.json';

// 30 queries written without seeing the code. Items 0-14 were the dev set (looked at while tuning search).
// Items 15-29 were scored once during fix 1, before the fix-2 tuning, so that half is NO LONGER untouched:
// treat both rates as indicative, not as an unseen measurement. Both are still reported. Never tune concepts or triggers against this file.
type Item = { text: string; expect: string; alsoOk?: string[] };
const items = blind as Item[];
const idx = buildIndex(PACKS, PLAYBOOKS); // the index the palette ships
const DEV = 15;
const hit = (i: Item) => search(i.text, idx).slice(0, 3).some((r) => [i.expect, ...(i.alsoOk ?? [])].includes(r.id));
// BLIND_DEV_ONLY=1 skips the second half, to keep looking at it to a minimum while tuning.
const devOnly = process.env.BLIND_DEV_ONLY === '1';

describe('blind rewordings', () => {
  it('has 30 items', () => expect(items).toHaveLength(30));
  it('dev set (items 0-14): top-3 hit rate, printed', () => {
    const missed = items.slice(0, DEV).filter((i) => !hit(i)).map((i) => i.text);
    console.log(`BLIND dev top-3: ${DEV - missed.length}/${DEV}\nmissed:\n${missed.join('\n')}`);
    expect(DEV - missed.length).toBeGreaterThanOrEqual(7);
  });
  it.skipIf(devOnly)('second half (items 15-29, already scored once): top-3 hit rate, printed', () => {
    const rest = items.slice(DEV);
    const n = rest.filter(hit).length;
    console.log(`BLIND second-half top-3: ${n}/${rest.length}`);
    expect(n).toBeGreaterThanOrEqual(7);
  });
});
