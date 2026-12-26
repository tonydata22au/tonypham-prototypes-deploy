// What the seven vehicles in the scene are doing at any second, and what the records say about them.
// Motion may follow the clock. An ID or a reading may only come from a record that is already saved.
import { msg } from '../i18n';
import { eventById, hotspotById, IDS } from './fixture';
import { formatNumber } from './format';
import type { HotspotId, StageId, TraceEvent } from './types';

export type VehicleId = 'powder-truck' | 'intake-forklift' | 'farm-tanker' | 'goods-forklift' | 'depot-truck' | 'depot-forklift' | 'delivery-van';

/** Blue: driving. Amber: loading, unloading or reversing. Grey: waiting or parked. */
export type Tone = 'blue' | 'amber' | 'grey';

export interface Vehicle {
  id: VehicleId;
  name: string;
  kind: 'truck' | 'tanker' | 'van' | 'forklift';
  /** The site it belongs to. The truck and the van start or end at another one: see `vehicleStage`. */
  stageId: StageId;
  carries: string;
  route: string;
  /** It carries this batch, or its ingredients, at some point in the story. */
  inBatch: boolean;
  /** The checkpoint that holds its record, or for the depot truck the checkpoint that picks the chain up again. */
  hotspotId: HotspotId | null;
  eventIds: string[];
  /** What a reader could get wrong about this vehicle. */
  note: string | null;
}

export const VEHICLES: Vehicle[] = [
  {
    id: 'powder-truck',
    name: msg('Powder truck'),
    kind: 'truck',
    stageId: 'factory',
    carries: msg('This batch’s ingredients'),
    route: msg('Supplier → factory'),
    inBatch: true,
    hotspotId: 'ingredient-warehouse',
    eventIds: ['evt-fac-intake-01'],
    note: null,
  },
  {
    id: 'intake-forklift',
    name: msg('Intake forklift'),
    kind: 'forklift',
    stageId: 'factory',
    carries: msg('This batch’s ingredients'),
    route: msg('Truck → quarantine area'),
    inBatch: true,
    hotspotId: 'ingredient-warehouse',
    eventIds: ['evt-fac-intake-01'],
    note: null,
  },
  {
    id: 'farm-tanker',
    name: msg('NutiMilk tanker'),
    kind: 'tanker',
    stageId: 'farm',
    carries: msg('Fresh milk for NutiMilk products'),
    route: msg('Farm → fresh-milk factory'),
    inBatch: false,
    hotspotId: null,
    eventIds: [],
    note: msg('This milk is not in this carton. GrowPLUS+ ready-to-drink is made from milk powder.'),
  },
  {
    id: 'goods-forklift',
    name: msg('Finished-goods forklift'),
    kind: 'forklift',
    stageId: 'factory',
    carries: msg('The pallet with this batch’s case'),
    route: msg('Filling line → rack → truck'),
    inBatch: true,
    hotspotId: 'fg-warehouse',
    eventIds: ['evt-fac-store-01'],
    note: null,
  },
  {
    id: 'depot-truck',
    name: msg('Factory-to-depot truck'),
    kind: 'truck',
    stageId: 'depot',
    carries: msg('The pallet with this batch’s case'),
    route: msg('Factory → depot'),
    inBatch: true,
    hotspotId: 'rfid-dock-gate',
    eventIds: [],
    note: msg('No event records this trip. The next proof is the depot gate, which reads the case.'),
  },
  {
    id: 'depot-forklift',
    name: msg('Depot forklift'),
    kind: 'forklift',
    stageId: 'depot',
    carries: msg('Other goods'),
    route: msg('Inside the depot'),
    inBatch: false,
    hotspotId: null,
    eventIds: [],
    note: msg('This forklift never touches this batch, so no record mentions it.'),
  },
  {
    id: 'delivery-van',
    name: msg('Delivery van'),
    kind: 'van',
    stageId: 'depot',
    carries: msg('This batch’s case, with other cases'),
    route: msg('Depot → store'),
    inBatch: true,
    hotspotId: 'delivery-van',
    eventIds: ['evt-dc-van-depart-01', 'evt-van-arrive-01'],
    note: null,
  },
];

