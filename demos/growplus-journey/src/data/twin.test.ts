import { describe, expect, it } from 'vitest';
import { BATCH_ID, EVENTS, FARM_BATCH_ID, HOTSPOTS, IDS, SCHEDULE, SEEDED_EVENT_IDS, STAGES } from './fixture';
import { daysRemaining, formatDay, formatTime } from './format';
import { allChecks, buildTwin, consumerTimeline, hotspotKpis, recordedEvents, traceCarton } from './twin';
import { TRACE_LEGS, traceLegs } from '../scene/layout';

const ALL = SCHEDULE.map((s) => s.eventId);

describe('fixture integrity', () => {
  it('has unique, stable event IDs; only farm records use the separate NutiMilk lot', () => {
    expect(new Set(EVENTS.map((e) => e.eventId)).size).toBe(EVENTS.length);
    expect(EVENTS.every((e) => e.simulated && (e.stageId === 'farm' ? e.batchId === FARM_BATCH_ID : e.batchId === BATCH_ID))).toBe(true);
    expect(SCHEDULE.map((s) => s.eventId).sort()).toEqual(EVENTS.map((e) => e.eventId).sort());
  });

  it('orders events the same way by schedule offset and by recorded time', () => {
    const times = recordedEvents(ALL).map((e) => Date.parse(e.recordedAt));
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    const offsets = SCHEDULE.map((s) => s.atSec);
    expect([...offsets].sort((a, b) => a - b)).toEqual(offsets);
  });

  it('gives each of the thirteen hotspots at least one distinct event, and each stage at least one hotspot', () => {
    expect(HOTSPOTS).toHaveLength(13);
    for (const h of HOTSPOTS) expect(EVENTS.some((e) => e.hotspotId === h.id && e.stageId === h.stageId)).toBe(true);
    for (const s of STAGES) expect(HOTSPOTS.some((h) => h.stageId === s.id)).toBe(true);
  });

  it('says a site is illustrative in its short name too', () => {
    for (const s of STAGES) expect(/illustrative/.test(s.site), s.id).toBe(/illustrative/.test(s.place));
  });

  it('attaches a unit to every measurement, quantity and series', () => {
    for (const e of EVENTS) {
      if (e.measurement) expect(e.measurement.unit && e.measurement.material).toBeTruthy();
      for (const q of Object.values(e.quantities ?? {})) expect(q.unit).toBeTruthy();
      for (const s of e.series ?? []) expect(s.unit && s.material && s.sensorId).toBeTruthy();
    }
  });

  it('keeps 4 °C on raw milk and 137 °C on the UHT process', () => {
    const chill = EVENTS.find((e) => e.type === 'raw_milk_chilled')!;
    expect(chill.measurement).toEqual({ material: 'raw milk', value: 4, unit: '°C' });
    const uht = EVENTS.find((e) => e.type === 'uht_treated')!;
    expect(uht.measurement).toMatchObject({ value: 137, unit: '°C', material: 'blended product' });
  });
});

describe('traceCarton', () => {
  const trace = traceCarton(IDS.carton, recordedEvents(ALL));

  it('follows one carton from filling to scan, showing the unrecorded factory-to-depot leg as a gap', () => {
    expect(trace.caseId).toBe(IDS.case);
    expect(trace.shipmentId).toBe(IDS.shipment);
    expect(trace.links.filter((l) => l.status !== 'linked').map((l) => [l.label, l.status])).toEqual([['Factory → Depot', 'gap']]);
  });

  it('joins multiple contributing lots, including the farm supplier lot', () => {
    expect(trace.lotIds.length).toBeGreaterThanOrEqual(4);
    expect(trace.lotIds).toContain(IDS.supplierLot);
  });

  it('reaches exactly the cases linked to the blend batch, never another batch’s case in the same shipment', () => {
    expect(trace.batchCaseIds.sort()).toEqual([...IDS.batchCases].sort());
    expect(trace.shipmentBatchCaseIds.sort()).toEqual(['CASE-889-0175', 'CASE-889-0176']);
    expect(trace.shipmentBatchCaseIds).not.toContain(IDS.otherBatchCase);
  });

  it('shows a gap instead of inventing a missing link', () => {
    const withoutDispatch = recordedEvents(ALL).filter((e) => e.type !== 'case_dispatched');
    const t = traceCarton(IDS.carton, withoutDispatch);
    expect(t.links.find((l) => l.label === 'Case → shipment')!.status).toBe('gap');
    expect(t.shipmentId).toBeNull();
  });

  it('reports later steps as pending, not gaps, while the batch is still at the factory', () => {
    const t = traceCarton(IDS.carton, recordedEvents(ALL.slice(0, 7)));
    expect(t.links.find((l) => l.label === 'Carton → case')!.status).toBe('linked');
    expect(t.links.find((l) => l.label === 'Carton → scan')!.status).toBe('pending');
    expect(t.links.some((l) => l.status === 'gap')).toBe(false);
  });
});

