import { describe, it, expect } from 'vitest';
import { PACKS } from '@/content';
import checklistJson from '@/content/checklist.json';
import { validatePacks, type Checklist } from '@/content/validate';

const QS = ['q05', 'q06', 'q07', 'q08'];
const ALL = [...QS, 'q01', 'q02', 'q03', 'q04'];
const full = checklistJson as Checklist;
// q06 links to q02 methods, so validate q01-q08 together (q10 cross-link dropped: that task comes later).
const scoped: Checklist = {
  ...full,
  methods: full.methods.filter((m) => ALL.includes(m.question)).map(({ alsoUnder: _a, ...m }) => m),
};
const packs = PACKS.filter((p) => QS.includes(p.id));

describe('q05-q08 packs', () => {
  it('registers the four packs in order', () => expect(packs.map((p) => p.id)).toEqual(QS));
  it('passes the content validator', () => expect(validatePacks(PACKS.filter((p) => ALL.includes(p.id)), scoped)).toEqual([]));
  it('keeps the pinned q06 node ids', () => {
    const q06 = packs.find((p) => p.id === 'q06')!;
    const by = new Map(q06.nodes.map((n) => [n.id, n]));
    const kids = (id: string) => by.get(id)?.children;
    expect(kids('q06')).toEqual(['q06-ab-test']);
    expect(by.get('q06-ab-test')?.label).toBe('Could you run an A/B test?');
    expect(kids('q06-ab-test')).toContain('q06-ab-test-no');
    expect(kids('q06-ab-test-no')?.[0]).toBe('q06-before-after'); // first child keeps the checkout path canonical
    expect(by.get('q06-before-after')?.label).toBe('Do you have numbers from before and after the change?');
    expect(kids('q06-before-after')).toContain('q06-before-after-yes');
    expect(kids('q06-before-after-yes')).toEqual(['q06-comparison-group']);
    expect(by.get('q06-comparison-group')?.label).toBe("Is there a group that didn't get the change?");
    expect(kids('q06-comparison-group')).toEqual(['q06-comparison-group-yes', 'q06-comparison-group-no']);
    expect(kids('q06-comparison-group-yes')).toEqual(['m:difference-in-differences']);
    expect(kids('q06-comparison-group-no')).toEqual(['m:interrupted-time-series']);
  });
});
