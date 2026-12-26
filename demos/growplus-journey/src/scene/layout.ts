// World coordinates for the five sites. Scene positions live here, never in the event fixture,
// so moving the farm cannot change a temperature record.
// Axes: y is up; the camera looks from +x +z, so the +x and +z sides of buildings face the viewer.
import type { HotspotId, StageId } from '../data/types';
import type { V3 } from './camera';

export interface Site {
  center: V3;
  /** Plot half-sizes in x and z, and the tallest point, for framing. */
  half: [number, number];
  height: number;
  label: V3;
  /** Ground outside the plot that the wide shot shows too: where its trucks stop. */
  yard?: V3[];
}

export const SITES: Record<StageId, Site> = {
  farm: { center: [-65, 0, 22.6], half: [18, 15], height: 9, label: [-65, 10, 14] },
  factory: { center: [-21, 0, 15.6], half: [15, 11], height: 14, label: [-21, 16, 6], yard: [[-38, 0, 31], [15, 0, 6], [-12, 0, 38]] },
  depot: { center: [-3, 0, -20], half: [14, 7], height: 8.6, label: [-3, 11, -24] },
  store: { center: [37, 0, -17], half: [8, 6], height: 6.6, label: [37, 9, -21] },
  consumer: { center: [50, 0, -17.5], half: [4.5, 4.5], height: 2.2, label: [51, 4.2, -20] },
};

/** A point relative to a site's centre. */
export const at = (site: StageId, x: number, y: number, z: number): V3 => {
  const c = SITES[site].center;
  return [c[0] + x, c[1] + y, c[2] + z];
};

/** Equipment positions shared by the models and the pins. */
export const SPOTS = {
  milkingShed: at('farm', 4, 0, -10),
  vessel: at('farm', 9, 0, -2.5),
  silo: at('farm', 12, 0, 4),
  receivingTank: at('factory', -10.5, 0, 7), // now the powder pallets of the ingredient warehouse
  powderPallets: at('factory', -10.5, 0, 6.2),
  scale: at('factory', -6.4, 0, 9.4),
  waterTanks: at('factory', -12.8, 0, -6.2),
  bufferTank: at('factory', 5.4, 0, -7.4),
  fgWarehouse: [6, 0, 7] as V3, // a separate building east of the factory, by the truck road
  labBench: at('factory', -11, 0, 1.5),
  blendTank: at('factory', -6, 0, -4),
  homogenizer: at('factory', -1.6, 0, -4),
  heatExchanger: at('factory', 3, 0, -4),
  filler: at('factory', 7.6, 0, -4),
  beltStart: at('factory', 8.8, 0, -2.4),
  beltEnd: at('factory', 13.4, 0, -2.4),
  casePallet: at('factory', 12.5, 0, -8),
  depotBelt: at('depot', 0, 0, 2.5),
  dockGate: at('depot', 8, 0, 2.5),
  receivingCounter: at('store', -5.2, 0, 3),
  smartShelf: at('store', 2, 0, 3.6),
  shopper: at('consumer', -2.4, 0, 1.6),
} satisfies Record<string, V3>;

/** Two trucks wait at depot docks 2 and 3, nose to the road; the batch's truck drives round them. */
export const PARKED_TRUCKS: V3[] = [at('depot', -3.5, 0, 11.2), at('depot', 3, 0, 11.2)];

/** Pin anchors: the top of each machine. The van's pin follows the moving van instead. */
export const ANCHORS: Record<Exclude<HotspotId, 'delivery-van'>, V3> = {
  'milking-station': [SPOTS.milkingShed[0] + 1.5, 3.6, SPOTS.milkingShed[2]],
  'raw-milk-silo': [SPOTS.silo[0], 8.2, SPOTS.silo[2]],
  'ingredient-warehouse': [SPOTS.powderPallets[0], 2.8, SPOTS.powderPallets[2]],
  'mixing-station': [SPOTS.blendTank[0], 5.2, SPOTS.blendTank[2]],
  'uht-unit': [SPOTS.heatExchanger[0], 3.2, SPOTS.heatExchanger[2]],
  'aseptic-filler': [SPOTS.filler[0], 3.6, SPOTS.filler[2]],
  'fg-warehouse': [SPOTS.fgWarehouse[0], 4.4, SPOTS.fgWarehouse[2]],
  'rfid-dock-gate': [SPOTS.dockGate[0], 3.8, SPOTS.dockGate[2]],
  'receiving-scanner': [SPOTS.receivingCounter[0], 1.8, SPOTS.receivingCounter[2]],
  'smart-shelf': [SPOTS.smartShelf[0], 2.3, SPOTS.smartShelf[2]],
  'carton-qr': [SPOTS.shopper[0] + 0.32, 1.42, SPOTS.shopper[2] + 0.32],
  'shopper-phone': [SPOTS.shopper[0] - 0.18, 1.62, SPOTS.shopper[2] + 0.42],
};

