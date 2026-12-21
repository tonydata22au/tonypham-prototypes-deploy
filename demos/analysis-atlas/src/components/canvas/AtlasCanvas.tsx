'use client';
import '@xyflow/react/style.css';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Controls, MiniMap, ReactFlow, ReactFlowProvider, useReactFlow, type Edge } from '@xyflow/react';
import type { AtlasGraph } from '@/lib/tree/graph';
import { canonicalPath, childrenOf } from '@/lib/tree/graph';
import { layoutVisible, type LitSpec } from '@/lib/tree/layout';
import { AtlasNode, type AtlasFlowNode, type AtlasNodeData } from './AtlasNode';

const nodeTypes = { atlas: AtlasNode };
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Minimap colour: plain question colour, faded to 25% for dim nodes only when a lit set is shown. */
export function minimapColor(d: AtlasNodeData, lit: boolean): string {
  const c = d.qc ?? 'var(--text)';
  return lit && d.node.state === 'dim' ? `color-mix(in srgb, ${c} 25%, transparent)` : c;
}

export interface AtlasCanvasProps { graph: AtlasGraph; openPath: string[]; onOpen: (id: string) => void; drawerOpen?: boolean; lit?: LitSpec }

function Inner({ graph, openPath, onOpen, drawerOpen, lit }: AtlasCanvasProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const refit = useRef<(duration: number) => void>(() => {});
  const { fitView } = useReactFlow();
  const layout = useMemo(() => layoutVisible(graph, openPath, lit), [graph, openPath, lit]);

  const onMove = useCallback((id: string, key: string) => {
    const parent = graph.parents.get(id)?.find((p) => layout.nodes.some((n) => n.id === p));
    const sibs = parent ? childrenOf(graph, parent).filter((s) => layout.nodes.some((n) => n.id === s)) : [];
    const i = sibs.indexOf(id);
    const target =
      key === 'ArrowDown' ? sibs[i + 1] : key === 'ArrowUp' ? sibs[i - 1] :
      key === 'ArrowLeft' ? parent : childrenOf(graph, id).find((c) => layout.nodes.some((n) => n.id === c));
    if (target) wrap.current?.querySelector<HTMLElement>(`[data-testid="node-${CSS.escape(target)}"]`)?.focus();
  }, [graph, layout]);

  const nodes = useMemo<AtlasFlowNode[]>(() => layout.nodes.map((n) => ({
    id: n.id, type: 'atlas', position: { x: n.x, y: n.y }, width: n.width, height: n.height,
    data: { node: n, onOpen, onMove, qc: n.id === 'root' ? undefined : `var(--${canonicalPath(graph, n.id)[1] ?? 'q01'})` }, draggable: false, connectable: false, focusable: false,
  })), [graph, layout, onOpen, onMove]);
  const edges = useMemo<Edge[]>(() => layout.edges.map((e) => ({
    ...e, type: 'smoothstep', style: { opacity: e.state === 'dim' ? 0.25 : 1, stroke: 'var(--edge)' },
  })), [layout]);

  useEffect(() => {
    // Frame what the reader needs next: on a phone only the last step and its choices (readable zoom), on desktop the whole active trail and the choices.
    // Room is kept for the drawer (520px, md+) so nothing hides behind it. Wait a frame so React Flow has the new nodes.
    const narrow = window.innerWidth < 640;
    const last = openPath[openPath.length - 1];
    // Lit: frame the lit nodes (every active one), not the open trail.
    const focus = lit ? layout.nodes.filter((n) => n.state === 'active').map((n) => ({ id: n.id })) : layout.nodes.filter((n) => (narrow && openPath.length > 1 ? n.id === last : n.state === 'active') || n.state === 'open').map((n) => ({ id: n.id }));
    const side = 24;
    const right = drawerOpen && window.innerWidth >= 768 ? side + 520 : side;
    const run = (duration: number) => void fitView({
      nodes: focus.length ? focus : undefined, duration,
      padding: { top: `${side}px`, bottom: `${side}px`, left: `${side}px`, right: `${right}px` }, minZoom: narrow ? 0.45 : 0.2,
    });
    refit.current = run;
    const raf = requestAnimationFrame(() => run(reduced() ? 0 : 300));
    return () => cancelAnimationFrame(raf);
  }, [layout, openPath, drawerOpen, fitView, lit]);

  // The pane changes size when the cards beside or above it appear, and when the window is resized: frame the same nodes again so none is cut off.
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => refit.current(0)); });
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  return (
    <div ref={wrap} style={{ width: '100%', height: '100%', minHeight: 400 }}>
      <ReactFlow
        nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView
        nodesDraggable={false} nodesConnectable={false} nodesFocusable={false} edgesFocusable={false} elementsSelectable={false}
        minZoom={0.2} proOptions={{ hideAttribution: true }}
      >
        <Controls showInteractive={false} />
        <MiniMap className={drawerOpen ? 'beside-panel' : undefined} pannable zoomable style={{ width: 180, height: 120 }} nodeStrokeWidth={3} nodeBorderRadius={3} ariaLabel="Map overview" nodeColor={(n) => minimapColor(n.data as AtlasNodeData, !!lit)} />
      </ReactFlow>
    </div>
  );
}

export function AtlasCanvas(props: AtlasCanvasProps) {
  return <ReactFlowProvider><Inner {...props} /></ReactFlowProvider>;
}
