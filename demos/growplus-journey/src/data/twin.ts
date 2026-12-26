import { daysRemaining, formatDay, formatNumber, formatQuantity } from './format';
import { msg, t } from '../i18n';
import {
  BATCH_ID,
  CONSUMER_TEXT,
  EVENTS,
  HOTSPOTS,
  IDS,
  LOTS,
  PRODUCT,
  SCHEDULE,
} from './fixture';
import type { HotspotId, Lot, TraceEvent } from './types';

/** The record behind each event ID: the built-in copy until the product cloud returns its saved copy. */
const records = new Map<string, TraceEvent>(EVENTS.map((e) => [e.eventId, e]));
export const putRecord = (e: TraceEvent) => void records.set(e.eventId, e);

/** Recorded events in schedule order. Unknown or unreleased IDs never appear. */
export function recordedEvents(released: readonly string[]): TraceEvent[] {
  const have = new Set(released);
  return SCHEDULE.filter((s) => have.has(s.eventId)).map((s) => records.get(s.eventId)!);
}

export function eventsForHotspot(id: HotspotId, released: readonly string[]): TraceEvent[] {
  return recordedEvents(released).filter((e) => e.hotspotId === id);
}

export const hotspotRecorded = (id: HotspotId, released: readonly string[]) => eventsForHotspot(id, released).length > 0;

export interface TraceLink {
  label: string;
  detail: string;
  eventId: string | null;
  status: 'linked' | 'pending' | 'gap';
}

export interface TraceResult {
  cartonId: string;
  caseId: string | null;
  shipmentId: string | null;
  links: TraceLink[];
  /** Every case the batch record links to the blend batch. */
  batchCaseIds: string[];
  /** Cases of this batch inside the dispatched shipment: never a case from another batch. */
  shipmentBatchCaseIds: string[];
  lotIds: string[];
}

/**
 * Follow one carton through the recorded events. A missing link is reported as a gap;
 * nothing is inferred to fill it.
 */
export function traceCarton(cartonId: string, events: readonly TraceEvent[], batchId = BATCH_ID): TraceResult {
  const mine = events.filter((e) => e.batchId === batchId);
  const filled = mine.find((e) => e.type === 'carton_filled' && e.links?.cartonId === cartonId);
  const caseId = filled?.links?.caseId ?? null;
  const packed = caseId ? mine.find((e) => e.type === 'case_packed' && e.links?.caseId === caseId) : undefined;
  const released = mine.find((e) => e.type === 'batch_released');
  const dispatched = caseId
    ? mine.find((e) => e.type === 'case_dispatched' && (e.links?.caseId === caseId || e.links?.shipmentCaseIds?.includes(caseId)))
    : undefined;
  const shipmentId = dispatched?.links?.shipmentId ?? null;
  const received = shipmentId
    ? mine.find((e) => e.type === 'store_received' && e.links?.shipmentId === shipmentId && !!caseId && e.links?.caseIds?.includes(caseId))
    : undefined;
  const shelved = caseId ? mine.find((e) => e.type === 'shelf_stocked' && e.links?.caseId === caseId) : undefined;
  const scanned = mine.find((e) => e.type === 'carton_scanned' && e.links?.cartonId === cartonId);
  const blend = mine.find((e) => e.type === 'blend_batch_started');

  // Labels stay English: callers match on them and translate at render. Details are translated here.
  const steps: Array<[string, string, TraceEvent | undefined]> = [
    [msg('Lots → batch'), blend ? t('{n} lots joined at the blend tank', { n: blend.links?.lotIds?.length ?? 0 }) : t('Blend not recorded'), blend],
    [msg('Carton → case'), filled ? `${cartonId} → ${caseId}` : t('{carton} not filled yet', { carton: cartonId }), filled],
    [msg('Case → batch'), packed ? t('{case} packed for {batch}', { case: caseId!, batch: batchId }) : t('Case not packed yet'), packed],
    [msg('Batch → release'), released ? t('Quality release recorded') : t('Release not recorded'), released],
    // shortcut: the fixture has no record of the truck leg from the factory to the depot, so once the case
    // is read at the depot this shows as a gap instead of an invented link; add a transfer event to close it.
    [msg('Factory → Depot'), t('Truck from the factory to the distribution centre'), undefined],
    [msg('Case → shipment'), dispatched ? `${caseId} → ${shipmentId}` : t('Not dispatched yet'), dispatched],
    [msg('Shipment → store'), received ? t('{shipment} received with {case}', { shipment: shipmentId!, case: caseId! }) : t('Not received yet'), received],
    [msg('Case → shelf'), shelved ? t('{case} stocked on {shelf}', { case: caseId!, shelf: String(shelved.links?.shelfId) }) : t('Not on shelf yet'), shelved],
    [msg('Carton → scan'), scanned ? t('{carton} scanned', { carton: cartonId }) : t('Not scanned yet'), scanned],
  ];
  const lastLinked = steps.reduce((acc, s, i) => (s[2] ? i : acc), -1);
  const links: TraceLink[] = steps.map(([label, detail, e], i) => ({
    label,
    detail: !e && i < lastLinked ? (label === 'Factory → Depot' ? t('No event records the truck leg in this demo. The depot’s RFID gate reads the case again, so the chain picks up there.') : t('{detail}: link missing in the record', { detail })) : detail,
    eventId: e?.eventId ?? null,
    status: e ? 'linked' : i < lastLinked ? 'gap' : 'pending',
  }));

  const batchCaseIds = [
    ...new Set([
      ...mine.filter((e) => e.type === 'case_packed').map((e) => e.links!.caseId!),
      ...(released?.links?.caseIds ?? []),
    ]),
  ];
  const shipmentBatchCaseIds = (dispatched?.links?.shipmentCaseIds ?? []).filter((c) => batchCaseIds.includes(c));
  return { cartonId, caseId, shipmentId, links, batchCaseIds, shipmentBatchCaseIds, lotIds: blend?.links?.lotIds ?? [] };
}

