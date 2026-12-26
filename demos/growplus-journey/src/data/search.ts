// Finds stages, checkpoints, vehicles and recorded IDs, by their English or Vietnamese name, with or without accents.
import { msg, t, viOf } from '../i18n';
import { HOTSPOTS, IDS, LOTS, STAGES, hotspotById, stageById } from './fixture';
import { recordedEvents } from './twin';
import type { HotspotId, StageId, TraceEvent } from './types';
import { VEHICLES, type VehicleId } from './vehicles';

export interface Hit {
  key: string;
  title: string;
  detail: string;
  to: { stage: StageId } | { hotspot: HotspotId } | { vehicle: VehicleId } | { record: string };
}

const MAX_HITS = 8;

/** Lower case, no accents, "đ" as "d", no apostrophes, and every other symbol as a space. */
const fold = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\p{M}'’]/gu, '').replace(/đ/g, 'd').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The IDs in a record that someone may look up, each with what it is. */
function idsIn(e: TraceEvent): [id: string | undefined, label: string][] {
  const L = e.links ?? {};
  const farm = e.stageId === 'farm';
  return [
    [e.batchId, farm ? msg('Fresh-milk lot') : msg('Batch')],
    [farm ? L.supplierLotId : undefined, msg('Fresh-milk lot')],
    ...(L.lotIds ?? []).map((id): [string, string] => [id, msg('Ingredient lot')]),
    [L.cartonId, msg('Carton')],
    ...[L.caseId, ...(L.caseIds ?? []), ...(L.shipmentCaseIds ?? [])].map((id): [string | undefined, string] => [id, id === IDS.otherBatchCase ? msg('Case of another batch') : msg('Case')]),
    [e.type === 'pallet_stored' ? IDS.pallet : undefined, msg('Pallet')],
    [L.shipmentId, msg('Shipment')],
    [L.vehicleId, msg('Van')],
    [L.shelfId, e.type === 'pallet_stored' ? msg('Rack place') : msg('Shelf')],
  ];
}

export function search(query: string, released: readonly string[]): Hit[] {
  const q = fold(query);
  if (!q) return [];
  const words = q.split(' ');
  const hits: (Hit & { rank: number })[] = [];
  /** `names` are what people may type; the first two are the item's own name in English and Vietnamese. */
  const add = (hit: Hit, names: string[]) => {
    const all = names.map(fold);
    if (!words.every((w) => all.some((n) => n.includes(w)))) return;
    const starts = all.some((n) => n.startsWith(q)) ? 0 : all.some((n) => ` ${n}`.includes(` ${q}`)) ? 1 : 2;
    hits.push({ ...hit, rank: starts });
  };

  for (const s of STAGES) {
    const sign = s.id === 'depot' ? ['Distribution centre', viOf('Distribution centre')] : []; // what the sign in the scene calls it
    add({ key: `stage-${s.id}`, title: t(s.name), detail: t('Stage {n}', { n: s.index }), to: { stage: s.id } }, [s.name, viOf(s.name), s.place, viOf(s.place), ...sign]);
  }
  for (const h of HOTSPOTS)
    add({ key: `checkpoint-${h.id}`, title: t(h.name), detail: `${t('Checkpoint')} · ${t(stageById(h.stageId)!.name)}`, to: { hotspot: h.id } }, [h.name, viOf(h.name)]);
  for (const v of VEHICLES) add({ key: `vehicle-${v.id}`, title: t(v.name), detail: `${t('Vehicle')} · ${t(v.route)}`, to: { vehicle: v.id } }, [v.name, viOf(v.name)]);

  // Records come in story order, so each ID ends on the newest one that holds it.
  const newest = new Map<string, { label: string; e: TraceEvent }>();
  for (const e of recordedEvents(released)) for (const [id, label] of idsIn(e)) if (id) newest.set(id, { label, e });
  for (const [id, { label, e }] of newest) {
    const material = LOTS.find((l) => l.lotId === id)?.material ?? '';
    add(
      { key: `id-${id}`, title: id, detail: `${t(label)} · ${t(material || hotspotById(e.hotspotId)!.name)}`, to: e.links?.vehicleId === id ? { vehicle: 'delivery-van' } : { record: e.eventId } },
      [id, label, viOf(label), material, viOf(material)],
    );
  }
  return hits
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_HITS)
    .map(({ rank: _, ...hit }) => hit);
}
