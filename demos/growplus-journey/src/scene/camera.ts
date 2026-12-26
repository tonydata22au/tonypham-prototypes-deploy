// Pure view math for one camera with a fixed heading. It has two poses: the bird's-eye map, and a low angle with
// real depth that shows one site close up. Moves glide between them. No Three.js at run time, so it is unit-testable.
import type { PerspectiveCamera } from 'three';

export type V3 = [number, number, number];

/** How low the camera sits: 0 is the bird's-eye map, 1 the low angle; a move passes through the values between. */
export const AERIAL = 0;
export const LOW = 1;
const AZIMUTH = Math.PI / 4; // fixed heading: "toward the store" always means the same screen direction
/** Degrees above the ground, and the lens angle from top to bottom. The map's tiny lens angle keeps far sites as large as near ones. */
const ELEVATION = [46, 25];
const LENS = [1.5, 30];

const rad = (deg: number) => (deg * Math.PI) / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export interface P2 {
  x: number;
  y: number;
}

/** The world point in focus, its scale in pixels per metre, how low the camera is, and where the point sits: pixels from the canvas centre. */
export interface View {
  x: number;
  y: number;
  z: number;
  zoom: number;
  low: number;
  sx: number;
  sy: number;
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

export interface ZoomLimits {
  min: number;
  max: number;
}

/** `dir` points from the focus back to the camera; `right` and `up` span the picture. */
function axes(low: number) {
  const el = rad(mix(ELEVATION[0], ELEVATION[1], low));
  const [sa, ca] = [Math.sin(AZIMUTH), Math.cos(AZIMUTH)];
  const [se, ce] = [Math.sin(el), Math.cos(el)];
  return { dir: [sa * ce, se, ca * ce] as V3, right: [ca, 0, -sa] as V3, up: [-sa * se, ce, -ca * se] as V3 };
}
/** Lens length in pixels. */
const focal = (low: number, height: number) => height / 2 / Math.tan(rad(mix(LENS[0], LENS[1], low)) / 2);
const distance = (v: View, height: number) => focal(v.low, height) / v.zoom;

export function usable(vp: Viewport) {
  const w = Math.max(1, vp.width - vp.insets.left - vp.insets.right);
  const h = Math.max(1, vp.height - vp.insets.top - vp.insets.bottom);
  return { w, h, cx: vp.insets.left + w / 2, cy: vp.insets.top + h / 2 };
}

/** Points the Three.js camera. Shifting the lens, not the camera, keeps upright things upright beside a panel. */
export function aimCamera(cam: PerspectiveCamera, v: View, vp: { width: number; height: number }) {
  const { dir } = axes(v.low);
  const d = distance(v, vp.height);
  cam.fov = mix(LENS[0], LENS[1], v.low);
  cam.aspect = vp.width / vp.height;
  cam.near = Math.max(d * 0.05, d - 300);
  cam.far = d + 700;
  cam.setViewOffset(vp.width, vp.height, -v.sx, -v.sy, vp.width, vp.height);
  cam.position.set(v.x + dir[0] * d, v.y + dir[1] * d, v.z + dir[2] * d);
  cam.lookAt(v.x, v.y, v.z);
  cam.updateMatrixWorld();
}

export function toPixel(v: View, vp: Viewport, p: V3): P2 {
  const { dir, right, up } = axes(v.low);
  const rel: V3 = [p[0] - v.x, p[1] - v.y, p[2] - v.z];
  const scale = v.zoom / (1 - dot(rel, dir) / distance(v, vp.height));
  return { x: vp.width / 2 + v.sx + dot(rel, right) * scale, y: vp.height / 2 + v.sy - dot(rel, up) * scale };
}

/** The point under a pixel, on the level the view focuses on. */
export function groundAt(v: View, vp: { width: number; height: number }, px: number, py: number): V3 {
  const { dir, right, up } = axes(v.low);
  const f = focal(v.low, vp.height);
  const d = distance(v, vp.height);
  const a = (px - vp.width / 2 - v.sx) / f;
  const b = (vp.height / 2 + v.sy - py) / f;
  const ray = [0, 1, 2].map((i) => right[i] * a + up[i] * b - dir[i]);
  const t = (dir[1] * d) / Math.max(0.02, -ray[1]); // a ray at or above the horizon ends far away instead of never
  return [v.x + dir[0] * d + ray[0] * t, v.y, v.z + dir[2] * d + ray[2] * t];
}

/** The view that puts `at` in the middle of the free area. */
export function focusOn([x, y, z]: V3, zoom: number, low: number, vp: Viewport): View {
  const u = usable(vp);
  return { x, y, z, zoom, low, sx: u.cx - vp.width / 2, sy: u.cy - vp.height / 2 };
}

/** Zoom that fits w × h metres at the focus inside the free area with a margin. */
export function zoomToFit(w: number, h: number, vp: Viewport, margin = 0.05): number {
  const u = usable(vp);
  return Math.min(u.w / w, u.h / h) * (1 - margin);
}

/** The view that fits all the points in the free area. With real depth there is no formula, so it closes in step by step. */
export function fitPoints(points: V3[], low: number, vp: Viewport, margin = 0.05): View {
  const u = usable(vp);
  const { dir, right, up } = axes(low);
  const f = focal(low, vp.height);
  const mid = [0, 1, 2].map((i) => points.reduce((s, p) => s + p[i], 0) / points.length) as V3;
  const reach = Math.max(1, ...points.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2])));
  let v = focusOn(mid, f / (4 * reach), low, vp);
  for (let i = 0; i < 40; i++) {
    const px = points.map((p) => toPixel(v, vp, p));
    const [x0, x1] = [Math.min(...px.map((p) => p.x)), Math.max(...px.map((p) => p.x))];
    const [y0, y1] = [Math.min(...px.map((p) => p.y)), Math.max(...px.map((p) => p.y))];
    const dx = ((x0 + x1) / 2 - u.cx) / v.zoom;
    const dy = (u.cy - (y0 + y1) / 2) / v.zoom;
    const at: V3 = [v.x + right[0] * dx + up[0] * dy, v.y + up[1] * dy, v.z + right[2] * dx + up[2] * dy];
    const nearest = Math.max(...points.map((p) => dot([p[0] - at[0], p[1] - at[1], p[2] - at[2]], dir)));
    const zoom = v.zoom * Math.min(u.w / (x1 - x0 || 1), u.h / (y1 - y0 || 1)) * (1 - margin);
    v = focusOn(at, Math.min(zoom, f / Math.max(0.1, nearest * 1.15)), low, vp); // stay in front of every point
  }
  return v;
}

