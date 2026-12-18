import { describe, it, expect } from 'vitest';
import { PACKS } from '@/content';
import checklistJson from '@/content/checklist.json';
import { validatePacks, type Checklist } from '@/content/validate';

const QS = ['q01', 'q02', 'q03', 'q04'];
const full = checklistJson as Checklist;
// Only q01-q04, with the q10 cross-link dropped (q10 is another task).
const scoped: Checklist = {
  ...full,
  methods: full.methods.filter((m) => QS.includes(m.question)).map(({ alsoUnder: _a, ...m }) => m),
};
const packs = PACKS.filter((p) => QS.includes(p.id));

describe('q01-q04 packs', () => {
  it('registers the four packs in order', () => expect(packs.map((p) => p.id)).toEqual(QS));
  it('passes the content validator', () => expect(validatePacks(packs, scoped)).toEqual([]));
  it('owns kriging under q04', () => expect(packs.find((p) => p.id === 'q04')?.methods.map((m) => m.id)).toContain('kriging'));
  it('reaches Spearman from q03 through decision nodes', () => {
    const q03 = packs.find((p) => p.id === 'q03')!;
    expect(q03.nodes.some((n) => n.children.includes('m:spearman'))).toBe(true);
  });
});
