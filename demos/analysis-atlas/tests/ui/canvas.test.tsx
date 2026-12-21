// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { buildGraph } from '@/lib/tree/graph';
import { AtlasCanvas } from '@/components/canvas/AtlasCanvas';
import { Probe } from '@/components/canvas/Probe';
import { packs } from '../tree/fixture';

afterEach(cleanup);
const g = buildGraph(packs);

describe('AtlasCanvas', () => {
  it('renders the active state and opens a focused child on Enter', () => {
    const onOpen = vi.fn();
    render(<AtlasCanvas graph={g} openPath={['root', 'q06']} onOpen={onOpen} />);
    expect(screen.getByTestId('node-q06').getAttribute('data-state')).toBe('active');
    const child = screen.getByTestId('node-q06-a');
    child.focus();
    fireEvent.keyDown(child, { key: 'Enter' });
    expect(onOpen).toHaveBeenCalledWith('q06-a');
  });
  it('shows a New research badge on research methods', () => {
    render(<AtlasCanvas graph={g} openPath={['root', 'q06', 'q06-a']} onOpen={() => {}} />);
    expect(screen.getByTestId('node-m:q06-m').textContent).toContain('New research');
  });
});

describe('Probe', () => {
  it('renders an svg with an aria-label', () => {
    const { container } = render(<Probe kind="bell" />);
    expect(container.querySelector('svg')?.getAttribute('aria-label')).toBeTruthy();
  });
});
