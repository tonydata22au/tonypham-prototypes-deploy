// Pure view math for one fixed-heading orthographic camera. No Three.js here, so it is unit-testable.

export type V3 = [number, number, number];

export const AZIMUTH = Math.PI / 4; // fixed heading: "toward the store" always means the same screen direction
export const ELEVATION = (46 * Math.PI) / 180;
export const CAMERA_DISTANCE = 600;

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** dir points from the look-at point back toward the camera; right and up span the view plane. */
export const DIR: V3 = [Math.sin(AZIMUTH) * Math.cos(ELEVATION), Math.sin(ELEVATION), Math.cos(AZIMUTH) * Math.cos(ELEVATION)];
export const RIGHT: V3 = norm(cross([0, 1, 0], DIR));
export const UP: V3 = cross(DIR, RIGHT);

export interface P2 {
  x: number;
  y: number;
}

/** A view is the view-plane point at the viewport centre plus pixels per world unit. */
export interface View {
  x: number;
  y: number;
  zoom: number;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Viewport {
  width: number;
  height: number;
  insets: Insets;
}

export interface Rect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface ZoomLimits {
  min: number;
  max: number;
}

export const toViewPlane = (p: V3): P2 => ({ x: dot(p, RIGHT), y: dot(p, UP) });

export function cameraPosition(v: View): V3 {
  return [0, 1, 2].map((i) => RIGHT[i] * v.x + UP[i] * v.y + DIR[i] * CAMERA_DISTANCE) as V3;
}

export function boundsOf(points: V3[]): Rect {
  const r: Rect = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const p of points) {
    const q = toViewPlane(p);
    r.minX = Math.min(r.minX, q.x);
    r.maxX = Math.max(r.maxX, q.x);
    r.minY = Math.min(r.minY, q.y);
    r.maxY = Math.max(r.maxY, q.y);
  }
  return r;
}

export function usable(vp: Viewport) {
  const w = Math.max(1, vp.width - vp.insets.left - vp.insets.right);
  const h = Math.max(1, vp.height - vp.insets.top - vp.insets.bottom);
  return { w, h, cx: vp.insets.left + w / 2, cy: vp.insets.top + h / 2 };
}

export function viewToPixel(v: View, vp: Viewport, p: P2): P2 {
  return { x: vp.width / 2 + (p.x - v.x) * v.zoom, y: vp.height / 2 - (p.y - v.y) * v.zoom };
}

export function pixelToViewPlane(v: View, vp: Viewport, px: number, py: number): P2 {
  return { x: v.x + (px - vp.width / 2) / v.zoom, y: v.y - (py - vp.height / 2) / v.zoom };
}

/** The view that puts `p` at the centre of the usable rectangle at the given zoom. */
export function focusView(p: P2, zoom: number, vp: Viewport): View {
  const u = usable(vp);
  return { x: p.x - (u.cx - vp.width / 2) / zoom, y: p.y + (u.cy - vp.height / 2) / zoom, zoom };
}

/** Zoom that fits a rectangle of view-plane size w × h inside the usable area with a margin. */
export function zoomToFit(w: number, h: number, vp: Viewport, margin = 0.05): number {
  const u = usable(vp);
  return Math.min(u.w / w, u.h / h) * (1 - margin);
}

export function fitView(b: Rect, vp: Viewport, margin = 0.05): View {
  const zoom = zoomToFit(b.maxX - b.minX, b.maxY - b.minY, vp, margin);
  return focusView({ x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 }, zoom, vp);
}

export const clampZoom = (z: number, l: ZoomLimits) => Math.min(l.max, Math.max(l.min, z));

/** Keep the view centre over the world so a viewer can never pan into empty space. */
export function clampView(v: View, b: Rect, l: ZoomLimits): View {
  return { x: Math.min(b.maxX, Math.max(b.minX, v.x)), y: Math.min(b.maxY, Math.max(b.minY, v.y)), zoom: clampZoom(v.zoom, l) };
}

export function panByPixels(v: View, dx: number, dy: number): View {
  return { x: v.x - dx / v.zoom, y: v.y + dy / v.zoom, zoom: v.zoom };
}

/** Zoom about a screen point so the world point under it stays put. */
export function zoomAtPixel(v: View, vp: Viewport, px: number, py: number, factor: number, l: ZoomLimits): View {
  const w = pixelToViewPlane(v, vp, px, py);
  const zoom = clampZoom(v.zoom * factor, l);
  return { x: w.x - (px - vp.width / 2) / zoom, y: w.y + (py - vp.height / 2) / zoom, zoom };
}

/** Top-down map coordinates, turned so the map matches the screen: u points right, w toward the viewer. */
export const toMap = (x: number, z: number): { u: number; w: number } => ({ u: (x - z) / Math.SQRT2, w: (x + z) / Math.SQRT2 });

/**
 * The patch of ground the whole canvas shows, in map coordinates. With a fixed heading and an
 * orthographic camera it is always a rectangle: screen x runs along u, screen y along w.
 */
export function groundRect(v: View, vp: Viewport) {
  const a = pixelToViewPlane(v, vp, 0, 0);
  const b = pixelToViewPlane(v, vp, vp.width, vp.height);
  const s = Math.sin(ELEVATION); // a step up the screen covers 1 / sin(elevation) of ground
  return { minU: a.x, maxU: b.x, minW: -a.y / s, maxW: -b.y / s };
}

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Interpolate zoom in log space so a zoom-in feels as even as a zoom-out. */
export function lerpView(a: View, b: View, t: number): View {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, zoom: Math.exp(Math.log(a.zoom) + (Math.log(b.zoom) - Math.log(a.zoom)) * t) };
}
