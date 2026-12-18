import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import type { LaidOutNode } from '@/lib/tree/layout';
import { Probe } from './Probe';

export type AtlasNodeData = { qc?: string; node: LaidOutNode; onOpen: (id: string) => void; onMove: (id: string, key: string) => void };
export type AtlasFlowNode = Node<AtlasNodeData, 'atlas'>;

function AtlasNodeImpl({ data }: NodeProps<AtlasFlowNode>) {
  const { node, onOpen, onMove, qc = 'var(--accent)' } = data;
  const active = node.state === 'active';
  const root = node.kind === 'root';
  const dim = node.state === 'dim';
  // Dimmed = the box and stripe fade to 25%, but the label stays readable (WCAG AA): opacity on the whole node would fade the text too.
  const fade = (c: string) => `color-mix(in srgb, ${c} 25%, transparent)`;
  const w = active ? 2 : 1;
  const edge = active ? qc : dim ? fade('var(--border)') : 'var(--border)';
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(node.id); }
    else if (e.key.startsWith('Arrow')) { e.preventDefault(); onMove(node.id, e.key); }
  };
  return (
    <div
      role="button" tabIndex={0} data-testid={`node-${node.id}`} data-state={node.state} data-kind={node.kind}
      onClick={() => onOpen(node.id)} onKeyDown={onKeyDown}
      className="atlas-node"
      style={{
        width: '100%', height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: node.badge ? 'column' : 'row', alignItems: node.badge ? 'flex-start' : 'center', justifyContent: node.badge ? 'center' : undefined, gap: node.badge ? 3 : 8, padding: '6px 12px',
        // One value per side (top right bottom left): mixing `border` with `borderLeft` made React drop the colour stripe when `active` changed.
        borderStyle: 'solid', borderWidth: `${w}px ${w}px ${w}px ${root ? w : 5}px`, borderColor: `${edge} ${edge} ${edge} ${root ? edge : dim ? fade(qc) : qc}`,
        borderRadius: node.kind === 'method' ? 999 : 10, background: root ? 'var(--text)' : active ? 'var(--accent-soft)' : dim ? 'transparent' : 'var(--surface)',
        color: root ? 'var(--bg)' : dim ? 'var(--muted)' : 'var(--text)', fontWeight: root || node.kind === 'question' ? 600 : 450,
        // box-shadow, not outline: the outline belongs to .atlas-node:focus-visible.
        boxShadow: node.focus ? '0 0 0 2px var(--bg), 0 0 0 5px var(--text)' : undefined,
        cursor: 'pointer', fontSize: root || node.kind === 'question' ? 14 : 13, lineHeight: 1.25, overflow: 'hidden',
      }}
    >
      <Handle type="target" position={Position.Left} isConnectable={false} style={{ opacity: 0 }} />
      {node.badge && (
        <span style={{ display: 'flex', gap: 6 }}>
          <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 999, border: '1px solid currentColor', whiteSpace: 'nowrap' }}>Stage {node.badge}</span>
          {node.source === 'research' && <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 999, background: 'var(--accent)', color: 'var(--on-accent)', whiteSpace: 'nowrap' }}>New research</span>}
        </span>
      )}
      <span data-testid="leaf-label" style={{ flex: node.badge ? undefined : 1, minWidth: 0 }}>{node.label}</span>
      {node.probe && <Probe kind={node.probe} />}
      {!node.badge && node.source === 'research' && (
        <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 999, background: 'var(--accent)', color: 'var(--on-accent)', whiteSpace: 'nowrap' }}>New research</span>
      )}
      <Handle type="source" position={Position.Right} isConnectable={false} style={{ opacity: 0 }} />
    </div>
  );
}
export const AtlasNode = memo(AtlasNodeImpl);