export interface Kpi {
  label: string;
  value: string;
  rule?: string;
  status: 'pass' | 'fail' | 'info' | 'pending';
}

const check = (e: TraceEvent | undefined, name: string) => e?.checks?.find((c) => c.name === name);

/** One operational KPI or quality check per checkpoint, derived only from recorded events. */
export function hotspotKpis(id: HotspotId, released: readonly string[], nowMs: number): Kpi[] {
  const released_ = released;
  const ev = eventsForHotspot(id, released);
  const byType = (t: TraceEvent['type']) => ev.find((e) => e.type === t);
  if (!ev.length) return [{ label: t('Status'), value: t('Awaiting arrival'), status: 'pending' }];
  switch (id) {
    case 'milking-station': {
      const e = byType('raw_milk_collected')!;
      return [
        { label: t('Fresh-milk lot (NutiMilk, not in this carton)'), value: e.links!.supplierLotId!, status: 'info' },
        { label: t('Collected volume'), value: `${formatNumber(e.quantities!.volume.value)} ${e.quantities!.volume.unit}`, status: 'info' },
      ];
    }
    case 'raw-milk-silo': {
      const e = byType('raw_milk_chilled')!;
      const c = check(e, 'Chilling target reached')!;
      const r = e.series![0].readings;
      const minutes = (Date.parse(r[r.length - 1].at) - Date.parse(r[0].at)) / 60000;
      return [
        { label: t('Milk temperature'), value: `${e.measurement!.value} ${e.measurement!.unit}`, rule: t(c.rule), status: c.result },
        { label: t('Time to cool down'), value: `${minutes} min`, status: 'info' },
      ];
    }
    case 'ingredient-warehouse': {
      const got = byType('ingredients_received')!;
      const lab = byType('ingredients_tested');
      const kg = Object.values(got.quantities!).reduce((sum, q) => sum + q.value, 0);
      const ok = lab?.checks?.every((c) => c.result === 'pass');
      return [
        { label: t('Ingredient lots received'), value: t('{n} lots · {kg} kg', { n: got.links!.lotIds!.length, kg: formatNumber(kg) }), status: 'info' },
        lab
          ? { label: t('Lab release from quarantine'), value: ok ? t('All {n} checks passed', { n: lab.checks!.length }) : t('A check failed'), rule: t('Scenario limit for each check'), status: ok ? 'pass' : 'fail' }
          : { label: t('Lab release from quarantine'), value: t('Not tested yet'), status: 'pending' },
      ];
    }
    case 'mixing-station': {
      const e = byType('blend_batch_started')!;
      const c = check(e, 'Total solids vs demonstration recipe')!;
      return [
        { label: t('Solids in the mix'), value: t(c.observed), rule: t(c.rule), status: c.result },
        { label: t('Lots joined into the batch'), value: t('{n} lots → {batch}', { n: e.links!.lotIds!.length, batch: e.batchId }), status: 'info' },
      ];
    }
    case 'uht-unit': {
      const uht = byType('uht_treated')!;
      const c = check(uht, 'Holding temperature')!;
      return [
        { label: t('Heat treatment (UHT)'), value: t('UHT treatment at {temp} °C for {hold} s', { temp: uht.measurement!.value, hold: uht.quantities!.holdTime.value }), rule: t(c.rule), status: c.result },
        { label: t('Homogenizer pressure'), value: formatQuantity(uht.quantities!.homogenizerPressure), status: 'info' },
      ];
    }
    case 'aseptic-filler': {
      const fill = byType('carton_filled');
      const rel = byType('batch_released');
      return [
        { label: t('Carton → case'), value: fill ? `${fill.links!.cartonId} → ${fill.links!.caseId}` : t('Not filled yet'), status: fill ? 'info' : 'pending' },
        rel
          ? { label: t('Final quality check'), value: t('Released'), rule: t('0 defects in incubated samples (scenario rule)'), status: 'pass' }
          : { label: t('Final quality check'), value: t('Not released yet'), status: 'pending' },
      ];
    }
    case 'fg-warehouse': {
      const e = byType('pallet_stored')!;
      const c = check(e, 'Pallet put away')!;
      const released = recordedEvents(released_).some((x) => x.type === 'batch_released');
      return [
        // The key is the observed text without its hold status: t('PAL-889-0012 in rack B04-2')
        { label: t('Pallet and rack place'), value: t(c.observed.replace(', on hold', '')), status: 'info' },
        { label: t('Can it ship?'), value: released ? t('Yes: the batch is released') : t('Not yet: on hold until quality release'), status: released ? 'pass' : 'pending' },
      ];
    }
    case 'rfid-dock-gate': {
      const e = byType('case_dispatched')!;
      const c = check(e, 'Case matches factory record')!;
      return [{ label: t('Case matches the factory’s record'), value: `${e.links!.caseId} → ${e.links!.shipmentId}`, rule: t(c.rule), status: c.result }];
    }
    case 'delivery-van': {
      const arr = byType('van_arrived');
      if (!arr) return [{ label: t('Route leg'), value: t('In transit, no arrival yet'), status: 'pending' }];
      const c = check(arr, 'Cargo air temperature')!;
      return [{ label: t('Cargo air temperature'), value: t(c.observed), rule: t(c.rule), status: c.result }];
    }
    case 'receiving-scanner': {
      const e = byType('store_received')!;
      const c = check(e, 'Case matches dispatch record')!;
      return [{ label: t('Case the store matched'), value: e.links!.caseId!, rule: t(c.rule), status: c.result }];
    }
    case 'smart-shelf': {
      const e = byType('shelf_stocked')!;
      const c = check(e, 'Handling check')!;
      const days = daysRemaining(e.dates!.bestBefore!, nowMs);
      return [
        { label: t('Cartons on the shelf'), value: `${e.quantities!.stockOnHand.value} ${e.quantities!.stockOnHand.unit}`, status: 'info' },
        { label: t('Best before'), value: t('{date} · {days} days left', { date: formatDay(e.dates!.bestBefore!), days }), rule: t('Days counted from the story’s current time'), status: days > 0 ? 'pass' : 'fail' },
        { label: t('Handling check'), value: t(c.observed), rule: t(c.rule), status: c.result },
      ];
    }
    case 'carton-qr': {
      const e = byType('carton_scanned')!;
      return [{ label: t('QR code → batch'), value: `${e.links!.packageId} → ${e.batchId}`, status: 'pass' }];
    }
    case 'shopper-phone': {
      const shown = consumerTimeline(released).length;
      return [{ label: t('Journey steps shown'), value: t('{n} recorded steps, batch {batch}', { n: shown, batch: BATCH_ID }), status: 'pass' }];
    }
  }
}

