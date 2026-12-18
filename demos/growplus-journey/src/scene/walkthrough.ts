// The guided walkthrough, in the style of an explainer film: the camera rides with one batch of
// GrowPLUS+ from the farm and its ingredients to the shopper's phone. Each step replays its part of
// the batch clock; the camera moves through close shots while short captions explain each beat and
// name the technology at work. Captions follow linear writing: context first, one idea per sentence.
import type { HotspotId } from '../data/types';
import { msg } from '../i18n';

/** What a keyframe looks at: the batch itself (it moves), a checkpoint, or one named part of it. */
export type WalkTarget = { batch: true } | { hotspot: HotspotId; part?: number };

/** At batch time `s`, frame `target` about `span` world units wide. The camera eases between keys. */
export interface WalkKey {
  s: number;
  target: WalkTarget;
  span: number;
  /** Which side of the target the caption bubble should try first (default right). */
  side?: 'left' | 'right' | 'above' | 'below';
}

/** Technologies a beat can name. Each shows as a small chip under the caption. */
export type Tech = 'rfid' | 'sensor' | 'scale' | 'lab' | 'label' | 'qr' | 'wms' | 'cloud';

/** One caption: from batch time `s` until the next beat. */
export interface WalkBeat {
  s: number;
  title: string;
  body: string;
  tech?: Tech[];
}

export interface WalkStep {
  icon: 'farm' | 'mixer' | 'heat' | 'carton' | 'van' | 'phone';
  /** Step name, for the caption header and screen readers. */
  label: string;
  title: string;
  beats: WalkBeat[];
  /** Batch-clock window this step replays, in seconds of the batch schedule. */
  from: number;
  to: number;
  keys: WalkKey[];
  /** Transport steps draw the road the vehicle takes: the trace legs ending at these events. */
  route?: string[];
}

const at = (hotspot: HotspotId, part?: number): WalkTarget => ({ hotspot, part });
const BATCH: WalkTarget = { batch: true };

