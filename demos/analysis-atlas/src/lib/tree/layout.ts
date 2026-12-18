import dagre from '@dagrejs/dagre';
import type { AtlasGraph, GraphNode } from './graph';
import { childrenOf, pathsTo } from './graph';

export type NodeState = 'active' | 'open' | 'dim' | 'normal';
export type LaidOutNode = { id: string; kind: GraphNode['kind']; label: string; probe?: GraphNode['probe']; source?: GraphNode['source'];
  x: number; y: number; width: number; height: number; state: NodeState; badge?: 1 | 2 | 3; focus?: boolean };
export type LaidOutEdge = { id: string; source: string; target: string; state: NodeState };

export function sizeOf(n: GraphNode): [number, number] {
  switch (n.kind) {
    case 'root': return [240, 72];
    case 'question': return [260, 64];
    case 'decision': return [240, 56];
    case 'answer': return [240, n.probe ? 96 : 64];
    default: return [220, 52];
  }
}

/** Business mode: light every path to every recipe method. `badges` maps method id to its stage; `focus` is a method id. */
/** A lit method leaf carries a stage badge above its label, so it is taller than a plain leaf: nothing shares the label's line. */
export const LIT_LEAF_HEIGHT = 96;

export interface LitSpec { methods: string[]; badges: Record<string, 1 | 2 | 3>; focus?: string }

export function layoutVisible(g: AtlasGraph, openPath: string[], lit?: LitSpec): { nodes: LaidOutNode[]; edges: LaidOutEdge[] } {
  // Lit mode: nodes and edges on a path to a recipe method are active, the 12 questions stay as dim anchors.
  const litNodes = new Set<string>(); const litEdges = new Set<string>();
  for (const m of lit?.methods ?? []) for (const path of pathsTo(g, `m:${m}`)) {
    path.forEach((id, i) => { litNodes.add(id); if (i) litEdges.add(`${path[i - 1]}->${id}`); });
  }
  const sizeFor = (id: string): [number, number] => {
    const n = g.nodes.get(id)!; const [w, h] = sizeOf(n);
    return lit && n.kind === 'method' && lit.badges[id.slice(2)] ? [w, LIT_LEAF_HEIGHT] : [w, h];
  };
  const onPath = lit ? litNodes : new Set(openPath);
  const last = openPath[openPath.length - 1];
  const openKids = new Set(last ? childrenOf(g, last) : []);
  const visible = new Set<string>(['root', ...childrenOf(g, 'root')]);
  if (lit) litNodes.forEach((id) => visible.add(id));
  else {
    for (const id of openPath) for (const c of childrenOf(g, id)) visible.add(c);
    for (const id of openPath) visible.add(id);
  }

  // Landing view (just root) has nothing selected, so every node is plain.
  const none = !!lit && litNodes.size === 0; // empty recipe: nothing to light, so nothing is dimmed
  const stateOf = (id: string): NodeState => lit ? (none ? 'normal' : litNodes.has(id) ? 'active' : 'dim') :
    openPath.length <= 1 ? 'normal' : onPath.has(id) ? 'active' : openKids.has(id) ? 'open' : openPath.length > 1 ? 'dim' : 'normal';

  const d = new dagre.graphlib.Graph();
  d.setGraph({ rankdir: 'LR', nodesep: 20, ranksep: 90 });
  d.setDefaultEdgeLabel(() => ({}));
  const ids = [...visible].filter((id) => g.nodes.has(id));
  // dagre stacks siblings in reverse insertion order, so insert reversed to read top to bottom as declared.
  for (const id of [...ids].reverse()) { const [w, h] = sizeFor(id); d.setNode(id, { width: w, height: h }); }
  const edges: LaidOutEdge[] = [];
  // Only expand root and nodes on the path; other visible nodes show no children.
  for (const id of ids) {
    if (id !== 'root' && !onPath.has(id)) continue;
    for (const c of childrenOf(g, id)) {
      if (!visible.has(c)) continue;
      const eid = `${id}->${c}`;
      edges.push({ id: eid, source: id, target: c, state: lit ? (none ? 'normal' : litEdges.has(eid) ? 'active' : 'dim') : stateOf(c) });
    }
  }
  for (const e of [...edges].reverse()) d.setEdge(e.source, e.target);
  dagre.layout(d);

  const nodes = ids.map((id): LaidOutNode => {
    const n = g.nodes.get(id)!; const p = d.node(id); const [width, height] = sizeFor(id);
    return { id, kind: n.kind, label: n.label, probe: n.probe, source: n.source, x: p.x - width / 2, y: p.y - height / 2, width, height, state: stateOf(id),
      ...(lit && n.kind === 'method' ? { badge: lit.badges[id.slice(2)], focus: lit.focus !== undefined && id === `m:${lit.focus}` } : {}) };
  });
  return { nodes, edges };
}