/** Medium wide shot: the machine with its surroundings (world units across). Wide shows its whole stage. */
export const MEDIUM_SPAN: Record<HotspotId, number> = {
  'milking-station': 24,
  'raw-milk-silo': 26,
  'ingredient-warehouse': 22,
  'mixing-station': 22,
  'uht-unit': 28,
  'aseptic-filler': 25,
  'fg-warehouse': 20,
  'rfid-dock-gate': 20,
  'delivery-van': 22,
  'receiving-scanner': 12,
  'smart-shelf': 12,
  'carton-qr': 6.5,
  'shopper-phone': 6.5,
};

/** Close-up: at least this many world units across, and always wide enough for every part label. */
export const CLOSE_SPAN: Record<HotspotId, number> = {
  'milking-station': 8,
  'raw-milk-silo': 8.5,
  'ingredient-warehouse': 7,
  'mixing-station': 7,
  'uht-unit': 6,
  'aseptic-filler': 5,
  'fg-warehouse': 7,
  'rfid-dock-gate': 5.5,
  'delivery-van': 7,
  'receiving-scanner': 3.4,
  'smart-shelf': 3.6,
  'carton-qr': 1.3,
  'shopper-phone': 1.3,
};

/** Parts named in the close-up shot. The world places each label; the inspector lists the same names. */
export const PART_NAMES: Record<HotspotId, string[]> = {
  'milking-station': ['Milking robot', 'Collection pipe', 'RFID tag on the tank'],
  'raw-milk-silo': ['Cooling jacket', 'Temperature sensor S-01', 'Outlet valve', 'Hose to the tanker'],
  'ingredient-warehouse': ['Powder bags, 25 kg each', 'Quarantine area', 'Sampling bench', 'Weighing scale'],
  'mixing-station': ['Bag-tipping hopper', 'Treated-water tanks', 'Mixing tank with stirrer'],
  'uht-unit': ['Homogenizer', 'Plate heat exchanger', 'Holding tube (4 s at 137 °C)', 'Aseptic buffer tank'],
  'aseptic-filler': ['Filling head', 'Straw applicator', 'Sealed carton', 'Packing arm'],
  'fg-warehouse': ['Pallet racks', 'Pallet on hold', 'Warehouse computer (WMS)'],
  'rfid-dock-gate': ['Radio antenna', 'Read light', 'Conveyor belt'],
  'delivery-van': ['Cooling unit', 'Cargo area (sensor CS-12)', 'Driver’s cab'],
  'receiving-scanner': ['Handheld scanner', 'The matched case', 'Crates'],
  'smart-shelf': ['Shelf label with best-before date', 'Stock sensor', 'GrowPLUS+ cartons'],
  'carton-qr': ['QR code', 'Top seal', 'Batch and best-before print'],
  'shopper-phone': ['Scan result', 'The carton'],
};

/** Crop fields that fill the background, Avery Dennison style: [centre x, centre z, size x, size z]. */
export const FIELDS: Array<[number, number, number, number]> = [
  [-68, -2, 30, 13],
  [-36, -10, 20, 14],
  [-92, 22, 9, 28],
];

/** Road routes as [x, z] points. Vehicles follow the same curves the road is built from. */
export const ROUTES = {
  // The NutiMilk tanker leaves the map toward a Nutifood fresh-milk factory: its milk is not in this carton.
  tanker: [
    [-54, 32.8],
    [-47.5, 34.6],
    [-44, 40],
    [-46, 48],
    [-50, 57],
  ],
  // GrowPLUS+ ingredients arrive by truck from the suppliers' road.
  // It stops side-on in front of the factory door, so the forklift can unload its deck.
  powder: [
    [-12, 52],
    [-16, 42],
    [-24, 33],
    [-28.6, 29.7],
    [-33.5, 29.4],
  ],
  // It waits side-on by the finished-goods east door to be loaded, then drives to the depot and stops past
  // dock 1, ready to back in (story.ts).
  linehaul: [
    [12.45, 9.3],
    [12.4, 3.5],
    [10.5, 0.3],
    [6, -1.6],
    [0, -3.4],
    [-6, -3.9],
    [-11, -4.8],
    [-17, -5.6],
  ],
  // It waits along the depot front, side door to the camera, where the loader puts the case in.
  van: [
    [6, -10],
    [12, -8.4],
    [20, -8],
    [27, -8.2],
    [31.5, -8.6],
  ],
  // Decorative streets that make one continuous landscape.
  main: [
    [-31, 29.4],
    [-18, 29.4],
    [-5.4, 27.8], // wide of the factory's front corner
    [0, 20],
    [-1.5, 10],
  ],
  street: [
    [31.5, -8.6],
    [42, -9],
    [52, -11],
    [62, -12],
  ],
} satisfies Record<string, Array<[number, number]>>;