export const WALK: WalkStep[] = [
  {
    icon: 'farm',
    label: msg('Step 1: the source. Nutifood’s NutiMilk farm milks and chills fresh milk, then milk powder and other ingredients arrive, are weighed and tested'),
    title: msg('The source'),
    beats: [
      { s: -9, title: msg('Follow one carton'), body: msg('This tour follows one carton of GrowPLUS+ ready-to-drink milk, from batch NTF-2026-889, to a shopper’s phone. It starts at a Nutifood farm for context, because this carton is made from milk powder. All batch data in this demo is simulated.') },
      { s: -8, title: msg('Where milk comes from'), body: msg('This is Nutifood’s NutiMilk farm in Gia Lai. Nutifood says more than 7,000 cows live here. This farm’s milk goes into Nutifood’s fresh-milk products, not into this carton.') },
      { s: -6.5, title: msg('Milking robot'), body: msg('A robot milks each cow. A pipe carries the milk to a collection tank. An RFID tag on the tank gives the milk a lot number.'), tech: ['rfid'] },
      { s: -4, title: msg('Chilled to 4 °C'), body: msg('The silo cools the raw milk to 4 °C. Cold milk stays fresh for longer. Sensor S-01 records the temperature and sends it to the cloud.'), tech: ['sensor', 'cloud'] },
      { s: -1.5, title: msg('Into the tanker'), body: msg('A hose moves the cold milk into a tanker. The tanker takes it to a Nutifood fresh-milk factory.') },
      { s: 7.5, title: msg('Ingredients for GrowPLUS+'), body: msg('GrowPLUS+ ready-to-drink is made from milk powder. A truck brings milk powder, a fat blend and two nutrient premixes from suppliers. Each bag has a lot number on its label.'), tech: ['label'] },
      { s: 11, title: msg('Unload and record'), body: msg('A forklift unloads the delivery. The delivery’s lot labels are scanned. The record now says what arrived, from whom and how much.'), tech: ['label', 'cloud'] },
      { s: 13, title: msg('Weigh every pallet'), body: msg('The bags are weighed on a scale. The weight is checked against the order. A missing bag shows up straight away.'), tech: ['scale'] },
      { s: 15, title: msg('Test before use'), body: msg('A sample from each lot goes to the lab bench. The lab checks moisture and germs. Each lot waits in quarantine until it passes.'), tech: ['lab', 'cloud'] },
      { s: 17, title: msg('Released for mixing'), body: msg('All four lots pass in this demo. They can now go to the mixing room.') },
    ],
    // Starts before batch time 0: the farm plays while both trucks still wait (they leave at 2 s).
    from: -9,
    to: 18,
    route: ['evt-fac-intake-01'],
    keys: [
      { s: -9, target: at('milking-station'), span: 30 },
      { s: -8, target: at('milking-station'), span: 30 },
      { s: -6.5, target: at('milking-station', 0), span: 17, side: 'above' }, // the robot arm; the bubble over the roof keeps the cow in view
      { s: -4, target: at('raw-milk-silo', 1), span: 11 },
      { s: -1.5, target: at('raw-milk-silo', 3), span: 12 },
      { s: 3, target: at('raw-milk-silo', 3), span: 18 }, // the tanker pulls away toward a fresh-milk factory
      { s: 6, target: at('raw-milk-silo', 3), span: 26 },
      { s: 7.5, target: BATCH, span: 26 },
      { s: 8, target: BATCH, span: 18 },
      { s: 11, target: at('ingredient-warehouse', 0), span: 15 },
      { s: 13, target: at('ingredient-warehouse', 3), span: 9 },
      { s: 15, target: at('ingredient-warehouse', 2), span: 8 },
      { s: 17, target: at('ingredient-warehouse', 1), span: 12 },
      { s: 18, target: at('ingredient-warehouse'), span: 16.5 },
    ],
  },
  {
    icon: 'mixer',
    label: msg('Step 2: powder, water, fat and premixes are mixed; the batch begins'),
    title: msg('Mixing'),
    beats: [
      { s: 18, title: msg('The batch begins'), body: msg('Now the ingredients become one batch. Its number is NTF-2026-889. Every carton from this mix carries that number.') },
      { s: 18.8, title: msg('Treated water first'), body: msg('Clean, treated water fills the mixing tank. The powder needs water to become milk again.') },
      { s: 19.5, title: msg('Powder into the hopper'), body: msg('A worker tips the powder bags into a hopper. The system records which lots went in. That links all four lots to this batch.'), tech: ['label', 'cloud'] },
      { s: 21.5, title: msg('Stir and check'), body: msg('A stirrer blends the powder, fat and premixes into the water. A sample is checked for total solids. In this demo it reads 17.6 %, inside the target.'), tech: ['lab'] },
    ],
    from: 18,
    to: 23.9,
    keys: [
      { s: 18, target: at('mixing-station'), span: 22 },
      { s: 18.8, target: at('mixing-station', 1), span: 13.5 },
      { s: 19.5, target: at('mixing-station', 0), span: 8 },
      { s: 21.5, target: at('mixing-station', 2), span: 7.5 },
      { s: 23.9, target: at('mixing-station'), span: 13.5 },
    ],
  },
  {
    icon: 'heat',
    label: msg('Step 3: the mix is homogenized, heated to 137 °C for 4 seconds and cooled'),
    title: msg('Heat treatment'),
    beats: [
      { s: 23.9, title: msg('UHT: ultra-high temperature'), body: msg('UHT kills germs with a short blast of heat. Then the milk keeps for months without a fridge.') },
      { s: 24.6, title: msg('Homogenizer'), body: msg('In this demo, the homogenizer pushes the milk through a tiny gap at 200 bar. Big fat drops break into tiny ones. Now the fat does not float to the top.'), tech: ['sensor'] },
      { s: 25.5, title: msg('Plate heat exchanger'), body: msg('Thin steel plates heat the milk without touching it. Milk flows on one side of each plate. Hot water flows on the other side.') },
      { s: 27, title: msg('137 °C for 4 seconds'), body: msg('In this demo, the milk stays at 137 °C for 4 seconds in the holding tube. A sensor records the temperature. Milk that runs too cool is sent back round.'), tech: ['sensor', 'cloud'] },
      { s: 28.2, title: msg('Cool and keep sterile'), body: msg('The milk cools down. It waits in a sterile buffer tank until the filler is ready.') },
    ],
    from: 23.9,
    to: 28.9,
    keys: [
      { s: 23.9, target: at('uht-unit'), span: 20 },
      { s: 24.6, target: at('uht-unit', 0), span: 7.5 },
      { s: 25.5, target: at('uht-unit', 1), span: 7 },
      { s: 27, target: at('uht-unit', 2), span: 6 },
      { s: 28.2, target: at('uht-unit', 3), span: 8 },
      { s: 28.9, target: at('uht-unit'), span: 13.5 },
    ],
  },
  {
    icon: 'carton',
    label: msg('Step 4: cartons are filled, sealed, packed into cases and stored on a pallet'),
    title: msg('Fill, pack and store'),
    beats: [
      { s: 28.9, title: msg('Into cartons'), body: msg('The milk now goes into cartons. The whole line stays sterile, so no germs get in.') },
      { s: 29.4, title: msg('Fill, seal and print'), body: msg('The filling head pours 180 mL into each carton and seals it. A printer adds the batch number and best-before date. Carton CTN-889-004217 is one of them.'), tech: ['label', 'cloud'] },
      { s: 30, title: msg('Add the straw'), body: msg('A machine glues a straw to the side of each carton.') },
      { s: 31, title: msg('One carton, one QR code'), body: msg('Each carton has a QR code. The code links the carton to its batch record. A shopper can scan it later.'), tech: ['qr'] },
      { s: 32, title: msg('Pack into a case'), body: msg('An arm lifts cartons into a case. The case gets its own ID and RFID tag: CASE-889-0175. The record now links carton to case.'), tech: ['rfid', 'cloud'] },
      { s: 33.5, title: msg('Store on hold'), body: msg('The cases go on a pallet in the finished-goods warehouse. The warehouse system records the rack place. The pallet waits on hold.'), tech: ['wms', 'cloud'] },
      { s: 35, title: msg('Quality release'), body: msg('Lab samples from the batch are checked after incubation. The batch passes, so it is released. Only now may it ship.'), tech: ['lab', 'cloud'] },
    ],
    from: 28.9,
    to: 35.5,
    keys: [
      { s: 28.9, target: at('aseptic-filler'), span: 18 },
      { s: 29.4, target: at('aseptic-filler', 0), span: 5.5 },
      { s: 30, target: at('aseptic-filler', 1), span: 5.5 },
      { s: 31, target: at('aseptic-filler', 2), span: 5 },
      { s: 32, target: at('aseptic-filler', 3), span: 7.5, side: 'above' }, // above the gantry, so the gripper stays in view
      { s: 33.5, target: at('fg-warehouse', 1), span: 10.5 },
      { s: 35, target: at('fg-warehouse', 0), span: 12 },
      { s: 35.5, target: at('fg-warehouse'), span: 18 },
    ],
  },
  {
    icon: 'van',
    label: msg('Step 5: the case is trucked to the depot, read at the dock gate and driven to the store'),
    title: msg('Ship and deliver'),
    beats: [
      { s: 35.5, title: msg('To the distribution centre'), body: msg('A truck takes the pallet to the distribution centre. Nothing is recorded on the road in this demo. The depot’s RFID gate reads the case again.') },
      { s: 42, title: msg('RFID dock gate'), body: msg('The case rolls through an RFID gate. Radio waves read its tag in a split second, with no hand scanning. The read is matched to the factory record.'), tech: ['rfid', 'cloud'] },
      { s: 44, title: msg('Load the van'), body: msg('The case goes into a cooled delivery van. The record says which van and which store.'), tech: ['cloud'] },
      { s: 46, title: msg('Cargo sensor'), body: msg('A sensor in the cargo area records the air temperature during the trip. The van’s panel shows the whole trip as a chart.'), tech: ['sensor'] },
      { s: 52, title: msg('Arrived'), body: msg('The van reaches the store. The arrival time is recorded.'), tech: ['cloud'] },
    ],
    from: 35.5,
    to: 53.5,
    route: ['evt-dc-dock-01', 'evt-van-arrive-01'],
    keys: [
      { s: 35.5, target: BATCH, span: 24 },
      { s: 40.5, target: BATCH, span: 16 },
      { s: 42, target: at('rfid-dock-gate', 1), span: 10 },
      { s: 44, target: at('delivery-van'), span: 10 }, // the loader carries the case into the van's rear doors
      { s: 46, target: BATCH, span: 16 },
      { s: 52, target: BATCH, span: 14 },
      { s: 53.5, target: at('receiving-scanner'), span: 13.5 },
    ],
  },
  {
    icon: 'phone',
    label: msg('Step 6: the store scans the case in, shelves the carton and a shopper scans its QR code'),
    title: msg('Store and shopper'),
    beats: [
      { s: 53.5, title: msg('Right case, right store?'), body: msg('The store checks that it received the case that left the distribution centre.') },
      { s: 54.5, title: msg('Receiving scan'), body: msg('A worker scans the case at the back door. The system compares it with the dispatch record. It matches: CASE-889-0175.'), tech: ['label', 'cloud'] },
      { s: 58, title: msg('Smart shelf'), body: msg('The cartons go on the shelf. A stock sensor counts them. The shelf label shows the best-before date.'), tech: ['sensor', 'cloud'] },
      { s: 61, title: msg('A shopper picks it up'), body: msg('A shopper takes carton CTN-889-004217. They want to know where it came from.') },
      { s: 63, title: msg('Scan the QR code'), body: msg('The phone scans the QR code on the carton. It asks the product cloud for this carton’s record.'), tech: ['qr', 'cloud'] },
      { s: 64.5, title: msg('The whole story'), body: msg('The phone shows the journey, from the ingredient lots to this shelf. Every line comes from a recorded event.') },
    ],
    from: 53.5,
    to: 66,
    keys: [
      { s: 53.5, target: at('receiving-scanner'), span: 16 },
      { s: 54.5, target: at('receiving-scanner', 1), span: 7 },
      { s: 56, target: at('receiving-scanner', 0), span: 5 },
      { s: 58, target: at('smart-shelf'), span: 9 },
      { s: 59.5, target: at('smart-shelf', 2), span: 4.5 },
      { s: 61, target: at('carton-qr', 1), span: 3.5 }, // the carton the shopper picks up and carries out
      { s: 63, target: at('carton-qr', 0), span: 1.4 },
      { s: 64.5, target: at('shopper-phone', 0), span: 1.3, side: 'left' },
      { s: 66, target: at('shopper-phone', 0), span: 2.6, side: 'left' }, // the dot stays on the phone screen at the end
    ],
  },
];

