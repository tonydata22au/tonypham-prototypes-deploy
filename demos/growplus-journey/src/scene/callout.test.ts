import { describe, expect, it } from 'vitest';
import { CALLOUT_GAP, attachPoint, coveredArea, pickSpot, placeCallout, type Free, type Rect } from './callout';

const free: Free = { left: 12, top: 12, right: 1428, bottom: 780 };
const size = { w: 340, h: 220 };
const covers = (r: Rect, p: { x: number; y: number }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

describe('caption bubble placement', () => {
  it('sits to the right of the part, centred on it, one gap away', () => {
    const c = placeCallout({ x: 500, y: 400 }, size, free, [], null);
    expect(c).toEqual({ x: 500 + CALLOUT_GAP, y: 400 - 110, side: 'right', fit: true });
    // In a close-up the gap grows, so the bubble clears a part that fills more of the screen.
    expect(placeCallout({ x: 500, y: 400 }, size, free, [], null, 150).x).toBe(650);
  });

  it('flips left near the right edge, and steps around a blocked area such as the mini-map', () => {
    expect(placeCallout({ x: 1300, y: 400 }, size, free, [], null).side).toBe('left');
    const miniMap = { x: 1100, y: 12, w: 320, h: 160 };
    expect(placeCallout({ x: 900, y: 150 }, size, free, [miniMap], null).side).toBe('left');
  });

  it('tries the side a shot asks for first, and steps around markers it must not cover', () => {
    expect(placeCallout({ x: 700, y: 400 }, size, free, [], null, CALLOUT_GAP, 'left').side).toBe('left');
    const pin = { x: 780, y: 380, w: 44, h: 44 }; // a marker just right of the part
    expect(placeCallout({ x: 700, y: 400 }, size, free, [pin], null).side).toBe('left');
  });

  it('goes back to the right only with room to spare, so it does not flip back and forth at the edge', () => {
    const edge = { x: free.right - size.w - CALLOUT_GAP - 10, y: 400 }; // right fits, with 10 px to spare
    expect(placeCallout(edge, size, free, [], null).side).toBe('right');
    expect(placeCallout(edge, size, free, [], 'left').side).toBe('left');
    expect(placeCallout({ x: 700, y: 400 }, size, free, [], 'left').side).toBe('right'); // plenty of room: back to the right
  });

  it('never covers the part and always stays inside the free area', () => {
    for (let x = 20; x <= 1420; x += 70)
      for (let y = 20; y <= 770; y += 50) {
        const c = placeCallout({ x, y }, size, free, [], null);
        const r = { x: c.x, y: c.y, w: size.w, h: size.h };
        expect(r.x).toBeGreaterThanOrEqual(free.left);
        expect(r.x + r.w).toBeLessThanOrEqual(free.right);
        expect(r.y).toBeGreaterThanOrEqual(free.top);
        expect(r.y + r.h).toBeLessThanOrEqual(free.bottom);
        expect(covers(r, { x, y })).toBe(false);
      }
  });

  it('starts the line on the edge that faces the part, clear of the rounded corners', () => {
    const box = { x: 556, y: 290, ...size };
    expect(attachPoint('right', box, { x: 500, y: 400 })).toEqual({ x: 0, y: 110 });
    expect(attachPoint('right', box, { x: 500, y: 100 })).toEqual({ x: 0, y: 18 });
    expect(attachPoint('above', box, { x: 726, y: 600 })).toEqual({ x: 170, y: 220 });
  });
});

describe('labels that keep clear of what is already on screen', () => {
  // A label's box is given by its centre.
  const label = ([x, y]: number[]) => ({ x: 100 + x, y: 100 + y, w: 40, h: 20 });

  it('measures how much of a label is covered', () => {
    expect(coveredArea(label([0, 0]), [])).toBe(0);
    expect(coveredArea(label([0, 0]), [{ x: 140, y: 100, w: 40, h: 20 }])).toBe(0); // edges touch
    expect(coveredArea(label([0, 0]), [{ x: 130, y: 105, w: 40, h: 20 }])).toBe(10 * 15);
    expect(coveredArea(label([0, 0]), [{ x: 100, y: 100, w: 400, h: 400 }])).toBe(40 * 20); // under a panel
  });

  it('takes the first free spot', () => {
    const taken = [label([0, 0])];
    expect(pickSpot([[0, 0], [0, -30], [0, 30]], label, taken)).toEqual([0, -30]);
    expect(pickSpot([[0, 0], [0, -30]], label, [])).toEqual([0, 0]);
  });

  it('takes the least covered spot when none is free', () => {
    const taken = [{ x: 100, y: 100, w: 60, h: 60 }, { x: 160, y: 100, w: 60, h: 20 }];
    expect(pickSpot([[0, 0], [0, -30], [40, 0]], label, taken)).toEqual([0, -30]); // half covered; the others fully or more
    expect(pickSpot([[0, 0], [5, 0]], label, [{ x: 100, y: 100, w: 400, h: 400 }])).toEqual([0, 0]); // equally bad: stay at home
  });
});
