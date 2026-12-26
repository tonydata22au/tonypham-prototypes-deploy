import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { AERIAL, LOW, aimCamera, clampView, fitPoints, focusOn, footprint, groundAt, lerpView, panBetween, toMap, toPixel, zoomToFit, type V3, type View, type Viewport } from './camera';

const desktop: Viewport = { width: 1440, height: 900, insets: { top: 64, right: 0, bottom: 84, left: 0 } };
const withDrawer: Viewport = { ...desktop, insets: { ...desktop.insets, right: 392 } };
const tablet: Viewport = { width: 1024, height: 768, insets: { top: 64, right: 0, bottom: 84, left: 0 } };
const phone: Viewport = { width: 390, height: 844, insets: { top: 72, right: 60, bottom: 150, left: 8 } };

const corners: V3[] = [
  [-90, 0, 40],
  [70, 0, -40],
  [-90, 14, -40],
  [70, 14, 40],
];

for (const low of [AERIAL, LOW]) {
  const name = low === LOW ? 'low angle' : 'bird’s eye';
  describe(`framing from the ${name}`, () => {
    for (const vp of [desktop, tablet, withDrawer, phone])
      it(`keeps every point inside the free area at ${vp.width}×${vp.height} with right inset ${vp.insets.right}, and fills it`, () => {
        const v = fitPoints(corners, low, vp);
        const px = corners.map((c) => toPixel(v, vp, c));
        const [x0, x1] = [Math.min(...px.map((p) => p.x)), Math.max(...px.map((p) => p.x))];
        const [y0, y1] = [Math.min(...px.map((p) => p.y)), Math.max(...px.map((p) => p.y))];
        expect(x0).toBeGreaterThanOrEqual(vp.insets.left);
        expect(x1).toBeLessThanOrEqual(vp.width - vp.insets.right);
        expect(y0).toBeGreaterThanOrEqual(vp.insets.top);
        expect(y1).toBeLessThanOrEqual(vp.height - vp.insets.bottom);
        const free = { w: vp.width - vp.insets.left - vp.insets.right, h: vp.height - vp.insets.top - vp.insets.bottom };
        expect(Math.max((x1 - x0) / free.w, (y1 - y0) / free.h)).toBeGreaterThan(0.9);
      });

    it('puts the subject in the middle of the area left beside the drawer', () => {
      const at: V3 = [12, 3, -7];
      const px = toPixel(focusOn(at, 40, low, withDrawer), withDrawer, at);
      expect(px.x).toBeCloseTo((1440 - 392) / 2);
      expect(px.y).toBeCloseTo(64 + (900 - 64 - 84) / 2);
    });

    it('keeps the ground under the pointer while dragging', () => {
      const v = focusOn([-20, 0, 15], 24, low, desktop);
      const grabbed = groundAt(v, desktop, 600, 500);
      const px = toPixel(panBetween(v, desktop, { x: 600, y: 500 }, { x: 760, y: 420 }), desktop, grabbed);
      expect(px.x).toBeCloseTo(760);
      expect(px.y).toBeCloseTo(420);
    });

    it('agrees with the Three.js camera that draws the scene', () => {
      const v = focusOn([-20, 2, 15], 24, low, withDrawer);
      const cam = new THREE.PerspectiveCamera();
      aimCamera(cam, v, withDrawer);
      for (const p of [[-20, 2, 15], [-35, 0, 4], [-6, 12, 26]] as V3[]) {
        const n = new THREE.Vector3(...p).project(cam);
        const px = toPixel(v, withDrawer, p);
        expect(((n.x + 1) / 2) * withDrawer.width).toBeCloseTo(px.x, 2);
        expect(((1 - n.y) / 2) * withDrawer.height).toBeCloseTo(px.y, 2);
        expect(Math.abs(n.z)).toBeLessThan(1); // between the near and the far limit
      }
    });
  });
}

