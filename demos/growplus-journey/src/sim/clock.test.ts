import { describe, expect, it } from 'vitest';
import { SCHEDULE, SEEDED_EVENT_IDS } from '../data/fixture';
import { makeStore } from '../store';
import { MAX_FRAME_GAP_SEC, applyScan, nextStep, release, scenarioNowMs, stepTime } from './clock';

const ALL = SCHEDULE.map((s) => s.eventId);

/** Drive the store with 60 fps frames for `seconds` of real time. */
function run(store: ReturnType<typeof makeStore>, seconds: number) {
  for (let i = 0; i < Math.round(seconds * 60); i++) store.getState().tick(1 / 60);
}

describe('simulation clock', () => {
  it('pauses, runs at 1× and runs at 2×', () => {
    expect(stepTime(10, 0, 0.05)).toBe(10);
    expect(stepTime(10, 1, 0.05)).toBeCloseTo(10.05);
    expect(stepTime(10, 2, 0.05)).toBeCloseTo(10.1);
  });

  it('caps a long frame gap, such as a tab returning from the background', () => {
    expect(stepTime(0, 2, 30)).toBeCloseTo(MAX_FRAME_GAP_SEC * 2);
    const s = makeStore();
    s.getState().tick(600); // ten minutes hidden
    expect(s.getState().simSec).toBeCloseTo(MAX_FRAME_GAP_SEC);
    expect(s.getState().released).toEqual(SEEDED_EVENT_IDS);
  });

  it('releases each event once, in order, even when decorative time keeps running', () => {
    const s = makeStore();
    const seen: string[] = [];
    let last = s.getState().fresh.seq;
    for (let i = 0; i < 90 * 60; i++) {
      s.getState().tick(1 / 60);
      const f = s.getState().fresh;
      if (f.seq !== last) {
        seen.push(...f.ids);
        last = f.seq;
      }
    }
    expect([...SEEDED_EVENT_IDS, ...seen]).toEqual(ALL);
    expect(s.getState().released).toEqual(ALL);
    expect(s.getState().ambientSec).toBeGreaterThan(s.getState().simSec); // belts keep moving after the journey
  });

  it('records the case before dispatch and the store receipt before shelf stocking', () => {
    const order = release(1000, []);
    expect(order.indexOf('evt-fac-case-01')).toBeLessThan(order.indexOf('evt-dc-dock-01'));
    expect(order.indexOf('evt-store-receive-01')).toBeLessThan(order.indexOf('evt-store-shelf-01'));
  });

  it('advances and releases events together at 2×', () => {
    const s = makeStore();
    s.getState().setSpeed(2);
    run(s, 6.1); // 12.2 simulated seconds
    expect(s.getState().released).toContain('evt-fac-intake-01');
    expect(s.getState().released).not.toContain('evt-fac-lab-01');
  });

  it('freezes history while paused and lets Next event step exactly one checkpoint', () => {
    const s = makeStore();
    s.getState().setSpeed(0);
    run(s, 30);
    expect(s.getState().released).toEqual(SEEDED_EVENT_IDS);
    s.getState().nextEvent();
    expect(s.getState().released).toEqual([...SEEDED_EVENT_IDS, 'evt-fac-intake-01']);
    expect(s.getState().simSec).toBe(12);
    for (let i = 0; i < 20; i++) s.getState().nextEvent();
    expect(s.getState().released).toEqual(ALL);
    expect(nextStep(100, ALL)).toBeNull();
  });

  it('accepts a manual scan only at retail, and resolves it to the same event as automatic completion', () => {
    const s = makeStore(true);
    expect(s.getState().simulateScan()).toBe(false);
    while (!s.getState().released.includes('evt-store-shelf-01')) s.getState().nextEvent();
    expect(s.getState().simulateScan()).toBe(true);
    expect(s.getState().simulateScan()).toBe(true); // repeatable
    const after = s.getState().released;
    expect(after.filter((id) => id === 'evt-consumer-scan-01')).toHaveLength(1);
    s.getState().setSpeed(1);
    run(s, 20); // automatic completion reaches the same offsets
    expect(s.getState().released).toEqual(ALL);
    expect(applyScan(ALL)).toEqual(ALL);
  });

  it('keeps selection, tabs and stage navigation independent of history', () => {
    const s = makeStore(true);
    const before = s.getState().released;
    s.getState().select('uht-unit', 'pin-uht-unit');
    s.getState().setTab('payload');
    s.getState().goStage('store');
    s.getState().selectVehicle('delivery-van');
    s.getState().openPage('checks');
    s.getState().resetView();
    expect(s.getState().released).toBe(before);
    expect(s.getState().simSec).toBe(0);
    expect(s.getState().selected).toBeNull();
  });

  it('replay resets the fixture and clock together', () => {
    const s = makeStore();
    run(s, 40);
    s.getState().replay();
    expect(s.getState().simSec).toBe(0);
    expect(s.getState().released).toEqual(SEEDED_EVENT_IDS);
  });

  it('maps presentation time to scenario time and never runs behind a released record', () => {
    expect(scenarioNowMs(0, SEEDED_EVENT_IDS)).toBe(Date.parse('2026-10-21T07:15:00+07:00'));
    const mid = scenarioNowMs(6, SEEDED_EVENT_IDS);
    expect(mid).toBeGreaterThan(Date.parse('2026-10-21T07:15:00+07:00'));
    expect(mid).toBeLessThan(Date.parse('2026-10-21T20:10:00+07:00'));
    expect(scenarioNowMs(60, applyScan(release(60, [])))).toBe(Date.parse('2026-10-26T17:30:04+07:00'));
  });
});

describe('trace mode state', () => {
  it('saves the selection on entry and restores it on exit', () => {
    const s = makeStore();
    s.getState().select('uht-unit');
    s.getState().setTab('payload');
    s.getState().startTrace();
    expect(s.getState()).toMatchObject({ selected: null, drawerOpen: false, trace: { batchId: 'NTF-2026-889' } });
    expect(s.getState().camera?.kind).toBe('trace');
    s.getState().endTrace();
    expect(s.getState()).toMatchObject({ selected: 'uht-unit', drawerOpen: true, tab: 'payload', trace: null });
    expect(s.getState().camera?.kind).toBe('restore');
  });
});
