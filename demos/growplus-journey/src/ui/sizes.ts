// Panel sizes shared by the CSS layout and the camera, so framing always matches what covers the scene.
import type { CSSProperties } from 'react';

export const GAP = 12;
/** Between a floating panel and the window's edge. */
export const EDGE = 16;
export const DOCK_WIDTH = 56;
export const LIST_WIDTH = 320;
export const CAMERA_WIDTH = 88;

/** Phones, upright or on their side, and windows too small for a sheet between the bars: one menu instead of the dock, and no number cards, table or mini-map. */
export const isPhone = (w: number, h: number) => w < 768 || h < 580 || (w < 960 && h < 860);

/** Short windows get a lower header, number cards and batch tracker. */
export const isShort = (h: number) => h < 800;
export const headerHeight = (w: number, h: number) => (isPhone(w, h) || isShort(h) ? 56 : 64);

/** The three number cards at the top left. */
export const kpiWidths = (w: number) => (w >= 1280 ? [188, 176, 312] : w >= 1024 ? [158, 146, 212] : [140, 128, 184]);

/** Room for the table beside the batch tracker. */
export const hasTable = (w: number, h: number) => w >= 1024 && !isPhone(w, h);
export const tableWidth = (w: number) => (w >= 1280 ? 400 : 360);
export const trackerWidth = (w: number, h: number) => Math.min(700, w - 2 * EDGE - (hasTable(w, h) ? tableWidth(w) + GAP : 0));

export type PanelBox = { side: 'right'; width: number } | { side: 'bottom'; height: number };

/** The side panel: a floating card at the right, or a sheet at the bottom where the scene needs the width. */
export function panelBox(w: number, h: number, full: boolean): PanelBox {
  if (w >= 960 || (h < 500 && w >= 640)) return { side: 'right', width: w >= 1280 ? 360 : 340 };
  // On a tablet the number cards and a wider map need more of the height than on a phone.
  const share = isPhone(w, h) ? (full ? 0.56 : 0.42) : full ? 0.44 : 0.36;
  return { side: 'bottom', height: Math.round(h * share) };
}

/** How far the camera pill keeps from the right edge: an open panel pushes it left. */
export function cameraRight(w: number, h: number, panelOpen: boolean) {
  const box = panelBox(w, h, false);
  return EDGE + (panelOpen && box.side === 'right' ? box.width + GAP : 0);
}

/** Where the side panel sits, for the checkpoint, vehicle and trace panels. App.tsx measures --header-h and --bar-top. */
export function panelStyle(w: number, h: number, full: boolean): CSSProperties {
  const box = panelBox(w, h, full);
  const phone = isPhone(w, h);
  if (box.side === 'bottom') {
    // Beside the dock, not over it: phones have none.
    return { left: phone ? 0 : EDGE + DOCK_WIDTH + GAP, right: phone ? 0 : EDGE, bottom: phone ? 'var(--bar-top)' : `calc(var(--bar-top) + ${GAP}px)`, [full ? 'height' : 'maxHeight']: box.height };
  }
  const place = { right: EDGE, width: box.width, top: `calc(var(--header-h) + ${GAP}px)` };
  // At full height it takes the table's place, so it runs down to the window's edge.
  if (full) return { ...place, bottom: hasTable(w, h) ? EDGE : `calc(var(--bar-top) + ${GAP}px)` };
  return { ...place, maxHeight: `calc(100% - var(--header-h) - var(--bar-top) - ${2 * GAP}px)` };
}