describe('the two views', () => {
  it('shows near things larger than far ones only from the low angle', () => {
    const size = (low: number, p: V3) => {
      const v = focusOn([0, 0, 0], 20, low, desktop);
      return toPixel(v, desktop, p).y - toPixel(v, desktop, [p[0], p[1] + 1, p[2]]).y;
    };
    expect(size(LOW, [15, 0, 15]) / size(LOW, [-15, 0, -15])).toBeGreaterThan(1.3);
    expect(size(AERIAL, [15, 0, 15]) / size(AERIAL, [-15, 0, -15])).toBeLessThan(1.05);
  });

  it('shows more of a wall and less of a roof from the low angle', () => {
    const tall = (low: number) => toPixel(focusOn([0, 0, 0], 20, low, desktop), desktop, [0, 0, 0]).y - toPixel(focusOn([0, 0, 0], 20, low, desktop), desktop, [0, 1, 0]).y;
    expect(tall(LOW)).toBeGreaterThan(tall(AERIAL) * 1.2);
  });
});

describe('camera moves', () => {
  it('keeps the view over the world and within the zoom limits', () => {
    const v: View = { ...focusOn([9999, 0, -9999], 1000, LOW, desktop) };
    expect(clampView(v, corners, { min: 4, max: 120 })).toMatchObject({ x: 70, z: -40, zoom: 120 });
  });

  it('starts and ends exactly on the two views, with an even zoom between them', () => {
    const a = focusOn([0, 0, 0], 10, AERIAL, desktop);
    const b = focusOn([100, 0, 50], 40, LOW, withDrawer);
    expect(lerpView(a, b, 0)).toMatchObject({ x: 0, low: AERIAL, sx: a.sx });
    expect(lerpView(a, b, 1)).toMatchObject({ x: 100, z: 50, low: LOW, sx: b.sx });
    expect(lerpView(a, b, 1).zoom).toBeCloseTo(40);
    expect(lerpView(a, b, 0.5).zoom).toBeCloseTo(20);
  });

  it('fits a span to the narrower side of the free area', () => {
    expect(zoomToFit(100, 10, desktop, 0)).toBeCloseTo(14.4);
    expect(zoomToFit(10, 100, desktop, 0)).toBeCloseTo(7.52);
  });
});

describe('mini-map footprint', () => {
  const vp = { width: 1200, height: 800, insets: { top: 0, right: 0, bottom: 0, left: 0 } };
  const map = { minU: -60, maxU: 60, minW: -60, maxW: 60 };
  const span = (pts: [number, number][], i: 0 | 1) => Math.max(...pts.map((p) => p[i])) - Math.min(...pts.map((p) => p[i]));

  it('is a rectangle around the subject from above, and widens with distance from the low angle', () => {
    const m = toMap(10, -4);
    const above = footprint(focusOn([10, 0, -4], 20, AERIAL, vp), vp, map);
    expect(above.reduce((s, p) => s + p[0], 0) / 4).toBeCloseTo(m.u, 0);
    expect(above.reduce((s, p) => s + p[1], 0) / 4).toBeCloseTo(m.w, 0);
    expect(span(above, 0)).toBeCloseTo(60, -1);
    const low = footprint(focusOn([10, 0, -4], 40, LOW, vp), vp, map).sort((a, b) => a[1] - b[1]);
    const far = Math.abs(low[0][0] - low[1][0]);
    const near = Math.abs(low.at(-1)![0] - low.at(-2)![0]);
    expect(far).toBeGreaterThan(near * 1.5); // smaller w is farther from the viewer
  });

  it('never leaves the map', () => {
    const pts = footprint(focusOn([0, 0, 0], 4, LOW, vp), vp, map);
    expect(pts.length).toBeGreaterThan(2);
    for (const [u, w] of pts) {
      expect(Math.abs(u)).toBeLessThanOrEqual(60.001);
      expect(Math.abs(w)).toBeLessThanOrEqual(60.001);
    }
  });
});