export interface CheckRow {
  key: string;
  name: string;
  rule: string;
  hotspotId: HotspotId;
  /** A check on the farm's milk, which is not in this carton. */
  farm: boolean;
  /** The measured value: null until its record is saved. */
  observed: string | null;
  result: 'pass' | 'fail' | 'waiting';
  recordedAt: string | null;
}

/** Every check in the story, in the order the batch meets them. The rule is known from the start; the result is not. */
export function allChecks(released: readonly string[]): CheckRow[] {
  const saved = new Set(released);
  return SCHEDULE.flatMap(({ eventId }) => {
    const e = records.get(eventId)!;
    const done = saved.has(eventId);
    return (e.checks ?? []).map((c) => ({
      key: `${eventId}-${c.name}`,
      name: c.name,
      rule: c.rule,
      hotspotId: e.hotspotId,
      farm: e.stageId === 'farm',
      observed: done ? c.observed : null,
      result: done ? c.result : ('waiting' as const),
      recordedAt: done ? e.recordedAt : null,
    }));
  });
}

export interface ConsumerLine {
  eventId: string;
  text: string;
  recordedAt: string;
  hotspotId: HotspotId;
}

/** Only recorded events reach the shopper: no future timestamps or results leak. */
export function consumerTimeline(released: readonly string[]): ConsumerLine[] {
  return recordedEvents(released)
    .filter((e) => e.batchId === BATCH_ID) // the farm's fresh-milk lot is not part of this carton
    .map((e) => ({ eventId: e.eventId, text: CONSUMER_TEXT[e.eventId], recordedAt: e.recordedAt, hotspotId: e.hotspotId }));
}

