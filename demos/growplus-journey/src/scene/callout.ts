// Where the walkthrough caption sits on tablets and desktops: in a bubble beside the thing it describes,
// joined to it by a short line, so viewers read the words without looking away from the action.

export type Side = 'right' | 'left' | 'above' | 'below';
export interface Pt {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Screen area the bubble may use: inside the canvas, above the walkthrough controls. */
export interface Free {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Pixels between the part and the bubble's nearest edge: room for the line, and the part stays uncovered. */
export const CALLOUT_GAP = 56;
const CORNER = 18; // the line never leaves from a rounded corner

const hits = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A side other than the one in use must fit with this much room to spare, so the bubble does not flip at an edge. */
const SWITCH_MARGIN = 32;

/**
 * The bubble's top-left corner and side. Tries `first` (the shot's preferred side), then right, left, above and
 * below; the first that fits inside `free` without covering `avoid` wins. `prefer` is the side in use: leaving
 * it needs SWITCH_MARGIN to spare, from the edges and from `avoid`, so the bubble does not flip back and forth.
 * `fit` is false when nothing fitted and the bubble was simply kept on screen.
 */
export function placeCallout(
  anchor: Pt,
  size: { w: number; h: number },
  free: Free,
  avoid: Rect[],
  prefer: Side | null,
  gap = CALLOUT_GAP,
  first: Side = 'right',
): { x: number; y: number; side: Side; fit: boolean } {
  const { w, h } = size;
  const order = [first, ...(['right', 'left', 'above', 'below'] as Side[]).filter((s) => s !== first)];
  for (const side of order) {
    const m = prefer && side !== prefer ? SWITCH_MARGIN : 0;
    const sideways = side === 'right' || side === 'left';
    const x = side === 'right' ? anchor.x + gap : side === 'left' ? anchor.x - gap - w : clamp(anchor.x - w / 2, free.left, free.right - w);
    const y = sideways ? clamp(anchor.y - h / 2, free.top, free.bottom - h) : side === 'above' ? anchor.y - gap - h : anchor.y + gap;
    const r = { x, y, w, h };
    if (x < free.left + m || x + w > free.right - m || y < free.top + (sideways ? 0 : m) || y + h > free.bottom - (sideways ? 0 : m)) continue;
    if (avoid.some((a) => hits(r, { x: a.x - m, y: a.y - m, w: a.w + 2 * m, h: a.h + 2 * m }))) continue;
    return { x, y, side, fit: true };
  }
  // Nothing fits (a tiny window): keep it on screen to the right, even if it covers part of the scene.
  return { x: clamp(anchor.x + gap, free.left, free.right - w), y: clamp(anchor.y - h / 2, free.top, free.bottom - h), side: 'right', fit: false };
}

/** Where the line leaves the bubble `box` on `side`, relative to the bubble's top-left corner. */
export function attachPoint(side: Side, box: Rect, anchor: Pt): Pt {
  const across = (v: number, len: number) => clamp(v, CORNER, len - CORNER);
  if (side === 'right') return { x: 0, y: across(anchor.y - box.y, box.h) };
  if (side === 'left') return { x: box.w, y: across(anchor.y - box.y, box.h) };
  if (side === 'above') return { x: across(anchor.x - box.x, box.w), y: box.h };
  return { x: across(anchor.x - box.x, box.w), y: 0 };
}

const shared = (a: number, aLen: number, b: number, bLen: number) => Math.max(0, Math.min(a + aLen / 2, b + bLen / 2) - Math.max(a - aLen / 2, b - bLen / 2));

/** Square pixels of `box` that lie under `taken`: 0 means it is free. Unlike the bubble's, these boxes are given by their centre. */
export const coveredArea = (box: Rect, taken: Rect[]) => taken.reduce((sum, t) => sum + shared(box.x, box.w, t.x, t.w) * shared(box.y, box.h, t.y, t.h), 0);

/** Where a label goes: the first spot where it is free, or else the one where least of it is covered. */
export function pickSpot(spots: number[][], boxAt: (spot: number[]) => Rect, taken: Rect[]): number[] {
  let best = spots[0];
  let least = Infinity;
  for (const spot of spots) {
    const covered = coveredArea(boxAt(spot), taken);
    if (covered < least) [best, least] = [spot, covered];
    if (!covered) break;
  }
  return best;
}
