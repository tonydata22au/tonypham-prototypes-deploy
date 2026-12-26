import { describe, expect, it } from 'vitest';
import { CAMERA_WIDTH, DOCK_WIDTH, EDGE, GAP, cameraRight, hasTable, isPhone, kpiWidths, panelBox, panelStyle, tableWidth, trackerWidth } from './sizes';

describe('which layout a window gets', () => {
  it.each([
    ['desktop', 1440, 900, 'right', false, true],
    ['short laptop window', 1280, 720, 'right', false, true],
    ['tablet on its side', 1024, 768, 'right', false, true],
    ['tablet upright', 768, 1024, 'bottom', false, false],
    ['half a laptop screen', 768, 730, 'bottom', true, false],
    ['phone upright', 390, 844, 'bottom', true, false],
    ['phone on its side', 844, 390, 'right', true, false],
  ] as const)('%s (%i × %i): panel %s', (_, w, h, side, phone, table) => {
    expect(panelBox(w, h, true).side).toBe(side);
    expect(isPhone(w, h)).toBe(phone);
    expect(hasTable(w, h)).toBe(table);
  });

  it('leaves more of a phone to the scene while the panel is small', () => {
    const small = panelBox(390, 844, false);
    const full = panelBox(390, 844, true);
    if (small.side !== 'bottom' || full.side !== 'bottom') throw new Error('a phone gets a bottom sheet');
    expect(small.height).toBeLessThan(full.height);
    expect(full.height).toBeLessThan(844 * 0.6);
  });

  it('leaves room for the whole map above a full sheet on an upright tablet', () => {
    const full = panelBox(768, 1024, true);
    if (full.side !== 'bottom') throw new Error('an upright tablet gets a bottom sheet');
    // The header, number cards, tracker and gaps take 290 px there, and the map needs 270 px to fill the width.
    expect(1024 - 290 - full.height).toBeGreaterThanOrEqual(270);
  });

  it('leaves room for at least two rows between the head and the buttons of a small sheet', () => {
    for (let w = 640; w < 960; w += 8)
      for (let h = 580; h <= 1100; h += 4) {
        const small = panelBox(w, h, false);
        // The head and the buttons take 178 px on a phone and 211 px on a tablet; a row takes 32 px.
        if (small.side === 'bottom') expect(small.height - (isPhone(w, h) ? 178 : 211), `${w}×${h}`).toBeGreaterThanOrEqual(64);
      }
  });

  it('never lays a bottom sheet over the dock', () => {
    for (const full of [false, true]) {
      expect(panelStyle(768, 1024, full).left).toBe(EDGE + DOCK_WIDTH + GAP);
      expect(panelStyle(390, 844, full).left).toBe(0); // phones have no dock, so the sheet takes the whole width
    }
  });

  it('keeps the tracker, the table and a full-height panel apart in every window that has all three', () => {
    for (let w = 1024; w <= 1920; w += 8) {
      const tracker = EDGE + trackerWidth(w, 800);
      expect(tracker + GAP).toBeLessThanOrEqual(w - EDGE - tableWidth(w));
      const panel = panelBox(w, 800, true);
      if (panel.side !== 'right') throw new Error('a wide window gets a panel at the right');
      expect(tracker + GAP).toBeLessThanOrEqual(w - EDGE - panel.width);
    }
    expect(trackerWidth(768, 1024)).toBeLessThanOrEqual(768 - 2 * EDGE);
  });

  it('keeps the number cards clear of the camera pill, with the panel closed and open', () => {
    for (let w = 768; w <= 1920; w += 4) {
      const cards = EDGE + kpiWidths(w).reduce((a, b) => a + b) + 2 * GAP;
      for (const open of [false, true]) expect(cards + GAP, `${w} px, panel ${open ? 'open' : 'closed'}`).toBeLessThanOrEqual(w - cameraRight(w, 800, open) - CAMERA_WIDTH);
    }
  });
});