/** The two keys around batch time `s` in one step, and how far along between them (0–1). */
export function keysAround(step: WalkStep, s: number): { a: WalkKey; b: WalkKey; f: number } {
  const k = step.keys;
  if (s <= k[0].s) return { a: k[0], b: k[0], f: 0 };
  for (let i = 0; i < k.length - 1; i++) if (s < k[i + 1].s) return { a: k[i], b: k[i + 1], f: (s - k[i].s) / (k[i + 1].s - k[i].s) };
  return { a: k[k.length - 1], b: k[k.length - 1], f: 1 };
}

// Steps are contiguous (each starts where the last ends), so playing through never moves the clock back.

/** The caption showing at batch time `s`. */
export function beatAt(step: WalkStep, s: number): WalkBeat {
  let b = step.beats[0];
  for (const x of step.beats) if (x.s <= s) b = x;
  return b;
}

/** Real seconds a caption stays up: enough to read it once, at about 4.5 words a second. */
export function readSeconds(b: WalkBeat): number {
  const words = `${b.title} ${b.body}`.split(/\s+/).length;
  return Math.min(9, Math.max(4, 1.5 + words / 4.5));
}

/** Batch seconds per real second at batch time `s`: each beat's stretch of the clock plays over its reading time. */
export function rateAt(step: WalkStep, s: number): number {
  const i = step.beats.findLastIndex((b) => b.s <= s);
  const beat = step.beats[Math.max(0, i)];
  const end = step.beats[i + 1]?.s ?? step.to;
  return Math.max(0.05, (end - beat.s) / readSeconds(beat));
}

/** Total real seconds a step takes. */
export const stepSeconds = (step: WalkStep) => step.beats.reduce((sum, b) => sum + readSeconds(b), 0);
