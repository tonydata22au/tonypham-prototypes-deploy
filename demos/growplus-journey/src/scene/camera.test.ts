import { describe, expect, it } from 'vitest';
import { boundsOf, clampView, ELEVATION, fitView, focusView, groundRect, lerpView, panByPixels, toMap, toViewPlane, viewToPixel, zoomAtPixel, type V3, type Viewport } from './camera';

const desktop: Viewport = { width: 1440, height: 900, insets: { top: 64, right: 0, bottom: 84, left: 0 } };
const withDrawer: Viewport = { ...desktop, insets: { ...desktop.insets, right: 392 } };
const tablet: Viewport = { width: 1024, height: 768, insets: { top: 64, right: 0, bottom: 84, left: 0 } };

const corners: V3[] = [
  [-90, 0, 40],
  [70, 0, -40],
  [-90, 14, -40],
  [70, 14, 40],
];

describe('camera fit', () => {
  for (const vp of [desktop, tablet, withDrawer]) {
    it(`keeps every bound inside the usable area at ${vp.width}×${vp.height} with right inset ${vp.insets.right}`, () => {
      const v = fitView(boundsOf(corners), vp);
      for (const c of corners) {
        const p = viewToPixel(v, vp, toViewPlane(c));
        expect(p.x).toBeGreaterThanOrEqual(vp.insets.left - 0.01);
        expect(p.x).toBeLessThanOrEqual(vp.width - vp.insets.right + 0.01);
        expect(p.y).toBeGreaterThanOrEqual(vp.insets.top - 0.01);
        expect(p.y).toBeLessThanOrEqual(vp.height - vp.insets.bottom + 0.01);
      }
    });
  }

  it('centres a focused point in the area left beside the drawer', () => {
    const p = { x: 12, y: -3 };
    const v = focusView(p, 40, withDrawer);
    const px = viewToPixel(v, withDrawer, p);
    expect(px.x).toBeCloseTo((1440 - 392) / 2);
    expect(px.y).toBeCloseTo(64 + (900 - 64 - 84) / 2);
  });
});

describe('camera interaction', () => {
  const v = { x: 0, y: 0, zoom: 10 };
  const limits = { min: 4, max: 120 };

  it('keeps the world point under the cursor fixed while zooming', () => {
    const before = { x: 900, y: 300 };
    const z = zoomAtPixel(v, desktop, before.x, before.y, 1.6, limits);
    const world = { x: v.x + (before.x - 720) / v.zoom, y: v.y - (before.y - 450) / v.zoom };
    const after = viewToPixel(z, desktop, world);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('clamps zoom and keeps the view over the world', () => {
    expect(zoomAtPixel(v, desktop, 720, 450, 1000, limits).zoom).toBe(120);
    expect(zoomAtPixel(v, desktop, 720, 450, 0.001, limits).zoom).toBe(4);
    const far = clampView({ x: 9999, y: -9999, zoom: 10 }, { minX: -50, maxX: 50, minY: -20, maxY: 20 }, limits);
    expect(far).toEqual({ x: 50, y: -20, zoom: 10 });
  });

  it('pans by exactly the dragged pixels', () => {
    const p = { x: 3, y: 4 };
    const a = viewToPixel(v, desktop, p);
    const b = viewToPixel(panByPixels(v, 100, 50), desktop, p);
    expect(b.x - a.x).toBeCloseTo(100);
    expect(b.y - a.y).toBeCloseTo(50);
  });

  it('interpolates from the current view without jumping', () => {
    const a = { x: 0, y: 0, zoom: 10 };
    const b = { x: 100, y: 50, zoom: 40 };
    const start = lerpView(a, b, 0);
    expect([start.x, start.y]).toEqual([0, 0]);
    expect(start.zoom).toBeCloseTo(10);
    expect(lerpView(a, b, 1).zoom).toBeCloseTo(40);
    expect(lerpView(a, b, 0.5).zoom).toBeCloseTo(20); // log-space midpoint
  });
});

describe('mini-map footprint', () => {
  const vp = { width: 1200, height: 800, insets: { top: 0, right: 0, bottom: 0, left: 0 } };
  const centre = (r: ReturnType<typeof groundRect>) => ({ u: (r.minU + r.maxU) / 2, w: (r.minW + r.maxW) / 2 });

  it('maps the point at the view centre to the centre of the footprint', () => {
    const p: V3 = [10, 0, -4];
    const v = focusView(toViewPlane(p), 20, vp);
    const c = centre(groundRect(v, vp));
    const m = toMap(10, -4);
    expect(c.u).toBeCloseTo(m.u, 6);
    expect(c.w).toBeCloseTo(m.w, 6);
  });

  it('shrinks with zoom and stretches along w by 1 / sin(elevation)', () => {
    const v = { x: 0, y: 0, zoom: 10 };
    const a = groundRect(v, vp);
    const b = groundRect({ ...v, zoom: 40 }, vp);
    expect(a.maxU - a.minU).toBeCloseTo(120, 6);
    expect(a.maxW - a.minW).toBeCloseTo(80 / Math.sin(ELEVATION), 6);
    expect((b.maxU - b.minU) * 4).toBeCloseTo(a.maxU - a.minU, 6);
  });
});
