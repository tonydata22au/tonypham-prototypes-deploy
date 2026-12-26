// The batch's story, acted out. Workers walk, carry, reach and press; forklifts lift pallets; trucks open,
// load, drive and unload. Story actions follow batch time, so they happen when the caption says they do and
// replay identically when the viewer seeks; background loops (the depot forklift, a few walkers) follow
// ambient time and never touch the batch.
import * as THREE from 'three';
import { TANKER_GONE, TRIPS } from '../data/vehicles';
import { SITES, SPOTS } from './layout';
import { FORK, M, animatePerson, box, cartonMaterials, cyl, group, makeForklift, makePerson, mat, setForklift, setVehicle, shadow, type Act, type Pose, type VehicleParts } from './models';
import { atKeys, atMoves, lerp, pulse, resolveKeys, smooth, type Key, type Move, type XZ } from './motion';

type Curve = THREE.CatmullRomCurve3;

export interface StoryRefs {
  scene: THREE.Scene;
  curves: { tanker: Curve; powder: Curve; linehaul: Curve; van: Curve };
  tanker: THREE.Object3D;
  powderTruck: THREE.Object3D;
  linehaul: THREE.Object3D;
  van: THREE.Object3D;
  /** The batch's case on the depot belt and in the van. */
  trackedCase: THREE.Object3D;
  /** The same case at the store. */
  storeCase: THREE.Object3D;
  heroCarton: THREE.Object3D;
  phone: THREE.Object3D;
  valve: THREE.Object3D;
  depotBeltY: number;
}

const L = FORK.load;
const FLOOR = 0.25; // factory and warehouse floor
const DEPOT_FLOOR = 0.32;
const STORE_FLOOR = 0.27;
const v3 = () => new THREE.Vector3();

/** A pallet of 25 kg powder bags, origin at the pallet's underside. */
function bagPallet(): THREE.Group {
  const g = group(box(1.3, 0.14, 1.1, M.wood(), 0, 0, 0));
  const bag = mat('#EFE6D2');
  for (let l = 0; l < 3; l++) for (let k = 0; k < 4; k++) g.add(box(0.6, 0.18, 0.42, bag, ((k % 2) - 0.5) * 0.62, 0.14 + l * 0.2, (Math.floor(k / 2) - 0.5) * 0.45));
  return shadow(g);
}

/** The batch's pallet of cases: two layers of four; the tracked case (red RFID label) is front left on top. */
function casePallet(): { g: THREE.Group; top: THREE.Object3D; tag: THREE.MeshStandardMaterial } {
  const g = group(box(1.3, 0.14, 1.1, M.wood(), 0, 0, 0));
  let top: THREE.Object3D = g;
  for (let l = 0; l < 2; l++)
    for (let k = 0; k < 4; k++) {
      const c = group(box(0.6, 0.42, 0.53, M.cardboard(), 0, 0, 0));
      c.position.set(((k % 2) - 0.5) * 0.62, 0.14 + l * 0.42, (Math.floor(k / 2) - 0.5) * 0.55);
      if (l === 1 && k === 2) {
        c.add(box(0.2, 0.14, 0.02, M.red(), 0, 0.18, 0.27));
        top = c;
      }
      g.add(c);
    }
  const tag = new THREE.MeshStandardMaterial({ color: '#E31837', roughness: 0.6 });
  g.add(box(0.36, 0.26, 0.03, tag, 0, 0.3, 0.57)); // "on hold" tag: red until the quality release, then green
  return { g: shadow(g), top, tag };
}

