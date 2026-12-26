export type StageId = 'farm' | 'factory' | 'depot' | 'store' | 'consumer';

export type HotspotId =
  | 'milking-station'
  | 'raw-milk-silo'
  | 'ingredient-warehouse'
  | 'mixing-station'
  | 'uht-unit'
  | 'aseptic-filler'
  | 'fg-warehouse'
  | 'rfid-dock-gate'
  | 'delivery-van'
  | 'receiving-scanner'
  | 'smart-shelf'
  | 'carton-qr'
  | 'shopper-phone';

/** Event types the product cloud accepts. The list is also the API's validation rule. */
export const EVENT_TYPES = [
  'raw_milk_collected',
  'raw_milk_chilled',
  'ingredients_received',
  'ingredients_tested',
  'blend_batch_started',
  'uht_treated',
  'carton_filled',
  'case_packed',
  'pallet_stored',
  'batch_released',
  'case_dispatched',
  'van_departed',
  'van_arrived',
  'store_received',
  'shelf_stocked',
  'carton_scanned',
  'provenance_viewed',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

/** A number is never shown without its unit. */
export interface Quantity {
  value: number;
  unit: string;
}

export interface Measurement extends Quantity {
  material: string;
}

export interface Reading {
  at: string; // ISO 8601 with +07:00 offset
  value: number;
}

export interface Series {
  label: string;
  material: string;
  unit: string;
  sensorId: string;
  readings: Reading[];
}

export interface QualityCheck {
  name: string;
  observed: string;
  /** The scenario rule or threshold the result is judged against. */
  rule: string;
  result: 'pass' | 'fail';
}

/** Explicit identifiers for every lot, carton, case and shipment relationship. */
export interface Links {
  supplierLotId?: string;
  lotIds?: string[];
  rfidTag?: string;
  vesselId?: string;
  siloId?: string;
  tankerId?: string;
  cartonId?: string;
  cartonRange?: { first: string; last: string; count: number };
  caseId?: string;
  caseIds?: string[];
  shipmentId?: string;
  shipmentCaseIds?: string[];
  epc?: string;
  dockId?: string;
  destination?: string;
  vehicleId?: string;
  routeLeg?: string;
  dispatchEventId?: string;
  shelfId?: string;
  packageId?: string;
  scanEventId?: string;
}

export interface TraceEvent {
  eventId: string;
  batchId: string;
  stageId: StageId;
  hotspotId: HotspotId;
  type: EventType;
  recordedAt: string;
  source: string;
  measurement?: Measurement;
  quantities?: Record<string, Quantity>;
  dates?: { manufacturedOn?: string; bestBefore?: string };
  links?: Links;
  checks?: QualityCheck[];
  series?: Series[];
  note?: string;
  simulated: true;
}

/** Presentation timing lives apart from the record, so a slower animation never changes evidence. */
export interface ScheduleEntry {
  eventId: string;
  atSec: number;
}

export interface Stage {
  id: StageId;
  index: number;
  name: string;
  place: string;
  /** The place in a few words, for the header. */
  site: string;
}

export interface Hotspot {
  id: HotspotId;
  stageId: StageId;
  name: string;
  modelled: string;
  explanation: string;
  question: string;
  /** Shown before any event is recorded here. */
  awaiting: string;
}

export interface Lot {
  lotId: string;
  material: string;
  supplier: string;
  origin: string;
}
