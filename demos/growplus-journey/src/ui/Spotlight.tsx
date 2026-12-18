import { useApp } from '../store';
import { CONTROLS_WIDTH, GAP, drawerBox } from './sizes';
import { useViewport } from './useViewport';

/**
 * With a checkpoint open, the rest of the scene dims and the free area beside the panel becomes a
 * framed window onto the selected machine, as on a product explorer. Purely visual: it never takes clicks.
 */
export function Spotlight() {
  const on = useApp((s) => s.drawerOpen && !s.walk);
  const { w, h } = useViewport();
  const box = drawerBox(w, h);
  if (!on || box.side !== 'left') return null;
  const inset = 22;
  return (
    <div
      aria-hidden="true"
      className="spotlight pointer-events-none absolute z-[15] rounded-2xl"
      style={{
        left: box.width + inset,
        right: CONTROLS_WIDTH + GAP,
        top: `calc(var(--header-h) + ${inset + 30}px)`,
        bottom: `calc(var(--bar-h) + ${inset}px)`,
      }}
      data-testid="spotlight"
    />
  );
}
