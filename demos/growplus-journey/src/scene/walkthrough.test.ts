import { describe, expect, it } from 'vitest';
import { EVENTS, JOURNEY_END_SEC, SCHEDULE } from '../data/fixture';
import { beatAt, keysAround, rateAt, readSeconds, stepSeconds, WALK } from './walkthrough';

describe('walkthrough', () => {
  it('has six contiguous steps from the farm, before the trucks leave, to the shopper’s scan', () => {
    expect(WALK).toHaveLength(6);
    expect(WALK[0].from).toBeLessThan(2); // trucks start moving at 2 s
    expect(WALK[0].keys[0].target).toEqual({ hotspot: 'milking-station' });
    for (let i = 1; i < WALK.length; i++) expect(WALK[i].from).toBe(WALK[i - 1].to);
    expect(WALK[WALK.length - 1].to).toBeGreaterThanOrEqual(JOURNEY_END_SEC);
  });

  it('keeps every camera key inside its step, in time order', () => {
    for (const w of WALK) {
      const times = w.keys.map((k) => k.s);
      expect([...times].sort((a, b) => a - b)).toEqual(times);
      expect(times[0]).toBeLessThanOrEqual(w.from);
      expect(times[times.length - 1]).toBeLessThanOrEqual(w.to);
      expect(rateAt(w, w.from)).toBeGreaterThan(0);
    }
  });

  it('records each batch event inside exactly one step, so each step shows its own work', () => {
    const batchEvents = SCHEDULE.filter((s) => EVENTS.find((e) => e.eventId === s.eventId)!.stageId !== 'farm');
    for (const ev of batchEvents) expect(WALK.filter((w) => ev.atSec > w.from && ev.atSec <= w.to)).toHaveLength(1);
  });

  it('eases between the two keys around a time', () => {
    const uht = WALK[2];
    expect(keysAround(uht, 0).f).toBe(0);
    const mid = keysAround(uht, (uht.keys[1].s + uht.keys[2].s) / 2);
    expect(mid.a).toBe(uht.keys[1]);
    expect(mid.f).toBeCloseTo(0.5, 6);
    expect(keysAround(uht, 999).f).toBe(1);
  });
});

describe('walkthrough captions', () => {
  it('starts every step with a caption and keeps captions in time order inside the step', () => {
    for (const w of WALK) {
      expect(w.beats[0].s).toBe(w.from);
      const times = w.beats.map((b) => b.s);
      expect([...times].sort((a, b) => a - b)).toEqual(times);
      expect(times[times.length - 1]).toBeLessThan(w.to);
    }
  });

  it('gives each caption time to be read, and shows the right one at each moment', () => {
    for (const w of WALK) for (const b of w.beats) expect(readSeconds(b)).toBeGreaterThanOrEqual(4);
    const uht = WALK[2];
    expect(beatAt(uht, 27.5).title).toBe('137 °C for 4 seconds');
    const total = WALK.reduce((sum, w) => sum + stepSeconds(w), 0);
    expect(total).toBeGreaterThan(120); // an explainer, not a flash: a few minutes end to end
    expect(total).toBeLessThan(360);
  });

  it('keeps captions in linear-writing shape: short sentences, no more than three', () => {
    for (const w of WALK)
      for (const b of w.beats) {
        const sentences = b.body.split(/(?<=\.)\s+/);
        expect(sentences.length, b.title).toBeLessThanOrEqual(3);
        for (const x of sentences) expect(x.split(/\s+/).length, x).toBeLessThanOrEqual(24);
      }
  });
});
