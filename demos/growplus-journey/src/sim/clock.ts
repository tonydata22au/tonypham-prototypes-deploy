import { EVENTS, JOURNEY_END_SEC, SCAN_EVENT_IDS, SCHEDULE, SHELF_EVENT_ID } from '../data/fixture';

export type Speed = 0 | 1 | 2;

/**
 * Longest real-time gap one frame may count. A tab returning from the background
 * reports a huge gap; capping it means vehicles never leap and no burst of events fires.
 */
export const MAX_FRAME_GAP_SEC = 0.1;

const ORDER = new Map(SCHEDULE.map((s, i) => [s.eventId, i]));

export function stepTime(t: number, speed: Speed, realDtSec: number): number {
  const dt = Math.min(Math.max(realDtSec, 0), MAX_FRAME_GAP_SEC);
  return t + dt * speed;
}

/** The batch clock stops a little after the last event; ambient motion keeps its own time. */
export function stepSim(simSec: number, speed: Speed, realDtSec: number): number {
  return Math.min(stepTime(simSec, speed, realDtSec), JOURNEY_END_SEC + 2);
}

/** Released IDs in schedule order with duplicates removed. */
export function canonical(ids: Iterable<string>): string[] {
  return [...new Set(ids)].filter((id) => ORDER.has(id)).sort((a, b) => ORDER.get(a)! - ORDER.get(b)!);
}

export function dueEvents(simSec: number, released: readonly string[]): string[] {
  const have = new Set(released);
  return SCHEDULE.filter((s) => s.atSec <= simSec && !have.has(s.eventId)).map((s) => s.eventId);
}

export function release(simSec: number, released: readonly string[]): string[] {
  const due = dueEvents(simSec, released);
  return due.length ? canonical([...released, ...due]) : (released as string[]);
}

/** Discrete traversal: move the clock to the next unreleased checkpoint and release exactly that event. */
export function nextStep(simSec: number, released: readonly string[]) {
  const have = new Set(released);
  const next = SCHEDULE.find((s) => !have.has(s.eventId));
  if (!next) return null;
  return { simSec: Math.max(simSec, next.atSec), released: canonical([...released, next.eventId]), eventId: next.eventId };
}

export const canScan = (released: readonly string[]) => released.includes(SHELF_EVENT_ID);

/** A manual scan and the automatic completion resolve to the same event IDs, so repeating it adds nothing. */
export function applyScan(released: readonly string[]): string[] {
  return canScan(released) ? canonical([...released, ...SCAN_EVENT_IDS]) : (released as string[]);
}

export const isComplete = (released: readonly string[]) => released.length === SCHEDULE.length;

const POINTS = (() => {
  const byOffset = new Map<number, number>();
  for (const s of SCHEDULE) {
    const at = Date.parse(EVENTS.find((e) => e.eventId === s.eventId)!.recordedAt);
    byOffset.set(s.atSec, Math.max(byOffset.get(s.atSec) ?? -Infinity, at));
  }
  return [...byOffset.entries()].sort((a, b) => a[0] - b[0]);
})();

/** Scenario time for a presentation offset: linear between checkpoints, never earlier than the latest released record. */
export function scenarioNowMs(simSec: number, released: readonly string[]): number {
  let ms = POINTS[0][1];
  for (let i = 0; i < POINTS.length - 1; i++) {
    const [s0, t0] = POINTS[i];
    const [s1, t1] = POINTS[i + 1];
    if (simSec >= s1) ms = t1;
    else if (simSec > s0) {
      ms = t0 + ((simSec - s0) / (s1 - s0)) * (t1 - t0);
      break;
    }
  }
  for (const id of released) ms = Math.max(ms, Date.parse(EVENTS.find((e) => e.eventId === id)!.recordedAt));
  return ms;
}
