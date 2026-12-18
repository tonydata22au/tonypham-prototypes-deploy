// Panel sizes shared by the CSS layout and the camera, so framing always matches what covers the scene.
export const GAP = 12;
export const LIST_WIDTH = 320;
export const CONTROLS_WIDTH = 132; // the floating camera column plus room for labels beside it

export type DrawerBox = { side: 'left'; width: number } | { side: 'bottom'; height: number };

/** The inspector: a flush left-hand panel on desktop and tablet, a bottom sheet on phones. */
export function drawerBox(w: number, h: number): DrawerBox {
  if (w >= 768) return { side: 'left', width: Math.min(400, Math.max(340, Math.round(w * 0.3))) };
  return { side: 'bottom', height: Math.round(h * 0.56) };
}