export const clampZoom = (z: number, l: ZoomLimits) => Math.min(l.max, Math.max(l.min, z));

/** Keep the focus over the world, so a viewer can never pan into empty space. */
export function clampView(v: View, world: V3[], l: ZoomLimits): View {
  const within = (n: number, i: 0 | 2) => Math.min(Math.max(...world.map((p) => p[i])), Math.max(Math.min(...world.map((p) => p[i])), n));
  return { ...v, x: within(v.x, 0), z: within(v.z, 2), zoom: clampZoom(v.zoom, l) };
}

/** A drag between two pixels: the ground under the first ends up under the second. */
export function panBetween(v: View, vp: { width: number; height: number }, from: P2, to: P2): View {
  const a = groundAt(v, vp, from.x, from.y);
  const b = groundAt(v, vp, to.x, to.y);
  return { ...v, x: v.x + a[0] - b[0], z: v.z + a[2] - b[2] };
}

/** Top-down map coordinates, turned so the map matches the screen: u points right, w toward the viewer. */
export const toMap = (x: number, z: number): { u: number; w: number } => ({ u: (x - z) / Math.SQRT2, w: (x + z) / Math.SQRT2 });

export interface MapBox {
  minU: number;
  maxU: number;
  minW: number;
  maxW: number;
}

/** The patch of ground the canvas shows, in map coordinates and cut at the map's edges. */
export function footprint(v: View, vp: { width: number; height: number }, map: MapBox): [number, number][] {
  let pts = [[0, 0], [vp.width, 0], [vp.width, vp.height], [0, vp.height]].map(([px, py]): [number, number] => {
    const g = groundAt(v, vp, px, py);
    const m = toMap(g[0], g[2]);
    return [m.u, m.w];
  });
  const edges: [0 | 1, number, 1 | -1][] = [[0, map.minU, 1], [0, map.maxU, -1], [1, map.minW, 1], [1, map.maxW, -1]];
  for (const [axis, limit, sign] of edges) {
    const inside = (p: [number, number]) => (p[axis] - limit) * sign >= 0;
    pts = pts.flatMap((p, i) => {
      const q = pts[(i + 1) % pts.length];
      const t = (limit - p[axis]) / (q[axis] - p[axis]);
      const cut: [number, number] = [mix(p[0], q[0], t), mix(p[1], q[1], t)];
      return [...(inside(p) ? [p] : []), ...(inside(p) !== inside(q) ? [cut] : [])];
    });
  }
  return pts;
}

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Interpolate zoom in log space so a zoom-in feels as even as a zoom-out. */
export function lerpView(a: View, b: View, t: number): View {
  const out = { ...a };
  for (const k of ['x', 'y', 'z', 'low', 'sx', 'sy'] as const) out[k] = mix(a[k], b[k], t);
  out.zoom = Math.exp(mix(Math.log(a.zoom), Math.log(b.zoom), t));
  return out;
}
