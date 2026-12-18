// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import { ReactFlowProvider } from '@xyflow/react';
import { AtlasNode } from '@/components/canvas/AtlasNode';
import { minimapColor } from '@/components/canvas/AtlasCanvas';
import type { LaidOutNode } from '@/lib/tree/layout';

afterEach(cleanup);
const base: LaidOutNode = { id: 'm:a', kind: 'method', label: 'A', x: 0, y: 0, width: 220, height: 52, state: 'active' };
const draw = (node: LaidOutNode) => render(
  <ReactFlowProvider><AtlasNode {...({ data: { node, onOpen: vi.fn(), onMove: vi.fn(), qc: 'var(--q03)' } } as unknown as ComponentProps<typeof AtlasNode>)} /></ReactFlowProvider>,
);

describe('AtlasNode lit drawing', () => {
  it('shows the stage as text', () => {
    draw({ ...base, badge: 2 });
    expect(screen.getByText('Stage 2')).toBeTruthy();
  });
  it('draws the ring on the focus leaf only, without an inline outline', () => {
    draw({ ...base, focus: true });
    draw({ ...base, id: 'm:b', focus: false });
    const a = screen.getByTestId('node-m:a'); const b = screen.getByTestId('node-m:b');
    expect(a.style.boxShadow).not.toBe('');
    expect(b.style.boxShadow).toBe('');
    expect(a.style.outline).toBe(''); // the outline is left to .atlas-node:focus-visible
  });
});

describe('minimapColor', () => {
  const d = (state: LaidOutNode['state'], qc?: string) => ({ node: { ...base, state }, qc }) as never;
  it('without lit matches the pre-Task-11 colour for every state', () => {
    for (const st of ['active', 'open', 'dim', 'normal'] as const) {
      expect(minimapColor(d(st, 'var(--q03)'), false)).toBe('var(--q03)');
      expect(minimapColor(d(st), false)).toBe('var(--text)');
    }
  });
  it('with lit fades only dim nodes to 25%', () => {
    expect(minimapColor(d('dim', 'var(--q03)'), true)).toBe('color-mix(in srgb, var(--q03) 25%, transparent)');
    expect(minimapColor(d('active', 'var(--q03)'), true)).toBe('var(--q03)');
  });
});
