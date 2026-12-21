import { describe, it, expect } from 'vitest';
import { PACKS } from '@/content';
import { PLAYBOOKS } from '@/content/playbooks';
import { buildIndex, searchGrouped } from '@/lib/search';
import dev from '../fixtures/intent-dev.json';
import scenarios from '../fixtures/scenarios.json';

type Q = { text: string; intent: 'playbook' | 'technique'; expect?: string };
const idx = buildIndex(PACKS, PLAYBOOKS);
const shown = (q: string) => { const g = searchGrouped(q, idx); return g.playbooksFirst ? [...g.playbooks, ...g.methods] : [...g.methods, ...g.playbooks]; };

// Development set for the playbook group: written without sight of the code and used to tune. The blind sets stay untouched.
describe('intent dev set', () => {
  const pbQs = (dev as Q[]).filter((q) => q.intent === 'playbook');
  const techQs = (dev as Q[]).filter((q) => q.intent === 'technique');
  it('has 48 business and 40 statistical queries', () => {
    expect(pbQs).toHaveLength(48);
    expect(techQs).toHaveLength(40);
  });
  it('shows the right playbook in the top 3 rows for at least 42 of 48 business queries', () => {
    const n = pbQs.filter((q) => shown(q.text).slice(0, 3).some((r) => r.kind === 'playbook' && r.id === q.expect)).length;
    console.log(`DEV playbook top-3: ${n}/48`);
    expect(n).toBeGreaterThanOrEqual(42);
  });
  it('lifts the playbook group for at most 4 of 40 statistical queries', () => {
    const n = techQs.filter((q) => searchGrouped(q.text, idx).playbooksFirst).length;
    console.log(`DEV technique lifts: ${n}/40`);
    expect(n).toBeLessThanOrEqual(4);
  });
  it('lifts the playbook group for at most 3 of the 20 long technique scenarios', () => {
    const n = (scenarios as { text: string }[]).filter((q) => searchGrouped(q.text, idx).playbooksFirst).length;
    console.log(`SCENARIO lifts: ${n}/20`);
    expect(scenarios).toHaveLength(20);
    expect(n).toBeLessThanOrEqual(3);
  });
});