/** Names of checkpoints still to come, with no times or values. */
export function upcomingCheckpoints(released: readonly string[]): string[] {
  return HOTSPOTS.filter((h) => h.stageId !== 'farm' && !hotspotRecorded(h.id, released)).map((h) => h.name);
}

export interface DigitalTwin {
  product: typeof PRODUCT;
  batchId: string;
  origin: { place: string; supplierLotId: string | null };
  lots: Lot[];
  cartonId: string;
  caseId: string | null;
  manufacturedOn: string | null;
  bestBefore: string | null;
  events: TraceEvent[];
  pendingEventIds: string[];
  position: { recorded: number; total: number; simSec: number };
  trace: TraceResult;
}

/** The single productDigitalTwin for the active batch. Header, charts, JSON and timeline all read this. */
export function buildTwin(released: readonly string[], simSec: number): DigitalTwin {
  const events = recordedEvents(released);
  const trace = traceCarton(IDS.carton, events);
  const fill = events.find((e) => e.type === 'carton_filled');
  const intake = events.find((e) => e.type === 'ingredients_received');
  const lotIds = trace.lotIds.length ? trace.lotIds : (intake?.links?.lotIds ?? []);
  return {
    product: PRODUCT,
    batchId: BATCH_ID,
    // Where the main dairy ingredient came from: the milk-powder lot's supplier, once the intake is recorded.
    origin: { place: LOTS.find((l) => l.lotId === intake?.links?.supplierLotId)?.supplier ?? '', supplierLotId: intake?.links?.supplierLotId ?? null },
    lots: LOTS.filter((l) => lotIds.includes(l.lotId)),
    cartonId: IDS.carton,
    caseId: trace.caseId,
    manufacturedOn: fill?.dates?.manufacturedOn ?? null,
    bestBefore: fill?.dates?.bestBefore ?? null,
    events,
    pendingEventIds: SCHEDULE.map((s) => s.eventId).filter((id) => !released.includes(id)),
    position: { recorded: events.length, total: EVENTS.length, simSec },
    trace,
  };
}
