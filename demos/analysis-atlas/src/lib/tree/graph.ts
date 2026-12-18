import type { QuestionPack, TreeNode } from '@/content/types';

export type GraphNode = Omit<TreeNode, 'kind'> & { kind: TreeNode['kind'] | 'root' | 'method'; source?: 'brief' | 'research' };
export type AtlasGraph = { nodes: Map<string, GraphNode>; parents: Map<string, string[]> };

export function buildGraph(packs: QuestionPack[]): AtlasGraph {
  const nodes = new Map<string, GraphNode>();
  const parents = new Map<string, string[]>();
  const stubs = new Map(packs.flatMap((p) => p.methods).map((m) => [m.id, m] as const));
  const link = (from: string, to: string) => parents.set(to, [...(parents.get(to) ?? []), from]);

  nodes.set('root', { id: 'root', kind: 'root', label: 'What do you want to find out?', children: packs.map((p) => p.id) });
  for (const p of packs) link('root', p.id);
  for (const p of packs) {
    for (const n of p.nodes) {
      nodes.set(n.id, n);
      for (const c of n.children) {
        link(n.id, c);
        if (c.startsWith('m:') && !nodes.has(c)) {
          const s = stubs.get(c.slice(2));
          nodes.set(c, { id: c, kind: 'method', label: s?.name ?? c.slice(2), source: s?.source, children: [] });
        }
      }
    }
  }
  return { nodes, parents };
}

export const childrenOf = (g: AtlasGraph, id: string): string[] => g.nodes.get(id)?.children ?? [];

/** All root-first paths to nodeId, in pack order then child order. */
export function pathsTo(g: AtlasGraph, nodeId: string): string[][] {
  if (!g.nodes.has(nodeId)) return [];
  const out: string[][] = [];
  const walk = (id: string, path: string[]) => {
    const here = [...path, id];
    if (id === nodeId) return void out.push(here);
    for (const c of childrenOf(g, id)) if (!path.includes(c)) walk(c, here);
  };
  walk('root', []);
  return out;
}

/** First path in pack order; a bare method id resolves to `m:<id>`. */
export function canonicalPath(g: AtlasGraph, idOrMethodId: string): string[] {
  const id = g.nodes.has(idOrMethodId) ? idOrMethodId : `m:${idOrMethodId}`;
  return pathsTo(g, id)[0] ?? [];
}
