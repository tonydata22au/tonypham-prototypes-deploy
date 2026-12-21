import { describe, it, expect } from 'vitest';
import { buildGraph, childrenOf } from '@/lib/tree/graph';
import { layoutVisible } from '@/lib/tree/layout';

import { packs } from './fixture';
const g = buildGraph(packs);

describe('layoutVisible', () => {
  it('shows root + 12 questions, all normal', () => {
    const { nodes } = layoutVisible(g, ['root']);
    expect(nodes).toHaveLength(13);
    expect(nodes.every((n) => n.state === 'normal')).toBe(true);
  });
  it('marks active, open and dim states', () => {
    const { nodes } = layoutVisible(g, ['root', 'q06']);
    const s = (id: string) => nodes.find((n) => n.id === id)?.state;
    expect(s('q06')).toBe('active');
    expect(s('root')).toBe('active');
    expect(s('q06-a')).toBe('open');
    expect(s('q06-b')).toBe('open');
    expect(s('q01')).toBe('dim');
  });
  it('puts ranks left to right with unique x per rank', () => {
    const { nodes } = layoutVisible(g, ['root', 'q06']);
    const x = (id: string) => nodes.find((n) => n.id === id)!.x;
    expect(x('root')).toBeLessThan(x('q06'));
    expect(x('q06')).toBeLessThan(x('q06-a'));
    const qs = nodes.filter((n) => n.kind === 'question').map((n) => n.x);
    expect(new Set(qs).size).toBe(1);
  });
  it('keeps declared order top to bottom', () => {
    for (const path of [['root'], ['root', 'q06']]) {
      const { nodes } = layoutVisible(g, path);
      for (const p of nodes) {
        if (p.id !== 'root' && !path.includes(p.id)) continue;
        const ys = childrenOf(g, p.id).map((c) => nodes.find((n) => n.id === c)).filter(Boolean).map((n) => n!.y);
        expect(ys).toEqual([...ys].sort((a, b) => a - b));
      }
    }
  });
  it('uses pinned sizes', () => {
    const { nodes } = layoutVisible(g, ['root', 'q06']);
    const n = (id: string) => nodes.find((x) => x.id === id)!;
    expect([n('root').width, n('root').height]).toEqual([240, 72]);
    expect([n('q01').width, n('q01').height]).toEqual([260, 64]);
    expect([n('q06-a').width, n('q06-a').height]).toEqual([240, 64]);
    expect(n('q06-b').height).toBe(96);
  });
  it('returns edges between visible nodes with a state', () => {
    const { edges } = layoutVisible(g, ['root', 'q06']);
    expect(edges.find((e) => e.id === 'root->q06')?.state).toBe('active');
    expect(edges.find((e) => e.id === 'q06->q06-a')?.state).toBe('open');
  });
});