export const vehicleById = (id: VehicleId): Vehicle => VEHICLES.find((v) => v.id === id)!;

/** Start and end of each drive, in batch seconds. scene/story.ts moves the vehicles by the same numbers. */
export const TRIPS = {
  'powder-truck': [2, 10],
  'farm-tanker': [2, 12],
  'depot-truck': [37.5, 40.5],
  'delivery-van': [45, 53],
} as const;

/** The tanker drives out of view just before its trip ends. */
export const TANKER_GONE = 11.6;

/** The site a vehicle is at: the truck reaches the depot, and the van the store, only by driving there. */
export const vehicleStage = (id: VehicleId, simSec: number): StageId =>
  id === 'depot-truck' && simSec < TRIPS['depot-truck'][0] ? 'factory' : id === 'delivery-van' && simSec >= TRIPS['delivery-van'][1] ? 'store' : vehicleById(id).stageId;

/** The other times are read off the forklift, door and dock motion in scene/story.ts. */
const PHASES: Record<Exclude<VehicleId, 'depot-forklift'>, [until: number, activity: string, tone: Tone][]> = {
  'powder-truck': [
    [TRIPS['powder-truck'][0], msg('Waiting to leave'), 'grey'],
    [TRIPS['powder-truck'][1], msg('Driving'), 'blue'],
    [10.62, msg('Being unloaded'), 'amber'],
    [Infinity, msg('Parked at the factory'), 'grey'],
  ],
  'intake-forklift': [
    [10, msg('Waiting'), 'grey'],
    [12.22, msg('Unloading the truck'), 'amber'],
    [Infinity, msg('Parked'), 'grey'],
  ],
  'farm-tanker': [
    [TRIPS['farm-tanker'][0], msg('Filling up at the farm'), 'amber'],
    [TANKER_GONE, msg('Driving'), 'blue'],
    [Infinity, msg('Left the map'), 'grey'],
  ],
  'goods-forklift': [
    [33.5, msg('Waiting'), 'grey'],
    [34.65, msg('Storing the pallet'), 'amber'],
    [35.5, msg('Waiting'), 'grey'],
    [37.3, msg('Loading the truck'), 'amber'],
    [Infinity, msg('Parked'), 'grey'],
  ],
  'depot-truck': [
    [35.3, msg('Waiting'), 'grey'],
    [TRIPS['depot-truck'][0], msg('Being loaded'), 'amber'],
    [TRIPS['depot-truck'][1], msg('Driving'), 'blue'],
    [41.1, msg('Backing into the dock'), 'amber'],
    [41.95, msg('Being unloaded'), 'amber'],
    [Infinity, msg('Parked at the depot'), 'grey'],
  ],
  'delivery-van': [
    [44.3, msg('Waiting at the depot'), 'grey'],
    [TRIPS['delivery-van'][0], msg('Being loaded'), 'amber'],
    [TRIPS['delivery-van'][1], msg('Driving'), 'blue'],
    [54.35, msg('Being unloaded'), 'amber'],
    [Infinity, msg('Parked at the store'), 'grey'],
  ],
};

/** When each vehicle has this batch, or its ingredients, on board or on its forks. */
const HOLDS: Partial<Record<VehicleId, [from: number, until: number][]>> = {
  'powder-truck': [[-Infinity, 10.62]],
  'intake-forklift': [[10.62, 11.9]],
  'goods-forklift': [
    [33.55, 34.17],
    [35.89, 37],
  ],
  'depot-truck': [[37, 41.3]],
  'delivery-van': [[44.85, 53.9]],
};

export interface VehicleNow {
  activity: string;
  tone: Tone;
  /** 0 to 1 while it drives, otherwise null. */
  progress: number | null;
  hasBatch: boolean;
  onMap: boolean;
}