describe('consumer view and twin', () => {
  it('opens with only the seeded farm records, keeps them out of the carton’s story and leaks no future event', () => {
    expect(consumerTimeline(SEEDED_EVENT_IDS)).toEqual([]);
    expect(consumerTimeline(SCHEDULE.map((s) => s.eventId)).every((l) => !l.eventId.startsWith('evt-farm'))).toBe(true);
    const twin = buildTwin(SEEDED_EVENT_IDS, 0);
    expect(twin.bestBefore).toBeNull();
    expect(twin.caseId).toBeNull();
    expect(twin.pendingEventIds).toHaveLength(EVENTS.length - 2);
  });

  it('ignores unknown or duplicate released IDs', () => {
    expect(recordedEvents(['evt-farm-chill-01', 'evt-farm-chill-01', 'nope'])).toHaveLength(1);
  });

  it('derives best-before and remaining days against the scenario time', () => {
    const twin = buildTwin(ALL, 70);
    expect(twin.bestBefore).toBe('2027-06-22');
    expect(daysRemaining('2027-06-22', Date.parse('2026-10-26T17:30:00+07:00'))).toBe(239);
    const shelf = hotspotKpis('smart-shelf', ALL, Date.parse('2026-10-26T17:30:00+07:00'));
    expect(shelf.find((k) => k.label.startsWith('Best before'))!.value).toContain('239 days left');
  });

  it('reports the UHT condition only after its event, separately from the quality result', () => {
    const before = hotspotKpis('uht-unit', ALL.slice(0, 4), 0);
    expect(before[0]).toMatchObject({ value: 'Awaiting arrival', status: 'pending' });
    const after = hotspotKpis('uht-unit', ALL.slice(0, 6), 0);
    expect(after.find((k) => k.label.startsWith('Heat treatment'))!.value).toBe('UHT treatment at 137 °C for 4 s');
    const lab = hotspotKpis('ingredient-warehouse', ALL.slice(0, 4), 0);
    expect(lab.find((k) => k.label.startsWith('Lab release'))!.status).toBe('pass');
  });
});

describe('time formatting', () => {
  it('renders fixture timestamps in Asia/Ho_Chi_Minh regardless of host time zone', () => {
    expect(formatTime('2026-10-21T07:15:00+07:00')).toBe('21 Oct 2026, 07:15 ICT');
    expect(formatTime('2026-10-21T00:15:00Z')).toBe('21 Oct 2026, 07:15 ICT');
    expect(formatDay('2027-06-22')).toBe('22 Jun 2027');
  });
});

describe('trace mode', () => {
  it('draws only the legs the batch has travelled', () => {
    expect(traceLegs(SEEDED_EVENT_IDS)).toEqual([]);
    const atFactory = traceLegs(ALL.slice(0, 7)); // up to filling
    expect(atFactory).toHaveLength(4);
    expect(traceLegs(ALL)).toHaveLength(TRACE_LEGS.length);
  });

  it('ties every leg to a real event of the batch', () => {
    for (const l of TRACE_LEGS) expect(EVENTS.find((e) => e.eventId === l.eventId)?.batchId).toBe(BATCH_ID);
  });
});

describe('the list of checks', () => {
  it('always holds the farm check and the 13 batch checks, in the order the batch meets them', () => {
    for (const released of [SEEDED_EVENT_IDS, ALL]) {
      const rows = allChecks(released);
      expect(rows.map((c) => c.farm)).toEqual([true, ...Array(13).fill(false)]);
      expect(new Set(rows.map((c) => c.key)).size).toBe(14);
    }
    const at = allChecks(ALL).map((c) => c.recordedAt!);
    expect([...at].sort()).toEqual(at);
  });

  it('shows a waiting check with its rule and no value, and the value once its record is saved', () => {
    const batch = allChecks(SEEDED_EVENT_IDS).filter((c) => !c.farm);
    expect(batch.every((c) => c.rule && c.result === 'waiting' && c.observed === null && c.recordedAt === null)).toBe(true);
    const heat = (released: string[]) => allChecks(released).find((c) => c.name === 'Holding temperature')!;
    const uht = ALL.indexOf('evt-fac-uht-01');
    expect(heat(ALL.slice(0, uht)).observed).toBeNull();
    expect(heat(ALL.slice(0, uht + 1))).toMatchObject({ hotspotId: 'uht-unit', result: 'pass', observed: expect.stringContaining('137') });
    expect(allChecks(ALL).every((c) => c.result === 'pass')).toBe(true);
  });
});
