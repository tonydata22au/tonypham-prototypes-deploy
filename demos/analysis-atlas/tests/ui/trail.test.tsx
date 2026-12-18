// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { buildGraph } from '@/lib/tree/graph';
import { Trail } from '@/components/trail/Trail';
import { packs } from '../tree/fixture';

afterEach(cleanup);
const g = buildGraph(packs);
describe('Trail', () => {
  it('reads labels as a sentence and jumps on click', () => {
    const onJump = vi.fn();
    render(<Trail graph={g} path={['root', 'q06', 'q06-a', 'm:q06-m']} onJump={onJump} />);
    expect(screen.getByRole('navigation').textContent).toContain('Question q06 → A → Method q06');
    expect(screen.getByText('Method q06').tagName).toBe('STRONG');
    fireEvent.click(screen.getByText('Question q06'));
    expect(onJump).toHaveBeenCalledWith(1);
  });
});