export function vehicleNow(id: VehicleId, simSec: number, ambientSec: number): VehicleNow {
  const hasBatch = !!HOLDS[id]?.some(([from, until]) => simSec >= from && simSec < until);
  if (id === 'depot-forklift') {
    // It loops on the background clock: two stints of work in every 26 seconds.
    const t = ambientSec % 26;
    const busy = (t >= 1 && t < 12) || (t >= 13 && t < 23.6);
    return { activity: busy ? msg('Moving other goods') : msg('Waiting'), tone: busy ? 'amber' : 'grey', progress: null, hasBatch, onMap: true };
  }
  const [, activity, tone] = PHASES[id].find(([until]) => simSec < until)!;
  const trip = tone === 'blue' ? TRIPS[id as keyof typeof TRIPS] : null;
  const x = trip && (simSec - trip[0]) / (trip[1] - trip[0]);
  return {
    activity,
    tone,
    progress: x && x * x * (3 - 2 * x), // it speeds up and slows down as the model in the scene does
    hasBatch,
    onMap: id !== 'farm-tanker' || simSec < TANKER_GONE,
  };
}

export type Place = { vehicle: VehicleId } | { hotspot: HotspotId };

/** Where the batch is, as one steady place: a forklift's short moves count as part of its warehouse. */
const CHAIN: [until: number, place: Place][] = [
  [10.62, { vehicle: 'powder-truck' }],
  [19, { hotspot: 'ingredient-warehouse' }],
  [24, { hotspot: 'mixing-station' }],
  [29, { hotspot: 'uht-unit' }],
  [33.45, { hotspot: 'aseptic-filler' }],
  [37, { hotspot: 'fg-warehouse' }],
  [41.3, { vehicle: 'depot-truck' }],
  [44.85, { hotspot: 'rfid-dock-gate' }],
  [53.9, { vehicle: 'delivery-van' }],
  [59, { hotspot: 'receiving-scanner' }],
  [61.25, { hotspot: 'smart-shelf' }],
  [Infinity, { hotspot: 'carton-qr' }],
];

export const batchPlace = (simSec: number): Place => CHAIN.find(([until]) => simSec < until)![1];

/** The site the batch is at. A truck or van belongs to the site it is driving to, or has reached. */
export const batchStage = (simSec: number): StageId => {
  const p = batchPlace(simSec);
  return 'vehicle' in p ? vehicleStage(p.vehicle, simSec) : hotspotById(p.hotspot)!.stageId;
};

type Fact = [label: string, eventId: string, value: (e: TraceEvent) => string];

const INTAKE: Fact[] = [
  [msg('Weight'), 'evt-fac-intake-01', (e) => `${formatNumber(Object.values(e.quantities!).reduce((sum, q) => sum + q.value, 0))} kg`],
  [msg('Ingredient lots'), 'evt-fac-intake-01', (e) => String(e.links!.lotIds!.length)],
];

const FACTS: Partial<Record<VehicleId, Fact[]>> = {
  'powder-truck': INTAKE,
  'intake-forklift': INTAKE,
  'goods-forklift': [
    [msg('Pallet'), 'evt-fac-store-01', () => IDS.pallet],
    [msg('Rack place'), 'evt-fac-store-01', (e) => e.links!.shelfId!],
  ],
  'delivery-van': [
    [msg('Van'), 'evt-dc-van-depart-01', (e) => e.links!.vehicleId!],
    [msg('Shipment'), 'evt-dc-van-depart-01', (e) => e.links!.shipmentId!],
    [msg('Warmest cargo air'), 'evt-van-arrive-01', (e) => `${formatNumber(Math.max(...e.series![0].readings.map((r) => r.value)))} ${e.series![0].unit}`],
  ],
};

/** What to say about a vehicle: what anyone can see in the scene, then the facts whose record is saved. */
export function vehicleFacts(id: VehicleId, released: readonly string[]): { label: string; value: string }[] {
  const v = vehicleById(id);
  return [
    { label: msg('Load on this route'), value: v.carries },
    { label: msg('Route'), value: v.route },
    ...(FACTS[id] ?? []).filter(([, eventId]) => released.includes(eventId)).map(([label, eventId, value]) => ({ label, value: value(eventById(eventId)!) })),
  ];
}