export function buildStory(r: StoryRefs) {
  const { scene } = r;
  const add = <T extends THREE.Object3D>(o: T) => (scene.add(o), o);
  const P = v3();
  const T = v3();

  /** A rigged worker. */
  const person = (top: string, bottom: string, opts: Parameters<typeof makePerson>[2] = {}) => add(makePerson(top, bottom, opts));
  const operator = (pose: Pose = 'stand', skin = '#E0B48A') => person('#F8FAFC', '#5B8DEF', { hat: 'hairnet', pose, skin });
  const hiVis = (pose: Pose = 'stand') => person('#F28C28', '#334155', { cap: '#FFCE02', pose });
  /** Put a person where their moves say, and pose them. */
  const act = (p: THREE.Object3D, start: { x: number; z: number; h: number }, moves: Move[], t: number, y: number, a: Act = {}) => {
    const g = atMoves(start, moves, t);
    const bob = animatePerson(p, { dist: g.dist, stride: g.stride, ...a });
    p.position.set(g.x, y + bob, g.z);
    p.rotation.y = g.h;
    p.updateMatrixWorld(true);
    return g;
  };
  /** World position of what a person holds (between the hands). */
  const holdAt = (p: THREE.Object3D, out: THREE.Vector3) => (p.userData.rig.hold as THREE.Object3D).getWorldPosition(out);
  /** Place a box-shaped load (origin at its underside) so its centre sits at `c`. */
  const centreAt = (o: THREE.Object3D, c: THREE.Vector3, halfH: number, yaw: number) => {
    o.position.set(c.x, c.y - halfH, c.z);
    o.rotation.set(0, yaw, 0);
  };
  const forklift = () => add(makeForklift());
  /** Pose a forklift from its keys; returns the key state. */
  const runForklift = (f: THREE.Object3D, keys: Key[], t: number, y: number, loaded: boolean) => {
    const k = atKeys(keys, t);
    f.position.set(k.x, y, k.z);
    f.rotation.y = k.h;
    setForklift(f, k.lift, k.dist, loaded ? 1 : 0);
    f.updateMatrixWorld(true);
    return k;
  };
  /** Where a pallet's underside sits on the forks (follows lift and mast tilt). */
  const onForks = (f: THREE.Object3D, o: THREE.Object3D) => {
    const carriage = (f.userData.forklift as { carriage: THREE.Object3D }).carriage;
    carriage.localToWorld(P.set(0, 0.03, 0.6));
    o.position.copy(P);
    o.rotation.set(0, f.rotation.y, 0);
  };
  /** Pin a load to a vehicle at vehicle-local `local` with local yaw `yaw`. */
  const inVehicle = (veh: THREE.Object3D, o: THREE.Object3D, local: THREE.Vector3, yaw: number) => {
    veh.updateMatrixWorld(true);
    o.position.copy(veh.localToWorld(P.copy(local)));
    o.rotation.set(0, veh.rotation.y + yaw, 0);
  };
  const localIn = (veh: THREE.Object3D, world: THREE.Vector3) => {
    veh.updateMatrixWorld(true);
    return veh.worldToLocal(world.clone());
  };
  /**
   * Drive a vehicle along a road between two times, easing off and braking: wheels turn with the distance and
   * the body pitches a little as it pulls away and stops. Returns the signed distance driven.
   */
  const drive = (veh: THREE.Object3D, curve: Curve, t0: number, t1: number, t: number, reverse = false) => {
    const len = curve.getLength();
    const d = (x: number) => len * smooth(t0, t1, x);
    const u = smooth(t0, t1, t);
    curve.getPointAt(u, P);
    curve.getTangentAt(u, T);
    veh.position.set(P.x, 0, P.z);
    veh.rotation.y = Math.atan2(T.x, T.z) + (reverse ? Math.PI : 0);
    const h = 0.05;
    const acc = (d(t + h) - 2 * d(t) + d(t - h)) / (h * h);
    veh.rotation.x = THREE.MathUtils.clamp(-acc * 0.0035 * (reverse ? -1 : 1), -0.03, 0.03);
    return d(t) * (reverse ? -1 : 1);
  };
  const parts = (veh: THREE.Object3D) => veh.userData.parts as VehicleParts;

  // ---------- Farm: a farmhand opens the silo valve before the tanker fills ----------
  const [ox, , oz] = SPOTS.silo;
  const farmhand = person('#2E8B57', '#2E6B47', { cap: '#F2F2F2', skin: '#C98E62' });
  const farmStart = { x: ox - 1.8, z: oz + 2.6, h: 0.9 };
  const farmMoves: Move[] = [
    { t0: -2.4, t1: -1.6, path: [[ox - 0.1, oz + 2.45]] }, // the valve side away from the hose, in clear view
    { t0: -1.6, t1: -1.5, face: 2.3 },
    { t0: -0.4, t1: 0.2, path: [[ox - 1.4, oz + 2.4]] }, // steps back clear of the hose to watch the tanker fill
    { t0: 0.2, t1: 0.4, face: 0.6 },
  ];

  // ---------- Factory intake: the forklift unloads the powder truck into quarantine ----------
  const [wx, , wz] = SPOTS.powderPallets;
  const slot = { x: wx, z: wz + 1.5 }; // the empty quarantine place, front row
  const deckXZ = { x: wx, z: 28.95 }; // the pallet on the truck's deck when it stops
  const intakePallet = add(bagPallet());
  r.curves.powder.getPointAt(1, P);
  r.curves.powder.getTangentAt(1, T);
  r.powderTruck.position.set(P.x, 0, P.z);
  r.powderTruck.rotation.set(0, Math.atan2(T.x, T.z), 0);
  const deckLocal = localIn(r.powderTruck, new THREE.Vector3(deckXZ.x, parts(r.powderTruck).floorY, deckXZ.z));
  const deckYaw = -r.powderTruck.rotation.y;
  const intakeLift = forklift();
  const intakeKeys = resolveKeys({ x: wx, z: 25.2, h: 0, lift: 0.1 }, [
    { t: 10.0 },
    { t: 10.15, lift: 0.63 },
    { t: 10.55, z: deckXZ.z - L },
    { t: 10.72, lift: 0.8 },
    { t: 11.12, z: 25.9 },
    { t: 11.27, lift: 1.15 },
    { t: 11.52, h: -Math.PI },
    { t: 11.92, z: slot.z + L, lift: -0.05 },
    { t: 12.22, z: 25.95, lift: 0.1 },
  ]);
  // A worker carries one bag to the scale, sets it down and reads the weight.
  const [scx, , scz] = SPOTS.scale;
  const weigher = operator();
  const weighStart = { x: wx + 1.6, z: wz + 3.4, h: -1.0 };
  const weighMoves: Move[] = [
    { t0: 12.3, t1: 12.6, path: [[wx + 2.4, wz + 2.65]] },
    { t0: 12.6, t1: 12.65, face: Math.PI },
    { t0: 12.85, t1: 13.25, path: [[scx - 1.2, scz]] },
    { t0: 13.25, t1: 13.3, face: Math.PI / 2 },
    { t0: 13.45, t1: 13.8, path: [[scx - 0.6, scz + 1.0], [scx + 1.0, scz + 1.0], [scx + 1.0, scz + 0.25]] },
    { t0: 13.8, t1: 13.9, face: Math.PI },
  ];
  const weighBag = add(shadow(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.42), mat('#EFE6D2'))));
  const bagOnPallet = new THREE.Vector3(wx + 2.4, 1.06, wz + 1.5 + 0.225);
  const bagOnScale = new THREE.Vector3(scx, 0.42, scz);
  // The lab tech takes a sample from a lot and tests it at the bench.
  const [lx, , lz] = SPOTS.labBench;
  const tech = operator('stand', '#C98E62');
  const techStart = { x: lx + 0.2, z: lz + 0.9, h: Math.PI };
  const techMoves: Move[] = [
    { t0: 13.6, t1: 14.0, path: [[wx, wz - 2.45]] },
    { t0: 14.0, t1: 14.05, face: 0 },
    { t0: 14.3, t1: 14.7, path: [[lx + 0.2, lz + 0.9]] },
    { t0: 14.7, t1: 14.8, face: Math.PI },
  ];
  const jar = add(shadow(cyl(0.05, 0.13, M.glass(), 0, 0, 0, 12)));
  const jarOnBench = new THREE.Vector3(lx - 0.1, 1.08, lz + 0.3);

  // ---------- Mixing: a worker on the platform tips a bag of powder into the hopper ----------
  const [bx, , bz] = SPOTS.blendTank;
  const mixer = operator();
  const mixStart = { x: bx + 3.2, z: bz + 0.9, h: -Math.PI / 2 };
  const mixBag = add(shadow(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.34), mat('#EFE6D2'))));
  const powder = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 4), M.white(), 14);
  powder.frustumCulled = false;
  add(powder);
  const hopperTop = new THREE.Vector3(bx + 1.9, 3.0, bz + 0.9);
  const mtx = new THREE.Matrix4();

  // ---------- Heat treatment: the operator checks the holding tube at the control panel ----------
  const [ex, , ez] = SPOTS.heatExchanger;
  const uhtOp = operator('stand', '#B9825A');

  // ---------- Packing: a worker carries the batch's case to the dispatch pallet ----------
  const [pkx, , pkz] = SPOTS.casePallet;
  const packer = operator('stand', '#C98E62');
  const packStart = { x: -6.75, z: 15.5, h: -Math.PI / 2 };
  const packMoves: Move[] = [
    { t0: 32.45, t1: 33.0, path: [[-6.6, 13.0], [-7.2, 10.0], [pkx, pkz + 1.15]] },
    { t0: 33.0, t1: 33.1, face: Math.PI },
    { t0: 33.4, t1: 34.0, path: [[-7.2, 10.0], [-6.6, 13.0], [-6.75, 15.5]] },
    { t0: 34.0, t1: 34.1, face: -Math.PI / 2 },
  ];
  const batchCase = add(shadow(group(box(0.62, 0.45, 0.55, M.cardboard(), 0, 0, 0), box(0.2, 0.14, 0.02, M.red(), 0, 0.18, 0.28))));
  const caseFloor = new THREE.Vector3(-7.45, FLOOR, 15.5);
  const caseOnStack = new THREE.Vector3(pkx, 1.78, pkz);

  // ---------- Finished goods: the forklift racks the pallet, then loads it into the truck ----------
  const [fx0, , fz0] = SPOTS.fgWarehouse;
  const fg = casePallet();
  add(fg.g);
  const fgFloor = new THREE.Vector3(fx0 + 1.6, FLOOR, fz0 + 2.4);
  const fgRack = new THREE.Vector3(fx0 + 1.6, 1.9, fz0 + 0.3);
  const fgLift = forklift();
  // The linehaul truck waits side-on by the east door with its curtains open.
  r.curves.linehaul.getPointAt(0, P);
  r.curves.linehaul.getTangentAt(0, T);
  r.linehaul.position.set(P.x, 0, P.z);
  r.linehaul.rotation.set(0, Math.atan2(T.x, T.z), 0);
  const sideX = P.x - 1.05; // the truck's west side
  const truckLocal = localIn(r.linehaul, new THREE.Vector3(sideX + 0.6, parts(r.linehaul).floorY, fgFloor.z + 0.9));
  const truckYaw = -r.linehaul.rotation.y;
  const fgKeys = resolveKeys({ x: fgFloor.x, z: fgFloor.z + L, h: -Math.PI, lift: -0.05 }, [
    { t: 33.5 },
    { t: 33.6, lift: 0.15 },
    { t: 33.85, lift: 1.72 },
    { t: 34.1, z: fgRack.z + L },
    { t: 34.2, lift: 1.6 },
    { t: 34.45, z: fgFloor.z + 0.9 },
    { t: 34.65, lift: 0.1 },
    { t: 35.5 },
    { t: 35.65, lift: 1.6 },
    { t: 35.85, z: fgRack.z + L },
    { t: 35.92, lift: 1.72 },
    { t: 36.15, z: fgFloor.z + 0.9 },
    { t: 36.35, lift: 0.72 },
    { t: 36.6, h: -1.5 * Math.PI },
    { t: 36.95, x: sideX + 0.6 - L },
    { t: 37.03, lift: 0.55 },
    { t: 37.3, x: fgFloor.x + 0.4, lift: 0.1 },
  ]);
  // Depot arrival: the truck backs into dock 1, its rear doors open, and the case rides a conveyor to the belt.
  const [dcx, , dcz] = SITES.depot.center;
  const backIn = new THREE.CatmullRomCurve3(
    Array.from({ length: 9 }, (_, i) => {
      const a = (Math.PI / 2) * (1 - i / 8);
      return new THREE.Vector3(dcx - 14 + 4 * Math.cos(a), 0, dcz + 10.4 + 4 * Math.sin(a));
    }),
  );
  const conveyorStart = new THREE.Vector3(dcx - 10, 0.86, dcz + 7.05);
  const conveyorEnd = new THREE.Vector3(dcx - 10, r.depotBeltY, dcz + 2.65);

  // ---------- Depot: a worker carries the case from the belt, round the van, into its side door ----------
  // The van's sliding door on its left side faces the camera at the depot and at the store; the case rides
  // just inside it. `vanStop` is where to stand at that door (and which way to face) when the van is at `u`.
  const vp = parts(r.van);
  const doorZ = vp.bodyZ + vp.bodyLen / 2 - 0.6;
  const vanCase = new THREE.Vector3(-0.55, vp.floorY, doorZ);
  const vanStop = (u: number) => {
    r.curves.van.getPointAt(u, P);
    r.curves.van.getTangentAt(u, T);
    r.van.position.set(P.x, 0, P.z);
    r.van.rotation.set(0, Math.atan2(T.x, T.z), 0);
    r.van.updateMatrixWorld(true);
    const spot = r.van.localToWorld(new THREE.Vector3(-1.65, 0, doorZ));
    const door = r.van.localToWorld(new THREE.Vector3(-1.0, 0, doorZ));
    return { x: spot.x, z: spot.z, face: Math.atan2(door.x - spot.x, door.z - spot.z) };
  };
  const atDepot = vanStop(0);
  const atStore = vanStop(1);
  const loader = hiVis();
  const [gx] = SPOTS.dockGate;
  const vanDockX = gx + 1;
  const loadStart = { x: vanDockX, z: dcz + 3.15, h: Math.PI };
  const ROUND: XZ[] = [[vanDockX, dcz + 6.7], [vanDockX - 2.9, dcz + 8.6], [vanDockX - 2.9, dcz + 11.6], [atDepot.x, atDepot.z]];
  const loadMoves: Move[] = [
    { t0: 43.45, t1: 44.6, path: ROUND },
    { t0: 44.6, t1: 44.65, face: atDepot.face },
    { t0: 44.95, t1: 46.0, path: [...ROUND.slice(0, -1).reverse(), [vanDockX, dcz + 3.15]] },
    { t0: 46.0, t1: 46.1, face: Math.PI },
  ];
  const beltEnd = new THREE.Vector3(vanDockX, r.depotBeltY, dcz + 2.5);

  // ---------- Store: the clerk brings the case in, scans it, then stocks the smart shelf ----------
  const [kx, , kz] = SPOTS.receivingCounter;
  const clerk = person('#F28C28', '#334155', { skin: '#E0B48A' });
  const clerkStart = { x: kx + 1.0, z: kz - 0.9, h: 0 };
  // Inside, the path keeps west of the crates by the counter; outside, it goes round the van's rear.
  const TO_DOOR: XZ[] = [[kx - 1.2, kz - 0.9], [kx - 2.3, kz - 0.2], [kx - 2.3, kz + 1.6], [kx - 1.2, kz + 2.4]];
  const ROUND_VAN: XZ[] = [[kx - 1.4, kz + 3.4], [kx - 3.1, kz + 3.8], [kx - 3.2, kz + 6.6], [atStore.x, atStore.z]];
  const BACK: XZ[] = [...ROUND_VAN.slice(0, -1).reverse(), [kx - 1.2, kz + 2.4], [kx - 2.3, kz + 1.6], [kx - 2.3, kz - 0.2], [kx - 1.2, kz - 0.9], [kx - 0.2, kz - 0.9]];
  const [ssx, , ssz] = SPOTS.smartShelf;
  const TO_SHELF: XZ[] = [[kx + 2.0, kz - 1.5], [kx + 5.2, kz - 1.5], [kx + 5.3, ssz + 0.8], [ssx - 0.6, ssz + 0.9]];
  const clerkMoves: Move[] = [
    { t0: 52.4, t1: 53.0, path: TO_DOOR },
    { t0: 53.15, t1: 53.8, path: ROUND_VAN },
    { t0: 53.8, t1: 53.85, face: atStore.face },
    { t0: 54.1, t1: 55.1, path: BACK },
    { t0: 55.1, t1: 55.15, face: 0 },
    { t0: 55.3, t1: 55.4, path: [[kx + 1.1, kz - 0.9]] },
    { t0: 55.4, t1: 55.42, face: 0 },
    { t0: 57.65, t1: 58.5, path: TO_SHELF },
    { t0: 58.5, t1: 58.6, face: Math.PI },
    { t0: 59.1, t1: 59.9, path: [...TO_SHELF.slice(0, -1).reverse(), [kx + 1.1, kz - 0.9]] },
    { t0: 59.9, t1: 60.0, face: 0 },
  ];
  const counterSpot = new THREE.Vector3(kx - 0.3, 1.33, kz);
  const tray = add(shadow(group(box(0.5, 0.05, 0.34, M.cardboard(), 0, 0, 0), new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.3), cartonMaterials()))));
  (tray.children[1] as THREE.Mesh).position.y = 0.23;
  const shelfSpot = new THREE.Vector3(ssx - 0.6, 0.95, ssz + 0.05);

  // ---------- Shopper: picks the carton off the smart shelf, walks out and scans it ----------
  const shopper = person('#2F8FBF', '#3B5B85', { skin: '#E0B48A' });
  shopper.add(r.phone);
  const shopStart = { x: ssx + 0.4, z: ssz + 0.95, h: Math.PI };
  const [shx, , shz] = SPOTS.shopper;
  const shopMoves: Move[] = [
    { t0: 61.35, t1: 62.55, path: [[ssx + 2.6, ssz + 1.3], [ssx + 5.2, ssz + 0.8], [ssx + 5.4, ssz - 1.2], [ssx + 6.0, ssz - 2.0], [shx - 1.3, shz + 0.1], [shx, shz]] },
    { t0: 62.55, t1: 62.7, face: Math.PI / 4 },
  ];
  const cartonOnShelf = new THREE.Vector3(ssx + 0.4, 0.95, ssz + 0.12);
  const inHand = new THREE.Vector3(0.24, 1.08, 0.42);

  // ---------- Background: the depot forklift moves a pallet between the floor and a rack, on a loop ----------
  const depotLift = forklift();
  const depotPallet = add(bagPallet());
  const F = { x: dcx - 11.6, z: dcz - 2.6 };
  const rackD = new THREE.Vector3(dcx - 8, 1.9, dcz - 5.6);
  const DL = 26;
  const depotKeys = resolveKeys({ x: dcx - 3.5, z: F.z, h: -Math.PI / 2, lift: 0.1 }, [
    { t: 1 },
    { t: 4, x: F.x + L, lift: -0.07 },
    { t: 4.6, lift: 0.12 },
    { t: 6, x: rackD.x },
    { t: 6.9, h: -Math.PI },
    { t: 8.3, lift: 1.63 },
    { t: 9.3, z: rackD.z + L },
    { t: 9.8, lift: 1.51 },
    { t: 10.8, z: F.z },
    { t: 12, lift: 0.1 },
    { t: 13 },
    { t: 14.2, lift: 1.51 },
    { t: 15.2, z: rackD.z + L },
    { t: 15.7, lift: 1.63 },
    { t: 16.7, z: F.z },
    { t: 18, lift: 0.12 },
    { t: 18.9, h: -Math.PI / 2 },
    { t: 20.1, x: F.x + L },
    { t: 20.6, lift: -0.07 },
    { t: 23.6, x: dcx - 3.5, lift: 0.1 },
    { t: DL },
  ]);
  // A few people going about their work, on loops.
  const loop = (t: number, period: number) => ((t % period) + period) % period;
  const walkers = [
    { p: person('#2E8B57', '#2E6B47', { cap: '#F2F2F2', pose: 'crate', skin: '#B9825A' }), a: [-62, 1] as XZ, b: [-58, 3.6] as XZ, y: 0.08, period: 12, carry: true },
    { p: operator('crate'), a: [-29.5, 6.5] as XZ, b: [-29.5, 14.5] as XZ, y: FLOOR, period: 14, carry: true },
    { p: person('#E9C46A', '#3B5B85', { pose: 'hold', skin: '#B9825A' }), a: [SITES.store.center[0] - 3, SITES.store.center[2] - 3.85] as XZ, b: [SITES.store.center[0] + 2.5, SITES.store.center[2] - 3.85] as XZ, y: STORE_FLOOR, period: 13, carry: false },
  ];
  const walkerMoves = (w: (typeof walkers)[number]): Move[] => {
    const k = w.period / 13;
    return [
      { t0: 0, t1: 5 * k, path: [w.b] },
      { t0: 5 * k, t1: 5.4 * k, face: w.carry ? Math.atan2(w.a[0] - w.b[0], w.a[1] - w.b[1]) + Math.PI : Math.PI },
      { t0: 6.4 * k, t1: 11.4 * k, path: [w.a] },
      { t0: 11.4 * k, t1: 11.8 * k, face: w.carry ? Math.atan2(w.b[0] - w.a[0], w.b[1] - w.a[1]) + Math.PI : Math.PI },
    ];
  };

  const shown = (o: THREE.Object3D, on: boolean) => (o.visible = on);

  return {
    shopper,
    lifts: { 'intake-forklift': intakeLift, 'goods-forklift': fgLift, 'depot-forklift': depotLift },
    /** Where the batch is at batch time `sim`, for its marker and the walkthrough camera. */
    batchAt(sim: number, out: THREE.Vector3): THREE.Vector3 {
      if (sim < 10.62) return out.copy(r.powderTruck.position).setY(3.9);
      if (sim < 19) return intakePallet.getWorldPosition(out).setY(2.6);
      if (sim < 24) return out.set(bx, 5.0, bz);
      if (sim < 29) return out.set(ex - 1.6, 3.0, ez);
      if (sim < 32.35) return out.set(-7.6, 3.2, 14.65);
      if (sim < 33.45) return batchCase.getWorldPosition(out).add(T.set(0, 1.2, 0));
      if (sim < 37.5) return fg.g.getWorldPosition(out).add(T.set(0, 2.2, 0));
      if (sim < 41.3) return out.copy(r.linehaul.position).setY(3.9);
      if (sim < 44.85) return r.trackedCase.getWorldPosition(out).add(T.set(0, 0.9, 0));
      if (sim < 53.9) return out.copy(r.van.position).setY(3.4);
      if (sim < 59) return r.storeCase.getWorldPosition(out).add(T.set(0, 0.9, 0));
      if (sim < 61.25) return out.set(ssx + 1.2, 2.1, ssz);
      return r.heroCarton.getWorldPosition(out).add(T.set(0.75, 0.55, -0.75));
    },

    update(sim: number, ambient: number) {
      // Farm.
      act(farmhand, farmStart, farmMoves, sim, 0.12, { reach: pulse(-1.5, -0.55, sim) });
      r.valve.rotation.z = smooth(-1.4, -0.65, sim) * Math.PI * 2;
      // Tanker and powder truck on their roads.
      setVehicle(r.tanker, { dist: drive(r.tanker, r.curves.tanker, ...TRIPS['farm-tanker'], sim) });
      r.tanker.visible = sim < TANKER_GONE;
      setVehicle(r.powderTruck, { dist: drive(r.powderTruck, r.curves.powder, ...TRIPS['powder-truck'], sim) });

      // Intake.
      runForklift(intakeLift, intakeKeys, sim, FLOOR, sim >= 10.62 && sim < 11.9);
      if (sim < 10.62) inVehicle(r.powderTruck, intakePallet, deckLocal, deckYaw);
      else if (sim < 11.9) onForks(intakeLift, intakePallet);
      else centreAt(intakePallet, P.set(slot.x, FLOOR, slot.z), 0, 0);
      act(weigher, weighStart, weighMoves, sim, FLOOR, { low: Math.max(pulse(12.62, 12.88, sim), pulse(13.28, 13.48, sim)), carry: sim >= 12.75 && sim < 13.4 ? 1 : 0, reach: pulse(13.9, 14.35, sim) });
      if (sim < 12.75) weighBag.position.copy(bagOnPallet);
      else if (sim < 13.4) holdAt(weigher, weighBag.position);
      else weighBag.position.copy(bagOnScale);
      weighBag.rotation.set(0, sim >= 12.75 && sim < 13.4 ? weigher.rotation.y : 0, 0);
      act(tech, techStart, techMoves, sim, FLOOR, { low: pulse(14.05, 14.3, sim), carry: sim >= 14.2 && sim < 14.92 ? 0.6 : 0, reach: Math.max(pulse(14.78, 15.0, sim), pulse(15.1, 15.65, sim)) });
      shown(jar, sim >= 14.2);
      if (sim < 14.92) holdAt(tech, jar.position).y -= 0.06;
      else jar.position.copy(jarOnBench);

      // Mixing: lift the bag over the rim, tip it, toss the empty sack, take the next bag.
      const lift = Math.min(smooth(19.6, 20.0, sim), 1 - smooth(20.85, 21.15, sim));
      const low = pulse(21.2, 21.8, sim);
      act(mixer, mixStart, [], sim, 1.62, { lift, low, carry: 1 - Math.max(lift, low) });
      const sackGone = sim >= 21.05 && sim < 21.5;
      shown(mixBag, !sackGone);
      holdAt(mixer, mixBag.position);
      const tip = sim < 21.05 ? smooth(20.0, 20.5, sim) : 0;
      mixBag.rotation.set(0, mixer.rotation.y, 0);
      mixBag.rotateX(tip * 1.6);
      mixBag.scale.set(1, sim < 21.05 ? lerp(1, 0.3, smooth(20.05, 20.75, sim)) : 1, 1);
      const pouring = sim > 20.1 && sim < 20.8;
      powder.visible = pouring;
      if (pouring)
        for (let i = 0; i < powder.count; i++) {
          const f = ((sim - 20.1) * 2.6 + i / powder.count) % 1;
          P.copy(mixBag.position).lerp(hopperTop, f);
          P.y = lerp(mixBag.position.y, hopperTop.y, f * f) + Math.sin(i * 7.1) * 0.03;
          powder.setMatrixAt(i, mtx.makeTranslation(P.x + Math.sin(i * 3.3) * 0.05, P.y, P.z + Math.cos(i * 2.1) * 0.05));
        }
      powder.instanceMatrix.needsUpdate = true;

      // Heat treatment.
      act(uhtOp, { x: ex + 2.5, z: ez - 0.2, h: Math.PI }, [], sim, FLOOR, { reach: pulse(26.8, 27.45, sim) });

      // Packing.
      act(packer, packStart, packMoves, sim, FLOOR, { low: Math.max(pulse(32.2, 32.5, sim), pulse(33.1, 33.32, sim)), carry: sim >= 32.35 && sim < 33.25 ? 1 : 0 });
      shown(batchCase, sim < 33.45);
      if (sim < 32.35) centreAt(batchCase, P.copy(caseFloor).setY(FLOOR + 0.225), 0.225, 0);
      else if (sim < 33.25) centreAt(batchCase, holdAt(packer, P), 0.225, packer.rotation.y);
      else centreAt(batchCase, P.copy(caseOnStack).setY(caseOnStack.y + 0.225), 0.225, 0);

      // Finished goods: rack, release (the tag turns green), load.
      runForklift(fgLift, fgKeys, sim, FLOOR, (sim >= 33.55 && sim < 34.17) || (sim >= 35.89 && sim < 37.0));
      shown(fg.g, sim >= 33.2);
      fg.tag.color.set(sim >= 35 ? '#16A34A' : '#E31837');
      if (sim < 33.55) centreAt(fg.g, fgFloor, 0, 0);
      else if (sim < 34.17) onForks(fgLift, fg.g);
      else if (sim < 35.89) centreAt(fg.g, fgRack, 0, 0);
      else if (sim < 37.0) onForks(fgLift, fg.g);
      else inVehicle(r.linehaul, fg.g, truckLocal, truckYaw);
      shown(fg.top, sim < 41.3);
      // The linehaul: curtains open for loading, then the drive, the back-in and the rear doors at the depot.
      const lhDist = sim < 40.5 ? drive(r.linehaul, r.curves.linehaul, ...TRIPS['depot-truck'], sim) : r.curves.linehaul.getLength() + drive(r.linehaul, backIn, 40.5, 41.1, sim, true);
      setVehicle(r.linehaul, { dist: lhDist, curtains: Math.min(smooth(35.3, 35.5, sim), 1 - smooth(37.3, 37.5, sim)), doors: smooth(41.1, 41.3, sim) });

      // The tracked case from the depot dock to the van.
      const lp = parts(r.linehaul);
      shown(r.trackedCase, sim >= 41.3 && sim < 53.9);
      if (sim >= 41.3 && sim < 41.45) {
        r.linehaul.updateMatrixWorld(true);
        const from = r.linehaul.localToWorld(new THREE.Vector3(0, lp.floorY, lp.rearZ + 0.4));
        r.trackedCase.position.copy(from.lerp(conveyorStart, smooth(41.3, 41.45, sim)));
      } else if (sim >= 41.45 && sim < 41.95) r.trackedCase.position.copy(conveyorStart).lerp(conveyorEnd, smooth(41.45, 41.95, sim));
      else if (sim >= 41.95 && sim < 43.25) r.trackedCase.position.set(lerp(dcx - 10, vanDockX, smooth(41.95, 43.25, sim)), r.depotBeltY, dcz + 2.5);
      r.trackedCase.rotation.set(0, 0, 0);
      // The loader takes it off the belt and puts it in the van.
      act(loader, loadStart, loadMoves, sim, DEPOT_FLOOR, { reach: Math.max(pulse(43.2, 43.5, sim), pulse(44.65, 44.92, sim)), carry: sim >= 43.35 && sim < 44.75 ? 1 : 0 });
      if (sim >= 43.25 && sim < 44.85) {
        holdAt(loader, P);
        P.y -= 0.225;
        if (sim < 43.45) r.trackedCase.position.copy(beltEnd).lerp(P, smooth(43.25, 43.45, sim));
        else if (sim < 44.7) r.trackedCase.position.copy(P);
        else {
          r.van.updateMatrixWorld(true);
          r.trackedCase.position.copy(P).lerp(r.van.localToWorld(vanCase.clone()), smooth(44.7, 44.85, sim));
        }
        r.trackedCase.rotation.y = loader.rotation.y;
      }
      const sideDoor = Math.max(Math.min(smooth(44.3, 44.5, sim), 1 - smooth(44.9, 45.05, sim)), Math.min(smooth(53.4, 53.6, sim), 1 - smooth(54.15, 54.35, sim)));
      setVehicle(r.van, { dist: drive(r.van, r.curves.van, ...TRIPS['delivery-van'], sim), sideDoors: sideDoor });
      if (sim >= 44.85) inVehicle(r.van, r.trackedCase, vanCase, 0);

      // Store: fetch the case, put it on the counter, scan it, stock the shelf.
      act(clerk, clerkStart, clerkMoves, sim, STORE_FLOOR, {
        reach: Math.max(pulse(53.85, 54.12, sim), pulse(55.15, 55.32, sim), pulse(55.42, 56.45, sim, 0.12), pulse(57.45, 57.68, sim)),
        carry: (sim >= 54.0 && sim < 55.25) || (sim >= 57.6 && sim < 58.75) ? 1 : 0,
        low: pulse(58.6, 59.1, sim),
      });
      shown(r.storeCase, sim >= 53.9);
      if (sim >= 53.9) {
        holdAt(clerk, P);
        P.y -= 0.225;
        r.van.updateMatrixWorld(true);
        if (sim < 54.05) r.storeCase.position.copy(r.van.localToWorld(vanCase.clone())).lerp(P, smooth(53.9, 54.05, sim));
        else if (sim < 55.15) r.storeCase.position.copy(P);
        else r.storeCase.position.copy(P).lerp(counterSpot, smooth(55.15, 55.3, sim));
        r.storeCase.rotation.set(0, sim < 55.3 ? clerk.rotation.y : 0, 0);
      }
      shown(tray, sim >= 57.5 && sim < 59.0);
      if (sim >= 57.5 && sim < 59.0) {
        holdAt(clerk, P);
        P.y -= 0.1;
        if (sim < 57.65) tray.position.copy(counterSpot).setY(1.78).lerp(P, smooth(57.5, 57.65, sim));
        else if (sim < 58.7) tray.position.copy(P);
        else tray.position.copy(P).lerp(shelfSpot, smooth(58.7, 58.95, sim));
        tray.rotation.y = clerk.rotation.y;
      }

      // Shopper: steps down from the store's raised floor to the pavement outside.
      act(shopper, shopStart, shopMoves, sim, STORE_FLOOR - 0.15 * smooth(62.0, 62.5, sim), { reach: pulse(61.0, 61.35, sim), holdR: smooth(61.2, 61.4, sim), phone: smooth(62.6, 62.95, sim) });
      const ph = smooth(62.6, 62.95, sim);
      r.phone.position.set(lerp(-0.2, -0.22, ph), lerp(0.86, 1.58, ph), lerp(0.14, 0.4, ph));
      r.phone.rotation.set(lerp(-1.3, -0.3, ph), lerp(0, 0.2, ph), 0);
      if (sim < 61.1) r.heroCarton.position.copy(cartonOnShelf);
      else {
        const held = shopper.localToWorld(P.copy(inHand));
        if (sim < 61.3) r.heroCarton.position.copy(cartonOnShelf).lerp(held, smooth(61.1, 61.3, sim));
        else r.heroCarton.position.copy(held);
      }
      r.heroCarton.rotation.set(0, sim < 61.1 ? 0 : shopper.rotation.y - 0.15, 0);

      // Background loops.
      const td = loop(ambient, DL);
      runForklift(depotLift, depotKeys, td, DEPOT_FLOOR, (td >= 4.3 && td < 9.6) || (td >= 15.5 && td < 20.4));
      if (td < 4.3 || td >= 20.4) centreAt(depotPallet, P.set(F.x, DEPOT_FLOOR, F.z), 0, -Math.PI / 2);
      else if (td < 9.6 || td >= 15.5) onForks(depotLift, depotPallet);
      else centreAt(depotPallet, rackD, 0, -Math.PI);
      for (const w of walkers) {
        const t = loop(ambient, w.period);
        const k = w.period / 13;
        const pause = Math.max(pulse(5.4 * k, 6.4 * k, t), pulse(11.8 * k, 12.8 * k, t));
        act(w.p, { x: w.a[0], z: w.a[1], h: 0 }, walkerMoves(w), t, w.y, w.carry ? { carry: 1, low: pause } : { reach: pause });
      }
    },
  };
}

export type Story = ReturnType<typeof buildStory>;
