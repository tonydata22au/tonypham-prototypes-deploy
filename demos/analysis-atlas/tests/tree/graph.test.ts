import { describe, it, expect } from 'vitest';
import { buildGraph, pathsTo, canonicalPath, childrenOf } from '@/lib/tree/graph';
import type { QuestionPack, MethodStub } from '@/content/types';

const stub = (id: string, question: 'q04' | 'q10'): MethodStub =>
  ({ id, name: id.toUpperCase(), aliases: [], question, summary: '', triggers: [], source: 'brief' });

const packs: QuestionPack[] = [
  { id: 'q04', title: 'Space', question: 'Where?', icon: 'map',
    nodes: [
      { id: 'q04', kind: 'question', label: 'Where?', children: ['q04-a'] },
      { id: 'q04-a', kind: 'answer', label: 'Points', children: ['m:kriging'] },
    ],
    methods: [stub('kriging', 'q04')] },
  { id: 'q10', title: 'Predict', question: 'What next?', icon: 'x',
    nodes: [
      { id: 'q10', kind: 'question', label: 'What next?', children: ['q10-a'] },
      { id: 'q10-a', kind: 'decision', label: 'Map it?', children: ['m:kriging', 'm:other'] },
    ],
    methods: [stub('other', 'q10')] },
];

describe('tree graph', () => {
  const g = buildGraph(packs);
  it('picks the q04 path for a method on two paths', () => {
    expect(canonicalPath(g, 'kriging')).toEqual(['root', 'q04', 'q04-a', 'm:kriging']);
    expect(canonicalPath(g, 'm:kriging')[1]).toBe('q04');
  });
  it('finds every path', () => expect(pathsTo(g, 'm:kriging')).toHaveLength(2));
  it('returns [] for unknown ids', () => {
    expect(canonicalPath(g, 'unknown')).toEqual([]);
    expect(pathsTo(g, 'nope')).toEqual([]);
    expect(childrenOf(g, 'nope')).toEqual([]);
  });
  it('lists root children and builds method leaves', () => {
    expect(childrenOf(g, 'root')).toEqual(['q04', 'q10']);
    expect(g.nodes.get('m:kriging')).toMatchObject({ kind: 'method', label: 'KRIGING', source: 'brief', children: [] });
    expect(g.parents.get('m:kriging')).toEqual(['q04-a', 'q10-a']);
  });
});