const mainRoad = ROUTES.main.slice(1), beyondVan = ROUTES.street.slice(1);
/**
 * Motorbike riders: each loops along its path, from `phase` (0 to 1) at `speed` loops a second. Riders on one path
 * share a speed and are spread along it, so they never ride through each other.
 */
export const RIDERS = [
  { path: mainRoad, speed: 0.05, phase: 0 },
  { path: beyondVan, speed: 0.06, phase: 0 },
  { path: beyondVan, speed: 0.06, phase: 1 / 3 },
  { path: mainRoad, speed: 0.05, phase: 0.5 },
  { path: beyondVan, speed: 0.06, phase: 2 / 3 },
];
/** Motorbikes parked outside the store, east of where the van waits. */
export const SHOP_BIKES: V3[] = [0, 1, 2, 3, 4, 5].map((k) => at('store', -2.5 + k * 1.1, 0.12, 7.6));

type XZ = [number, number];
const xz = (p: V3): XZ => [p[0], p[2]];

/**
 * The batch's path for trace mode, leg by leg. A leg is drawn once the event at its end is saved,
 * so a batch still at the factory shows only the legs it has travelled.
 */
export const TRACE_LEGS: Array<{ eventId: string; path: XZ[] }> = [
  { eventId: 'evt-fac-intake-01', path: [...ROUTES.powder, xz(SPOTS.powderPallets)] },
  { eventId: 'evt-fac-blend-01', path: [xz(SPOTS.powderPallets), xz(SPOTS.blendTank)] },
  { eventId: 'evt-fac-uht-01', path: [xz(SPOTS.blendTank), xz(SPOTS.homogenizer), xz(SPOTS.heatExchanger)] },
  { eventId: 'evt-fac-fill-01', path: [xz(SPOTS.heatExchanger), xz(SPOTS.filler)] },
  { eventId: 'evt-fac-store-01', path: [xz(SPOTS.filler), xz(SPOTS.casePallet), xz(SPOTS.fgWarehouse)] },
  { eventId: 'evt-dc-dock-01', path: [xz(SPOTS.fgWarehouse), ...ROUTES.linehaul, xz(SPOTS.depotBelt), xz(SPOTS.dockGate)] },
  { eventId: 'evt-van-arrive-01', path: [xz(SPOTS.dockGate), ...ROUTES.van] },
  { eventId: 'evt-store-receive-01', path: [ROUTES.van[ROUTES.van.length - 1], xz(SPOTS.receivingCounter)] },
  { eventId: 'evt-store-shelf-01', path: [xz(SPOTS.receivingCounter), xz(SPOTS.smartShelf)] },
  { eventId: 'evt-consumer-scan-01', path: [xz(SPOTS.smartShelf), xz(SPOTS.shopper)] },
];

export const traceLegs = (released: readonly string[]): XZ[][] => TRACE_LEGS.filter((l) => released.includes(l.eventId)).map((l) => l.path);

/** Zebra crossing near the store, across the street. */
export const CROSSING = { center: [46, -9.8] as [number, number], angle: Math.atan2(-2, 10) };

export const CLOUD: V3 = [-12, 22, 0];

/** Every point the Fit All frame must contain. */
export function worldCorners(): V3[] {
  const pts: V3[] = [];
  for (const s of Object.values(SITES)) {
    const [cx, , cz] = s.center;
    for (const dx of [-1, 1])
      for (const dz of [-1, 1])
        for (const y of [0, s.height]) pts.push([cx + dx * s.half[0], y, cz + dz * s.half[1]]);
    pts.push(s.label);
  }
  pts.push(CLOUD);
  return pts;
}
