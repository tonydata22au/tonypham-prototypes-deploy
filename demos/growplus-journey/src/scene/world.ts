// Builds the continuous landscape and animates it from the one simulation clock.
// Repeating machinery uses ambient time; the tracked batch (tanker, case, van) uses batch time,
// so a decorative loop can never add a record.
import * as THREE from 'three';
import { msg } from '../i18n';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { HotspotId } from '../data/types';
import type { VehicleId } from '../data/vehicles';
import { ANCHORS, CLOUD, CROSSING, FIELDS, MEDIUM_SPAN, PARKED_TRUCKS, RIDERS, ROUTES, SHOP_BIKES, SITES, SPOTS } from './layout';
import { buildExteriors, gableRoof, hall, ribs, roofing, type Building } from './exterior';
import { buildStory } from './story';
import {
  CARTON,
  M,
  PALETTE,
  TREE,
  box,
  cartonInstances,
  cyl,
  group,
  makeCarton,
  makeChicken,
  makeCow,
  makeDog,
  makePerson,
  makeMotorbike,
  makeSign,
  rbox,
  type Pose,
  makePhone,
  makeTank,
  makeVehicle,
  mat,
  pipe,
  liveryTexture,
  seeThrough,
  shadow,
  shelfLabelTexture,
} from './models';

export interface World {
  scene: THREE.Scene;
  /** What a click can hit: each carries a `hotspotId` or a `vehicleId` in its userData. */
  pickables: THREE.Object3D[];
  /** A vehicle's model. Its `userData.box` is its size in its own coordinates. */
  vehicle(id: VehicleId): THREE.Object3D;
  anchor(id: HotspotId, out: THREE.Vector3): THREE.Vector3;
  batchMarker(sim: number, out: THREE.Vector3): THREE.Vector3;
  /** World position of close-up part label i (names in PART_NAMES), or null if there is none. */
  part(id: HotspotId, i: number, out: THREE.Vector3): THREE.Vector3 | null;
  update(ambient: number, sim: number, released: ReadonlySet<string>, ambientDt: number): void;
  /** Open or close the two factory buildings; they fade over a few frames of update(). */
  openUp(open: Record<Building, boolean>): void;
  /** Far things fade into the background from the low angle. The camera stands `distance` metres from its subject. */
  haze(distance: number, low: number): void;
  pulse(id: HotspotId): void;
  /** Ring a checkpoint, and turn a vehicle's body to glass. */
  select(id: HotspotId | null, vehicle: VehicleId | null): void;
  /** Trace mode: draw the batch's path as a bright line over everything; null removes it. */
  setTrace(legs: Array<Array<[number, number]>> | null, overlay?: boolean): void;
  /** Redraw text painted into the scene (signs, the phone screen) in the current language. */
  relabel(): void;
  dispose(): void;
}

const GROUND = '#E9EEF7'; // the ground as the light makes it look, so its far end fades out without an edge
const PAVEMENT = '#E9EDF4';

const V = (p: readonly number[]) => new THREE.Vector3(p[0], p[1], p[2]);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function curveOf(pts: Array<[number, number]>) {
  return new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
}

function tag(o: THREE.Object3D, id: HotspotId, pickables: THREE.Object3D[]) {
  o.userData.hotspotId = id;
  pickables.push(o);
  return o;
}

/** A flat road ribbon with a dashed centre line, built from the same curve the vehicles follow. */
function road(curve: THREE.Curve<THREE.Vector3>, width: number): THREE.Group {
  const n = Math.ceil(curve.getLength() / 0.6);
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const dashes: THREE.Matrix4[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const l = Math.hypot(t.x, t.z) || 1;
    const nx = -t.z / l;
    const nz = t.x / l;
    pos.push(p.x + (nx * width) / 2, 0.05, p.z + (nz * width) / 2, p.x - (nx * width) / 2, 0.05, p.z - (nz * width) / 2);
    nor.push(0, 1, 0, 0, 1, 0);
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    if (i % 4 === 0 && i > 0 && i < n) dashes.push(new THREE.Matrix4().makeRotationY(Math.atan2(t.x, t.z)).setPosition(p.x, 0.07, p.z));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const ribbon = new THREE.Mesh(geo, mat('#C3CDDC', { rough: 1, side: THREE.DoubleSide }));
  ribbon.receiveShadow = true;
  const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.02, 0.9), mat('#FFFFFF'), dashes.length);
  dashes.forEach((m, i) => dash.setMatrixAt(i, m));
  return group(ribbon, dash);
}

/** Gable roof for a w × d footprint whose eaves sit at height h. */
export function buildWorld(renderer: THREE.WebGLRenderer): World {
  const scene = new THREE.Scene();
  const signs = new Set<THREE.Group>();
  const keepSign = (g: THREE.Group) => (signs.add(g), g);
  // Trace line: drawn on top of roofs and machines so the whole path stays readable in trace mode.
  const traceGroup = new THREE.Group();
  const traceMat = new THREE.MeshBasicMaterial({ color: '#FFCE02', depthTest: false, transparent: true, opacity: 0.92 });
  const routeMat = new THREE.MeshBasicMaterial({ color: '#FFCE02' });
  scene.add(traceGroup);
  scene.background = new THREE.Color(GROUND);
  const fog = new THREE.Fog(GROUND);
  scene.fog = fog;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.5;
  const pickables: THREE.Object3D[] = [];
  const textures: THREE.Texture[] = [];
  const rib = ribs(); // sheet-metal ribs for the farm's barn and sheds
  textures.push(rib);

  // Daylight from one direction, soft contact shadows, a limited shadow budget.
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#C9D2E4', 0.8));
  const sun = new THREE.DirectionalLight('#FFFDF8', 3);
  sun.position.set(-85, 95, 40);
  sun.target.position.set(-6, 0, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -105, right: 105, top: 80, bottom: -80, near: 20, far: 320 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 3;
  sun.shadow.intensity = 1; // soft, light shadows: shapes stay readable without dark smudges in close-ups
  scene.add(sun, sun.target);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), mat('#DDE4F1', { rough: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  let valve!: THREE.Object3D; // the silo's outlet valve: the farmhand turns it before the tanker fills
  // ---------- Roads ----------
  const curves = {
    tanker: curveOf(ROUTES.tanker),
    linehaul: curveOf(ROUTES.linehaul),
    van: curveOf(ROUTES.van),
    powder: curveOf(ROUTES.powder),
  };
  for (const c of [curves.tanker, curves.powder, curves.linehaul, curves.van, curveOf(ROUTES.main), curveOf(ROUTES.street)]) scene.add(road(c, 3.4));
  {
    const stripes = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.02, 0.34), mat('#FFFFFF'), 6);
    const m = new THREE.Matrix4();
    const [cx, cz] = CROSSING.center;
    const ax = Math.cos(CROSSING.angle);
    const az = -Math.sin(CROSSING.angle);
    for (let i = 0; i < 6; i++) {
      const o = (i - 2.5) * 0.6;
      m.makeRotationY(CROSSING.angle).setPosition(cx - az * o, 0.08, cz + ax * o);
      stripes.setMatrixAt(i, m);
    }
    stripes.rotation.y = 0;
    scene.add(stripes);
  }

  // ---------- Trees (instanced) ----------
  const treeSpots: Array<[number, number, number]> = [
    [-84, 10, 1], [-84, 16, 1.2], [-84, 23, 0.9], [-84, 30, 1.1], [-80, 6, 1], [-72, 5.5, 1.2], [-62, 5, 0.9], [-52, 5.2, 1.1],
    [-86, 36, 1], [-60, 41, 1.1], [-70, 41, 0.9], [-44, 22, 1], [-40, 14, 1.2], [-41, 2, 0.9], [-30, -2, 1.1], [-18, -3.5, 1],
    [-58, 46, 1.1], [-46, -22, 0.9], [-34, -26, 1.2], [6, -36, 1], [-8, -34, 1.1], [14, 2, 0.9], [-22, -14, 1], [-24, -24, 1.2],
    [16, -31, 1.1], [24, -27, 0.9], [26, -18, 1], [14, -16, 0.8], [30, -28, 1.1], [44, -27, 0.9], [60, -28, 1.1], [62, -16, 1],
    [50, -2, 1], [40, 0, 1.1], [24, 2, 0.9], [-50, 44, 1],
  ];
  {
    const trunks = new THREE.InstancedMesh(TREE.trunk, mat('#8B6B52'), treeSpots.length);
    const crowns = new THREE.InstancedMesh(TREE.crown, mat('#FFFFFF', { rough: 0.95 }), treeSpots.length);
    const shades = ['#5FAE62', '#54A35A', '#74BC6C', '#4B9655'].map((c) => new THREE.Color(c));
    const m = new THREE.Matrix4();
    treeSpots.forEach(([x, z, s], i) => {
      m.makeScale(s, s, s).setPosition(x, 0.9 * s, z);
      trunks.setMatrixAt(i, m);
      m.makeScale(s, s, s).setPosition(x, 3.1 * s, z);
      crowns.setMatrixAt(i, m);
      crowns.setColorAt(i, shades[i % shades.length]);
    });
    trunks.castShadow = crowns.castShadow = true;
    scene.add(trunks, crowns);
  }

  // ---------- 1 · Farm ----------
  const cows: Array<{ g: THREE.Group; head: THREE.Object3D; x: number }> = [];
  let robotArm: THREE.Object3D;
  {
    const [cx, , cz] = SITES.farm.center;
    scene.add(box(36, 0.12, 30, mat('#8CC152', { rough: 1 }), cx, 0, cz));
    scene.add(box(15, 0.03, 13, mat('#79B547', { rough: 1 }), cx - 8, 0.12, cz));
    scene.add(box(10, 0.03, 2.2, mat('#C9A26B', { rough: 1 }), cx + 9, 0.12, cz + 10.5)); // gravel bay
    // Fence with a gap at the gate.
    const posts: THREE.Matrix4[] = [];
    const m4 = (x: number, z: number) => new THREE.Matrix4().setPosition(x, 0.55, z);
    for (let x = -18; x <= 18; x += 2) {
      posts.push(m4(cx + x, cz - 15));
      if (x < 12) posts.push(m4(cx + x, cz + 15));
    }
    for (let z = -13; z <= 13; z += 2) {
      posts.push(m4(cx - 18, cz + z));
      posts.push(m4(cx + 18, cz + z));
    }
    const fence = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1.1, 0.16), mat('#9C7B5C'), posts.length);
    posts.forEach((p, i) => fence.setMatrixAt(i, p));
    fence.castShadow = true;
    scene.add(fence);
    for (const [x0, z0, x1, z1] of [
      [-18, -15, 18, -15],
      [-18, 15, 12, 15],
      [-18, -15, -18, 15],
      [18, -15, 18, 9],
    ]) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const rail = box(x1 === x0 ? 0.08 : len, 0.08, x1 === x0 ? len : 0.08, mat('#B08D6B'), cx + (x0 + x1) / 2, 0.85, cz + (z0 + z1) / 2);
      scene.add(rail);
    }
    // Barn: red sheet metal under the same ribbed green roof as the other sites, with a braced door.
    const red = '#C0392B';
    const barn = group(
      hall({ x: 0, z: 0, w: 8.5, d: 6.8, eaves: 4.4, rise: 2.4, ridge: 'x', front: red, side: red }, rib, 0),
      box(2.6, 3.3, 0.06, M.white(), 0, 0, 3.72),
      box(2.3, 3.1, 0.04, mat('#9B2C22'), 0, 0, 3.75),
      box(0.06, 1.1, 1.1, M.white(), 4.57, 4.4, 0), // hayloft window in the gable end
      box(0.04, 0.8, 0.8, M.ink(), 4.61, 4.55, 0),
    );
    for (const lean of [-0.64, 0.64]) {
      const brace = box(0.14, 3.6, 0.03, M.white(), 0, -0.25, 3.79);
      brace.rotation.z = lean;
      barn.add(brace);
    }
    barn.position.set(cx - 12.2, 0.12, cz - 10.2);
    scene.add(shadow(barn));
    // Herd.
    const herd: Array<[number, number, number]> = [
      [-11, -4, 0.4], [-7, -6, 2.4], [-12.5, 1, 1.2], [-5, -1, -0.6], [-9, 4, 2.9], [-3.5, 4.5, 0.9],
    ];
    for (const [x, z, r] of herd) {
      const g = makeCow();
      g.position.set(cx + x, 0.12, cz + z);
      g.rotation.y = r;
      scene.add(g);
      cows.push({ g, head: g.getObjectByName('head')!, x: cx + x });
    }
    // Automated milking station: open shed, stalls, robot, collection pipe and tagged vessel.
    const [sx, , sz] = SPOTS.milkingShed;
    const shed = new THREE.Group();
    shed.add(box(9, 0.2, 7, mat('#D8D5CE'), 0, 0.12, 0));
    // The half roof covers the back of the shed; its three posts reach up into it.
    for (const px of [-4.3, 0, 4.3]) shed.add(box(0.25, 3.95, 0.25, M.white(), px, 0.3, -3.3));
    shed.add(box(9, 1.1, 0.2, M.paleWall(), 0, 0.3, -3.4));
    const roof = roofing(rib, 9.6, 4.2);
    roof.position.set(0, 4.05, -1.6);
    roof.rotation.x = 0.16;
    shed.add(roof);
    for (const x of [-2.6, 0.2]) {
      shed.add(box(0.08, 1.1, 2.6, M.steel(), x - 1.1, 0.32, 0.2), box(0.08, 1.1, 2.6, M.steel(), x + 1.1, 0.32, 0.2));
      shed.add(box(2.28, 0.08, 0.08, M.steel(), x, 1.42, 1.5));
    }
    const stallCow = makeCow();
    stallCow.position.set(-2.6, 0.32, 0.2);
    shed.add(stallCow);
    const robot = group(box(1.0, 1.7, 1.1, M.white(), 0, 0, 0), box(1.02, 0.18, 1.12, M.green(), 0, 1.3, 0));
    robot.position.set(2.6, 0.32, -1.6);
    robotArm = box(0.18, 0.18, 1.3, M.darkSteel(), 0, 0, 0.6);
    const armPivot = group(robotArm);
    armPivot.position.set(2.6, 1.0, -1.0);
    shed.add(robot, armPivot);
    robotArm = armPivot;
    shed.position.set(sx, 0, sz);
    tag(shadow(shed), 'milking-station', pickables);
    const [vx, , vz] = SPOTS.vessel;
    const vessel = makeTank(0.7, 1.4, 0.35);
    vessel.add(box(0.36, 0.24, 0.06, M.red(), 0, 1.0, 0.72), box(0.2, 0.08, 0.02, M.blueGlow(), 0, 1.08, 0.76));
    vessel.position.set(vx, 0.12, vz);
    tag(vessel, 'milking-station', pickables);
    const collect = pipe(
      [
        [sx + 3.1, 1.1, sz - 1.0],
        [sx + 4.6, 1.5, sz - 0.6],
        [vx - 1.0, 1.5, vz - 0.3],
        [vx - 0.6, 1.4, vz],
      ],
      0.07,
      M.steel(),
    );
    scene.add(shed, vessel, collect.mesh);
    // Raw-milk chilling silo: cooling jacket, ladder, sensor, outlet valve and tanker hose.
    const [ox, , oz] = SPOTS.silo;
    const silo = makeTank(1.5, 6.2, 0.6);
    for (const y of [1.6, 2.8, 4.0, 5.2]) silo.add(cyl(1.56, 0.32, y === 5.2 ? M.roof() : mat('#AFC4D6', { metal: 0.6, rough: 0.35 }), 0, y, 0, 32));
    for (let y = 0.9; y < 6.6; y += 0.45) silo.add(box(0.05, 0.05, 0.5, M.darkSteel(), 1.62, y, 0));
    silo.add(box(0.05, 6.0, 0.05, M.darkSteel(), 1.62, 0.6, -0.25), box(0.05, 6.0, 0.05, M.darkSteel(), 1.62, 0.6, 0.25));
    silo.add(box(0.22, 0.3, 0.12, M.blue(), -0.6, 2.2, 1.5)); // sensor S-01
    valve = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 20), M.red());
    valve.position.set(0.5, 0.95, 1.85);
    silo.add(valve, cyl(0.07, 0.5, M.steel(), 0.5, 0.65, 1.62, 10));
    silo.position.set(ox, 0.12, oz);
    tag(silo, 'raw-milk-silo', pickables);
    const hose = pipe(
      [
        [ox + 0.5, 0.8, oz + 1.8],
        [ox + 0.4, 0.5, oz + 3.6],
        [ox - 0.2, 0.7, oz + 5.2],
      ],
      0.09,
      M.rubber(),
    );
    scene.add(silo, hose.mesh);
  }

  // ---------- 2 · Factory (cutaway) ----------
  const flows: Array<{ curve: THREE.Curve<THREE.Vector3>; mesh: THREE.InstancedMesh; n: number; speed: number }> = [];
  let agitator: THREE.Object3D, reel: THREE.Object3D, fillHead: THREE.Object3D, carriage: THREE.Object3D, gripper: THREE.Object3D;
  const pistons: THREE.Object3D[] = [];
  const belt = cartonInstances(12);
  const beltY = 1.12;
  const pitch = 0.46;
  const slotX0 = SPOTS.beltStart[0] + 0.45;
  const beltZ = SPOTS.beltStart[2];
  const nSlots = Math.floor((SPOTS.beltEnd[0] - slotX0) / pitch) + 1;
  const pickX = slotX0 + (nSlots - 1) * pitch;
  const dropZ = beltZ + 1.45;
  const armTopY = 3.0;
  const PAD = 1.06; // gripper pad sits this far below the gripper origin
  const gyPick = beltY + CARTON.h + PAD;
  const gyDrop = 0.5 + CARTON.h + PAD;
  {
    const [cx, , cz] = SITES.factory.center;
    scene.add(box(31, 0.25, 23, mat('#D9DCDF'), cx, 0, cz));
    scene.add(box(30, 0.02, 22, mat('#EEF0F2', { rough: 0.7 }), cx, 0.25, cz));
    scene.add(box(1.0, 0.02, 20, mat('#D3DAE2'), cx - 8.5, 0.27, cz)); // walkway
    // Back walls stay up; camera-facing walls are cut to knee height so the line is visible.
    const wall = mat('#F4F6F8', { rough: 0.9 });
    scene.add(box(14.4, 8, 0.4, wall, cx - 8, 0.25, cz - 11), box(16.4, 6, 0.4, wall, cx + 7, 0.25, cz - 11), box(0.4, 8, 22.4, wall, cx - 15, 0.25, cz));
    scene.add(box(14.4, 0.5, 0.44, M.roof(), cx - 8, 7.8, cz - 11), box(16, 0.5, 0.44, M.roof(), cx + 7.2, 5.8, cz - 11), box(0.44, 0.5, 22.4, M.roof(), cx - 15, 7.8, cz));
    const cut = mat('#475569');
    for (const [x0, x1] of [
      [-15, -14.6],
      [-8.6, 15],
    ]) {
      scene.add(box(x1 - x0, 1.0, 0.4, wall, cx + (x0 + x1) / 2, 0.25, cz + 11), box(x1 - x0, 0.06, 0.42, cut, cx + (x0 + x1) / 2, 1.25, cz + 11));
    }
    for (const [z0, z1] of [
      [-11, -9.2],
      [-4.4, 11],
    ]) {
      scene.add(box(0.4, 1.0, z1 - z0, wall, cx + 15, 0.25, cz + (z0 + z1) / 2), box(0.42, 0.06, z1 - z0, cut, cx + 15, 1.25, cz + (z0 + z1) / 2));
    }
    for (let x = -9; x <= 15; x += 6) scene.add(box(0.5, 3.0, 0.5, wall, cx + x, 0.25, cz + 11), box(0.52, 0.06, 0.52, cut, cx + x, 3.25, cz + 11));
    for (let z = -2; z <= 10; z += 6) scene.add(box(0.5, 3.0, 0.5, wall, cx + 15, 0.25, cz + z), box(0.52, 0.06, 0.52, cut, cx + 15, 3.25, cz + z));
    const stack = group(cyl(0.7, 14, wall, 0, 0, 0, 24), cyl(0.74, 1.2, M.roof(), 0, 11.6, 0, 24));
    stack.position.set(cx - 13.2, 0.25, cz - 9.4);
    scene.add(shadow(stack));
    const warehouse = new THREE.Group(); // ingredient lots: powder bags on pallets, quarantine, scale, sampling bench
    const mixing = new THREE.Group(); // bag tipping, treated water, stirred mixing tank
    const uht = new THREE.Group(); // homogenizer, heat exchanger, holding tube, buffer tank
    const fill = new THREE.Group(); // filler, straws, belt, casing arm, cases
    // Ingredient warehouse: 25 kg bags on pallets; the front row waits inside a yellow quarantine line.
    const [wx, , wz] = SPOTS.powderPallets;
    const bagM: THREE.Matrix4[] = [];
    const palM: THREE.Matrix4[] = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        if (i === 1 && j === 1) continue; // left empty: the forklift sets the unloaded pallet here
        const px = wx - 2.4 + i * 2.4;
        const pz = wz - 1.5 + j * 3.0;
        palM.push(new THREE.Matrix4().setPosition(px, 0.32, pz));
        for (let l = 0; l < 3; l++)
          for (let k = 0; k < 4; k++)
            bagM.push(new THREE.Matrix4().makeRotationY(l % 2 ? 0.08 : -0.06).setPosition(px + ((k % 2) - 0.5) * 0.62, 0.48 + l * 0.2, pz + (Math.floor(k / 2) - 0.5) * 0.45));
      }
    const bags = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.18, 0.42), mat('#EFE6D2'), bagM.length);
    bagM.forEach((m, i) => bags.setMatrixAt(i, m));
    const pallets = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.14, 1.1), M.wood(), palM.length);
    palM.forEach((m, i) => pallets.setMatrixAt(i, m));
    bags.castShadow = pallets.castShadow = true;
    warehouse.add(bags, pallets);
    for (const [dx, dz, w, d] of [[0, 0.75, 7.4, 0.1], [0, 2.25, 7.4, 0.1], [-3.7, 1.5, 0.1, 1.6], [3.7, 1.5, 0.1, 1.6]]) warehouse.add(box(w, 0.02, d, M.yellow(), wx + dx, 0.27, wz + dz));
    warehouse.add(box(0.34, 0.3, 0.03, M.red(), wx + 0.31, 0.72, wz + 1.74));
    const [scx, , scz] = SPOTS.scale;
    warehouse.add(box(1.4, 0.08, 1.4, M.darkSteel(), scx, 0.25, scz), box(0.1, 1.2, 0.1, M.ink(), scx + 0.8, 0.25, scz - 0.6), box(0.45, 0.32, 0.08, M.ink(), scx + 0.8, 1.45, scz - 0.6), box(0.32, 0.18, 0.02, M.blueGlow(), scx + 0.8, 1.52, scz - 0.55));
    // Sampling bench: the lab tests a sample from every lot before release.
    const [lx, , lz] = SPOTS.labBench;
    warehouse.add(box(3, 0.08, 1.1, M.white(), lx, 1.0, lz));
    for (const [dx, dz] of [[-1.4, -0.45], [1.4, -0.45], [-1.4, 0.45], [1.4, 0.45]]) warehouse.add(box(0.07, 0.75, 0.07, M.darkSteel(), lx + dx, 0.25, lz + dz));
    for (let i = 0; i < 4; i++) warehouse.add(cyl(0.07, 0.24, M.glass(), lx - 1.0 + i * 0.22, 1.08, lz + 0.2, 10));
    warehouse.add(box(0.5, 0.35, 0.4, M.slate(), lx + 0.6, 1.08, lz), box(0.6, 0.4, 0.05, M.ink(), lx + 0.6, 1.45, lz - 0.3));
    // Mixing station: treated-water tanks, a bag-tipping hopper on a platform, and the stirred mixing tank.
    const [tx, , tz] = SPOTS.waterTanks;
    for (const dz of [-1.4, 1.4]) mixing.add(cyl(1.0, 6.5, mat('#4F8FD6'), tx, 0.25, tz + dz, 24), cyl(1.03, 0.25, M.white(), tx, 6.6, tz + dz, 24));
    const [bx, , bz] = SPOTS.blendTank;
    const bt = makeTank(1.3, 2.8, 0.6);
    bt.position.set(bx, 0.25, bz);
    agitator = group(box(0.7, 0.18, 0.12, M.darkSteel(), 0, 0, 0), box(0.12, 0.18, 0.7, M.darkSteel(), 0, 0, 0));
    agitator.position.set(bx, 4.4, bz);
    mixing.add(bt, box(0.6, 0.5, 0.6, M.blue(), bx, 4.0, bz), agitator);
    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.16, 1.0, 20), M.steel());
    hopper.position.set(bx + 1.9, 2.6, bz + 0.9);
    mixing.add(hopper);
    for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) mixing.add(box(0.06, 2.1, 0.06, M.darkSteel(), bx + 1.9 + dx, 0.25, bz + 0.9 + dz));
    mixing.add(box(1.6, 0.12, 1.3, M.darkSteel(), bx + 3.2, 1.5, bz + 0.9));
    for (const [dx, dz] of [[-0.7, -0.55], [0.7, -0.55], [-0.7, 0.55], [0.7, 0.55]]) mixing.add(box(0.06, 1.3, 0.06, M.darkSteel(), bx + 3.2 + dx, 0.25, bz + 0.9 + dz));
    for (let k = 0; k < 4; k++) mixing.add(box(0.5, 0.06, 0.3, M.darkSteel(), bx + 4.3 + k * 0.28, 0.25 + k * 0.32, bz + 0.9));
    mixing.add(box(0.6, 0.18, 0.42, mat('#EFE6D2'), bx + 3.5, 1.62, bz + 1.2), box(0.6, 0.18, 0.42, mat('#EFE6D2'), bx + 3.5, 1.8, bz + 1.2));
    // Homogenizer: pistons distribute fat droplets.
    const [hx0, , hz0] = SPOTS.homogenizer;
    uht.add(box(1.8, 1.2, 1.2, mat('#B9C7D6', { metal: 0.3, rough: 0.5 }), hx0, 0.25, hz0));
    for (let i = 0; i < 3; i++) {
      const p = cyl(0.12, 0.5, M.steel(), hx0 - 0.5 + i * 0.5, 1.45, hz0 + 0.25, 12);
      pistons.push(p);
      uht.add(p);
    }
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 20), M.white());
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(hx0 + 0.5, 1.0, hz0 + 0.63);
    uht.add(gauge);
    // Plate heat exchanger: blue frame, plate pack, guide bars, ports, holding-tube coil, panel.
    const [ex, , ez] = SPOTS.heatExchanger;
    uht.add(box(3.1, 0.25, 1.3, M.darkSteel(), ex, 0.25, ez));
    uht.add(box(0.32, 2.2, 1.45, M.blue(), ex - 1.45, 0.25, ez), box(0.32, 2.2, 1.45, M.blue(), ex + 1.45, 0.25, ez));
    for (let i = 0; i < 18; i++) uht.add(box(0.07, 1.8, 1.2, M.steel(), ex - 1.15 + (i * 2.3) / 17, 0.45, ez));
    for (const y of [0.5, 2.35]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 10), M.darkSteel());
      bar.rotation.z = Math.PI / 2;
      bar.position.set(ex, y, ez);
      uht.add(bar);
    }
    for (const [py, pz] of [[0.9, -0.4], [0.9, 0.4], [1.9, -0.4], [1.9, 0.4]]) {
      const port = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.35, 12), M.steel());
      port.rotation.z = Math.PI / 2;
      port.position.set(ex + 1.75, py, ez + pz);
      uht.add(port);
    }
    const helix: Array<[number, number, number]> = [];
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2 * 5;
      helix.push([ex + Math.cos(a) * 0.45, 0.6 + (i / 80) * 1.6, ez + 1.7 + Math.sin(a) * 0.45]);
    }
    uht.add(pipe(helix, 0.06, M.steel()).mesh);
    uht.add(box(0.8, 1.6, 0.3, M.white(), ex + 2.5, 0.25, ez - 0.8), box(0.5, 0.35, 0.02, M.blueGlow(), ex + 2.5, 1.35, ez - 0.64));
    // Closed-line pipework with transparent windows that show the milk moving.
    const header = pipe(
      [
        [tx + 1.0, 5.0, tz + 1.4],
        [tx + 3.0, 5.2, tz + 1.0],
        [bx - 1.2, 5.0, bz + 0.6],
        [bx - 0.4, 4.2, bz + 0.3],
      ],
      0.1,
      M.steel(),
    );
    const g1 = pipe([[bx + 1.3, 0.9, bz + 0.2], [hx0 - 1.6, 0.9, hz0 + 0.3], [hx0 - 0.9, 0.9, hz0 + 0.3]], 0.12, M.glass());
    const g2 = pipe([[hx0 + 0.9, 0.9, hz0 + 0.3], [ex - 2.2, 0.9, ez + 0.75], [ex - 1.6, 0.9, ez + 0.75]], 0.12, M.glass());
    const g3 = pipe([[ex + 1.9, 1.9, ez + 0.4], [ex + 3.4, 1.9, ez + 1.0], [SPOTS.filler[0] - 1.1, 1.9, ez + 1.0]], 0.12, M.glass());
    uht.add(header.mesh, g1.mesh, g2.mesh, g3.mesh);
    const slugGeo = new THREE.SphereGeometry(0.075, 10, 8);
    for (const c of [header.curve, g1.curve, g2.curve, g3.curve]) {
      const n = Math.max(4, Math.round(c.getLength() / 0.35));
      const mesh = new THREE.InstancedMesh(slugGeo, M.milk(), n);
      flows.push({ curve: c, mesh, n, speed: 0.9 });
      uht.add(mesh);
    }
    const buffer = makeTank(0.9, 2.4, 0.5);
    buffer.position.set(SPOTS.bufferTank[0], 0.25, SPOTS.bufferTank[2]);
    uht.add(buffer);
    for (let k = 0; k < 3; k++) {
      const cip = makeTank(0.5, 1.6, 0.3);
      cip.position.set(cx + 8.5 + k * 1.3, 0.25, cz - 9.6);
      scene.add(cip);
    }
    tag(uht, 'uht-unit', pickables);
    tag(warehouse, 'ingredient-warehouse', pickables);
    tag(mixing, 'mixing-station', pickables);

    // Aseptic filler: cabinet, packaging reel, filling head, indexed belt, casing arm.
    const [fx, , fz] = SPOTS.filler;
    fill.add(box(2.0, 2.8, 2.2, M.white(), fx, 0.25, fz), box(2.02, 0.25, 2.22, M.green(), fx, 2.75, fz));
    fill.add(box(0.03, 1.1, 1.4, mat('#334155', { rough: 0.2, metal: 0.4 }), fx + 1.01, 1.0, fz));
    const reelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.6, 24), mat('#EDE6DA'));
    reelMesh.rotation.x = Math.PI / 2;
    reel = group(reelMesh);
    reel.position.set(fx - 0.2, 3.65, fz);
    fill.add(reel, box(0.12, 0.6, 0.12, M.darkSteel(), fx - 0.2, 3.0, fz - 0.4), box(0.12, 0.6, 0.12, M.darkSteel(), fx - 0.2, 3.0, fz + 0.4));
    // Belt.
    const beltLen = SPOTS.beltEnd[0] - SPOTS.beltStart[0] + 0.6;
    const bmx = (SPOTS.beltStart[0] + SPOTS.beltEnd[0]) / 2 + 0.1;
    fill.add(box(beltLen, 0.1, 0.5, M.rubber(), bmx, beltY - 0.1, beltZ));
    fill.add(box(beltLen, 0.12, 0.05, M.steel(), bmx, beltY - 0.06, beltZ - 0.29), box(beltLen, 0.12, 0.05, M.steel(), bmx, beltY - 0.06, beltZ + 0.29));
    for (let x = SPOTS.beltStart[0]; x <= SPOTS.beltEnd[0] + 0.3; x += 1.2) fill.add(box(0.08, beltY - 0.35, 0.5, M.darkSteel(), x, 0.25, beltZ));
    // Filling head above slot 1: descends while the belt pauses.
    const headX = slotX0 + pitch;
    fill.add(box(0.5, 0.12, 0.7, M.darkSteel(), headX, 2.35, beltZ), box(0.08, 1.3, 0.08, M.darkSteel(), headX, 1.05, beltZ - 0.36));
    fillHead = group(box(0.34, 0.34, 0.34, M.steel(), 0, 0, 0), cyl(0.04, 0.2, M.darkSteel(), 0, -0.2, 0, 8));
    fillHead.position.set(headX, 1.95, beltZ);
    fill.add(fillHead);
    // Casing arm gantry over the belt end and the open case.
    for (const z of [beltZ - 0.55, dropZ + 0.55]) fill.add(box(0.12, armTopY + 0.2 - 0.25, 0.12, M.darkSteel(), pickX + 0.55, 0.25, z));
    fill.add(box(0.12, 0.14, dropZ - beltZ + 1.1, M.darkSteel(), pickX + 0.55, armTopY + 0.2, (beltZ + dropZ) / 2));
    carriage = box(0.5, 0.2, 0.3, M.yellow(), 0, 0, 0);
    carriage.position.set(pickX + 0.25, armTopY + 0.2, beltZ);
    gripper = group(box(0.06, 2.0, 0.06, M.steel(), 0, -PAD, 0), box(0.32, 0.06, 0.24, M.darkSteel(), 0, -PAD, 0));
    gripper.position.set(pickX, armTopY, beltZ);
    fill.add(carriage, gripper);
    fill.add(box(0.75, 0.5, 0.6, M.cardboard(), pickX, 0.25, dropZ));
    // Full cases waiting on a pallet at the dispatch opening.
    const [px, , pz] = SPOTS.casePallet;
    fill.add(box(1.4, 0.15, 1.2, M.wood(), px, 0.25, pz));
    for (let i = 0; i < 6; i++) fill.add(box(0.62, 0.45, 0.55, M.cardboard(), px - 0.33 + (i % 2) * 0.66, 0.4 + Math.floor(i / 2) * 0.46, pz));
    fill.add(belt.bodies, belt.seams);
    // Straw applicator: glues a straw onto each sealed carton.
    const strawX = slotX0 + 2.6 * pitch;
    fill.add(box(0.42, 0.7, 0.32, M.white(), strawX, beltY, beltZ - 0.55), box(0.44, 0.08, 0.34, M.green(), strawX, beltY + 0.62, beltZ - 0.55));
    const strawReel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 16), mat('#F2F2F2'));
    strawReel.rotation.x = Math.PI / 2;
    strawReel.position.set(strawX, beltY + 0.95, beltZ - 0.55);
    fill.add(strawReel);
    tag(fill, 'aseptic-filler', pickables);
    scene.add(shadow(warehouse), shadow(mixing), shadow(uht), shadow(fill));
  }

  // ---------- Finished-goods warehouse beside the factory ----------
  {
    const [fx0, , fz0] = SPOTS.fgWarehouse;
    const fg = new THREE.Group();
    const wall = mat('#DDE6EE', { rough: 0.85 });
    const cut = mat('#475569');
    fg.add(box(9, 0.25, 10, mat('#D6D6D2'), fx0, 0, fz0), box(8.6, 0.02, 9.6, mat('#ECECE9'), fx0, 0.25, fz0));
    fg.add(box(9, 5.4, 0.35, wall, fx0, 0.25, fz0 - 5), box(0.35, 5.4, 10, wall, fx0 - 4.5, 0.25, fz0));
    fg.add(box(9, 1.0, 0.35, wall, fx0, 0.25, fz0 + 5), box(9.02, 0.06, 0.37, cut, fx0, 1.25, fz0 + 5));
    // East wall with a door: the forklift loads the linehaul truck that waits outside it.
    for (const [z0, z1] of [[-5, 2.4], [4.2, 5]]) fg.add(box(0.35, 1.0, z1 - z0, wall, fx0 + 4.5, 0.25, fz0 + (z0 + z1) / 2), box(0.37, 0.06, z1 - z0, cut, fx0 + 4.5, 1.25, fz0 + (z0 + z1) / 2));
    const caseM: THREE.Matrix4[] = [];
    for (const rz of [-3, 0.3]) {
      for (const dx of [-3.2, 0, 3.2]) fg.add(box(0.12, 4.4, 1.2, mat('#2F5F98'), fx0 + dx, 0.25, fz0 + rz));
      for (const y of [0.4, 1.8, 3.2]) {
        fg.add(box(6.6, 0.1, 1.2, mat('#E58E2E', { rough: 0.6 }), fx0, y, fz0 + rz));
        for (let k = 0; k < 8; k++) if ((k + y * 2 + rz) % 5 > 0.8 && !(rz > 0 && y === 1.8 && (k === 5 || k === 6))) caseM.push(new THREE.Matrix4().setPosition(fx0 - 2.8 + k * 0.8, y + 0.32, fz0 + rz));
      }
    }
    const fgCases = new THREE.InstancedMesh(new THREE.BoxGeometry(0.66, 0.44, 0.9), M.cardboard(), caseM.length);
    caseM.forEach((m, i) => fgCases.setMatrixAt(i, m));
    fgCases.castShadow = true;
    fg.add(fgCases);
    // The warehouse computer (WMS) desk; the batch's pallet and its forklift are in story.ts.
    fg.add(box(1.4, 0.9, 0.7, M.wood(), fx0 - 1.5, 0.25, fz0 + 4.2), box(0.6, 0.42, 0.05, M.ink(), fx0 - 1.5, 1.15, fz0 + 4.0), box(0.5, 0.3, 0.02, M.blueGlow(), fx0 - 1.5, 1.21, fz0 + 4.04));
    tag(shadow(fg), 'fg-warehouse', pickables);
    scene.add(fg);
  }

  // ---------- 3 · Depot (distribution centre) ----------
  const depotCases = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.42, 0.5), M.cardboard(), 9);
  depotCases.castShadow = true;
  const gateLed = new THREE.MeshStandardMaterial({ color: '#7FB5EA', emissive: '#005BAC', emissiveIntensity: 0.3 });
  const depotBeltY = 1.1;
  {
    const [cx, , cz] = SITES.depot.center;
    scene.add(box(30, 0.15, 8.5, mat(PAVEMENT), cx, 0, cz + 11.2));
    scene.add(box(28.4, 0.3, 14.4, mat('#D6D6D2'), cx, 0, cz), box(28, 0.02, 14, mat('#ECECE9', { rough: 0.7 }), cx, 0.3, cz));
    // Warehouse floor marking: a blue forklift lane with yellow-and-black hazard edges.
    {
      const laneZ = cz - 2.6;
      scene.add(box(27.6, 0.02, 2.6, mat('#5E9BC9', { rough: 0.8 }), cx, 0.32, laneZ));
      const stripe = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.02, 0.18), M.yellow(), 112);
      const dark = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.02, 0.18), mat('#1F2937'), 112);
      let n = 0;
      for (const ez of [laneZ - 1.39, laneZ + 1.39])
        for (let k = 0; k < 56; k++) {
          const x = cx - 13.75 + k * 0.5;
          (k % 2 ? dark : stripe).setMatrixAt(Math.floor(n / 2), new THREE.Matrix4().setPosition(x, 0.335, ez));
          n++;
        }
      stripe.count = dark.count = 56;
      scene.add(stripe, dark);
    }
    const wall = mat('#9FB7CF', { rough: 0.85 });
    // The walls and dock frames stay under the eaves of the hall that closes over them (exterior.ts).
    scene.add(box(28.4, 5.1, 0.4, wall, cx, 0.3, cz - 7), box(0.4, 5.1, 14.4, wall, cx - 14, 0.3, cz));
    const cut = mat('#475569');
    scene.add(box(0.4, 1.0, 14, wall, cx + 14, 0.3, cz), box(0.42, 0.06, 14, cut, cx + 14, 1.3, cz));
    // Loading docks on the front: frames, bumpers and a number plate.
    for (const dx of [-10, -3.5, 3, 9]) {
      scene.add(box(0.3, 4.2, 0.3, mat('#334155'), cx + dx - 1.5, 0.3, cz + 7), box(0.3, 4.2, 0.3, mat('#334155'), cx + dx + 1.5, 0.3, cz + 7));
      scene.add(box(3.3, 0.35, 0.35, M.yellow(), cx + dx, 4.5, cz + 7), box(2.7, 0.5, 0.05, mat('#94A3B8'), cx + dx, 3.95, cz + 7.05));
      scene.add(box(0.34, 0.4, 0.25, M.rubber(), cx + dx - 1.5, 0.7, cz + 7.12), box(0.34, 0.4, 0.25, M.rubber(), cx + dx + 1.5, 0.7, cz + 7.12)); // on the posts, a little wider so no faces share a plane
    }
    for (const [x0, x1] of [[-14, -11.6], [-8.4, -5], [-2, 1.5], [4.5, 7.6], [10.4, 14]]) scene.add(box(x1 - x0, 1.0, 0.4, wall, cx + (x0 + x1) / 2, 0.3, cz + 7), box(x1 - x0, 0.06, 0.42, cut, cx + (x0 + x1) / 2, 1.3, cz + 7));
    // Racks with cases along the back wall.
    const racks = new THREE.Group();
    const rackCases: THREE.Matrix4[] = [];
    for (const rx of [-9.5, 0, 9.5]) {
      for (const dx of [-3.6, 3.6]) racks.add(box(0.12, 4.6, 1.2, mat('#2F5F98'), cx + rx + dx, 0.3, cz - 5.6));
      for (const y of [0.6, 1.8, 3.0, 4.2]) {
        racks.add(box(7.3, 0.1, 1.2, mat('#E58E2E', { rough: 0.6 }), cx + rx, y, cz - 5.6));
        for (let k = 0; k < 9; k++) if ((k * 7 + y * 3 + rx) % 4 > 0.6 && !(rx < 0 && y === 1.8 && k >= 5 && k <= 7)) rackCases.push(new THREE.Matrix4().setPosition(cx + rx - 3.1 + k * 0.78, y + 0.31, cz - 5.6));
      }
    }
    const rc = new THREE.InstancedMesh(new THREE.BoxGeometry(0.66, 0.42, 0.9), M.cardboard(), rackCases.length);
    rackCases.forEach((m, i) => rc.setMatrixAt(i, m));
    rc.castShadow = true;
    scene.add(shadow(racks), rc);
    // Sorting belt and the RFID dock portal through which cases pass.
    const [dbx, , dbz] = SPOTS.depotBelt;
    const lane = new THREE.Group();
    lane.add(box(22.5, 0.1, 0.8, M.rubber(), dbx, depotBeltY - 0.1, dbz));
    lane.add(box(22.5, 0.12, 0.05, M.steel(), dbx, depotBeltY - 0.05, dbz - 0.42), box(22.5, 0.12, 0.05, M.steel(), dbx, depotBeltY - 0.05, dbz + 0.42));
    for (let x = -11; x <= 11; x += 2) lane.add(box(0.08, depotBeltY - 0.4, 0.7, M.darkSteel(), dbx + x, 0.3, dbz));
    lane.add(depotCases);
    scene.add(shadow(lane));
    // Powered incline conveyor from dock 1 up to the sorting belt: cases ride it out of the truck.
    {
      const z0 = cz + 7.05;
      const z1 = cz + 2.9;
      const y0 = 0.86;
      const len = Math.hypot(z0 - z1, depotBeltY - y0);
      const bed = group(box(0.75, 0.1, len, M.rubber(), 0, -0.1, 0), box(0.05, 0.16, len, M.steel(), -0.4, -0.1, 0), box(0.05, 0.16, len, M.steel(), 0.4, -0.1, 0));
      bed.position.set(cx - 10, (y0 + depotBeltY) / 2, (z0 + z1) / 2);
      bed.rotation.x = Math.atan2(depotBeltY - y0, z0 - z1);
      scene.add(shadow(bed));
      for (const f of [0.15, 0.5, 0.85]) scene.add(box(0.06, lerp(y0, depotBeltY, f) - 0.45, 0.6, M.darkSteel(), cx - 10, 0.32, lerp(z0, z1, f)));
    }
    const [gx, , gz] = SPOTS.dockGate;
    const gate = new THREE.Group();
    // A yellow RFID gantry, the shape readers know from logistics illustrations.
    const navy = mat('#F2C230', { rough: 0.55 });
    gate.add(box(0.34, 3.3, 0.34, navy, gx, 0.3, gz - 0.85), box(0.34, 3.3, 0.34, navy, gx, 0.3, gz + 0.85));
    gate.add(box(0.44, 0.4, 2.1, navy, gx, 3.4, gz));
    gate.add(box(0.1, 1.2, 0.5, M.white(), gx, 1.3, gz - 0.66), box(0.1, 1.2, 0.5, M.white(), gx, 1.3, gz + 0.66));
    gate.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 1.2), gateLed));
    gate.children[gate.children.length - 1].position.set(gx, 3.84, gz);
    tag(shadow(gate), 'rfid-dock-gate', pickables);
    scene.add(gate);
  }

  // ---------- Vehicles and the tracked batch ----------
  const tanker = makeVehicle('tanker');
  const powderTruck = makeVehicle('flatbed');
  scene.add(powderTruck);
  const livery = liveryTexture();
  textures.push(livery);
  const linehaul = makeVehicle('truck', { curtains: true, livery });
  const van = makeVehicle('van', { livery });
  scene.add(tanker, linehaul, van);
  const trackedCase = shadow(group(box(0.62, 0.45, 0.55, M.cardboard(), 0, 0, 0), box(0.2, 0.14, 0.02, M.red(), 0, 0.18, 0.28)));
  scene.add(trackedCase);

  // ---------- 4 · Store ----------
  const shelfStock = cartonInstances(36);
  let storeCase: THREE.Object3D, laser: THREE.MeshBasicMaterial;
  {
    const [cx, , cz] = SITES.store.center;
    scene.add(box(21, 0.12, 17, mat(PAVEMENT), cx + 0.5, 0, cz + 0.8));
    scene.add(box(16, 0.15, 12, mat('#F0C987', { rough: 0.8 }), cx, 0.12, cz));
    const warm = M.cream();
    const trim = mat('#B07A4A');
    // Low enough to sit under the roof that closes over the shop (exterior.ts).
    scene.add(box(16.4, 4.0, 0.35, warm, cx, 0.27, cz - 6), box(0.35, 4.0, 12.4, warm, cx - 8, 0.27, cz));
    // Trim and sign band run a little past the walls, so their end faces never share a plane (which flickers).
    scene.add(box(16.44, 0.35, 0.4, trim, cx, 4.1, cz - 6), box(0.4, 0.35, 12.44, trim, cx - 8, 4.1, cz));
    // Camera-facing fronts are cut to knee height, like the factory, so the shelves stay visible.
    const cutCap = mat('#475569');
    for (const [x0, x1] of [[-8, -7.2], [-5.6, 8]]) {
      scene.add(box(x1 - x0, 0.7, 0.3, warm, cx + (x0 + x1) / 2, 0.27, cz + 6), box(x1 - x0, 0.05, 0.32, cutCap, cx + (x0 + x1) / 2, 0.97, cz + 6));
    }
    for (const [z0, z1] of [[-6, 0.8], [2.4, 6]]) {
      scene.add(box(0.3, 0.7, z1 - z0, warm, cx + 8, 0.27, cz + (z0 + z1) / 2), box(0.32, 0.05, z1 - z0, cutCap, cx + 8, 0.97, cz + (z0 + z1) / 2));
    }
    for (const x of [-8, 0.6, 8]) scene.add(box(0.34, 2.2, 0.34, trim, cx + x, 0.27, cz + 6), box(0.36, 0.05, 0.36, cutCap, cx + x, 2.47, cz + 6));
    for (const z of [-6, -1, 4]) scene.add(box(0.34, 2.2, 0.34, trim, cx + 8, 0.27, cz + z), box(0.36, 0.05, 0.36, cutCap, cx + 8, 2.47, cz + z));
    // The same orange band as outside, on the back walls, so the open shop is still this shop.
    scene.add(box(16.44, 0.7, 0.42, mat('#F28C28'), cx, 3.2, cz - 6), box(0.42, 0.7, 12.44, mat('#F28C28'), cx - 8, 3.2, cz));
    // Shelving with generic goods.
    const goods: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
    const goodColors = ['#E9D8B4', '#B9C9D8', '#C9D6C1', '#E2B48E', '#D7C2D8'].map((c) => new THREE.Color(c));
    const shelf = (x: number, z: number, len: number, levels: number, stock: boolean) => {
      const g = new THREE.Group();
      g.add(box(0.08, levels * 0.55 + 0.1, 0.6, M.white(), x - len / 2, 0.27, z), box(0.08, levels * 0.55 + 0.1, 0.6, M.white(), x + len / 2, 0.27, z));
      g.add(box(len, levels * 0.55 + 0.1, 0.05, mat('#E8E2D8'), x, 0.27, z - 0.28));
      for (let l = 0; l < levels; l++) {
        const y = 0.35 + l * 0.55;
        g.add(box(len, 0.05, 0.6, M.wood(), x, y, z));
        if (stock) for (let k = 0; k < Math.floor(len / 0.32); k++) goods.push({ m: new THREE.Matrix4().setPosition(x - len / 2 + 0.2 + k * 0.32, y + 0.2, z), c: goodColors[(k + l * 2) % goodColors.length] });
      }
      return shadow(g);
    };
    scene.add(shelf(cx - 0.5, cz - 5.4, 13, 4, true), shelf(cx - 1, cz - 2.3, 9, 3, true), shelf(cx - 1, cz + 0.4, 9, 3, true));
    const gm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.34, 0.4), mat('#FFFFFF', { rough: 0.8 }), goods.length);
    goods.forEach((g, i) => {
      gm.setMatrixAt(i, g.m);
      gm.setColorAt(i, g.c);
    });
    scene.add(gm);
    // Smart shelf: the same cartons, a shelf-edge label and an inventory sensor bar.
    const [ssx, , ssz] = SPOTS.smartShelf;
    const smart = shelf(ssx, ssz, 4, 3, false);
    const lbl = shelfLabelTexture();
    textures.push(lbl);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.2), new THREE.MeshStandardMaterial({ map: lbl, roughness: 0.6 }));
    label.position.set(ssx - 0.4, 0.35 + 0.55 + 0.02, ssz + 0.31);
    smart.add(label);
    for (let l = 0; l < 3; l++) smart.add(box(3.8, 0.04, 0.04, M.blueGlow(), ssx, 0.31 + l * 0.55, ssz + 0.3));
    smart.add(shelfStock.bodies, shelfStock.seams);
    tag(smart, 'smart-shelf', pickables);
    scene.add(smart);
    // Receiving counter by the delivery door: crates and a handheld scanner.
    const [kx, , kz] = SPOTS.receivingCounter;
    const recv = new THREE.Group();
    recv.add(box(2.2, 1.0, 0.8, M.wood(), kx, 0.27, kz), box(2.3, 0.06, 0.9, M.white(), kx, 1.27, kz));
    for (let i = 0; i < 3; i++) recv.add(box(0.7, 0.34, 0.5, mat('#5E8C6A'), kx - 1.6, 0.27 + i * 0.35, kz + 0.9));
    recv.add(box(0.7, 0.34, 0.5, mat('#5E8C6A'), kx - 0.8, 0.27, kz + 1.0));
    recv.add(box(0.12, 0.07, 0.28, M.ink(), kx + 0.6, 1.33, kz + 0.1), box(0.08, 0.16, 0.06, M.ink(), kx + 0.6, 1.27, kz + 0.2));
    laser = new THREE.MeshBasicMaterial({ color: PALETTE.red, transparent: true, opacity: 0.0 });
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.5), laser);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(kx + 0.6, 1.34, kz - 0.25);
    recv.add(beam);
    storeCase = group(box(0.62, 0.45, 0.55, M.cardboard(), 0, 0, 0), box(0.2, 0.14, 0.02, M.red(), 0, 0.18, 0.28));
    storeCase.position.set(kx - 0.3, 1.3, kz);
    recv.add(storeCase);
    tag(shadow(recv), 'receiving-scanner', pickables);
    scene.add(recv, box(1.6, 1.0, 0.7, mat('#EDE5D8'), cx + 6, 0.27, cz + 3.6));
  }

  // ---------- 5 · Shopper ----------
  const heroCarton = makeCarton();
  const phone = makePhone();
  {
    const [cx, , cz] = SITES.consumer.center;
    scene.add(box(11, 0.12, 11, mat(PAVEMENT), cx, 0, cz));
    // The shopper who picks up the carton and scans it is acted out in story.ts.
    scene.add(heroCarton);
    tag(heroCarton, 'carton-qr', pickables);
    tag(phone.group, 'shopper-phone', pickables);
    const bench = group(box(1.8, 0.1, 0.55, M.wood(), 0, 0.42, 0), box(0.1, 0.42, 0.5, M.darkSteel(), -0.75, 0, 0), box(0.1, 0.42, 0.5, M.darkSteel(), 0.75, 0, 0));
    bench.position.set(cx + 2.4, 0.12, cz - 2.8);
    bench.rotation.y = Math.PI / 4;
    const lamp = group(cyl(0.07, 3.2, M.ink(), 0, 0, 0, 10), box(0.5, 0.14, 0.3, M.ink(), 0.2, 3.2, 0), box(0.4, 0.04, 0.22, mat('#FFF6D8', { emissive: '#6B5A20' }), 0.2, 3.17, 0));
    lamp.position.set(cx + 2.6, 0.12, cz - 1.6);
    scene.add(shadow(bench), shadow(lamp), box(1.2, 0.5, 1.2, mat('#B4BECC'), cx - 3, 0.12, cz - 3), box(1.0, 0.5, 1.0, mat('#7FA06F'), cx - 3, 0.62, cz - 3));
  }

  // ---------- Life: crop fields, people, animals (Avery Dennison-style detail) ----------
  const workers: Array<{ g: THREE.Object3D; r: number }> = [];
  const riders: Array<{ g: THREE.Object3D; curve: THREE.CatmullRomCurve3; phase: number; speed: number }> = [];
  {
    const plants: THREE.Matrix4[] = [];
    for (const [fx, fz, sx, sz] of FIELDS) {
      scene.add(box(sx, 0.08, sz, mat('#9C6B3E', { rough: 1 }), fx, 0, fz));
      for (let z = -sz / 2 + 0.8; z <= sz / 2 - 0.6; z += 1.3)
        for (let x = -sx / 2 + 0.6; x <= sx / 2 - 0.5; x += 0.9) {
          const j = Math.sin(x * 12.9898 + z * 78.233) * 0.5 + 0.5;
          plants.push(new THREE.Matrix4().makeScale(0.8 + j * 0.4, 0.9 + j * 0.5, 0.8 + j * 0.4).setPosition(fx + x, 0.38, fz + z));
        }
    }
    const crop = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 0), mat('#6DB33F'), plants.length);
    plants.forEach((m, i) => crop.setMatrixAt(i, m));
    crop.castShadow = true;
    scene.add(crop);
    const place = (o: THREE.Object3D, x: number, y: number, z: number, ry: number) => {
      o.position.set(x, y, z);
      o.rotation.y = ry;
      scene.add(o);
      return o;
    };
    const farmer = (pose: Pose = 'stand', skin = '#C98E62') => makePerson('#2E8B57', '#2E6B47', { cap: '#F2F2F2', pose, skin });
    const operator = (pose: Pose = 'stand', skin = '#E0B48A') => makePerson('#F8FAFC', '#5B8DEF', { hat: 'hairnet', pose, skin });
    const hiVis = (pose: Pose = 'stand') => makePerson('#F28C28', '#334155', { cap: '#FFCE02', hat: 'helmet', pose });
    const add = (o: THREE.Object3D, x: number, y: number, z: number, r: number) => workers.push({ g: place(o, x, y, z, r), r });
    const F = SITES.farm.center;
    const [sx, , sz] = SPOTS.milkingShed;
    // Farm: field hands, a crate carrier, the robot attendant, a silo checker and a visitor.
    add(farmer(), -72, 0.08, -4, 0.6);
    add(farmer('crate'), F[0] - 7.5, 0.12, F[2] - 4.5, 2.4);
    add(farmer('clipboard', '#E0B48A'), sx + 1.2, 0.32, sz + 1.6, Math.PI * 0.8);
    add(makePerson('#3FA58A', '#3B5B85', { pose: 'stand', skin: '#D9A47E' }), F[0] - 2, 0.12, F[2] + 6, -0.6);
    place(makeDog(), SPOTS.silo[0] - 3, 0.12, SPOTS.silo[2] + 6.5, 2.2);
    for (const [dx, dz, r] of [[-14, 4, 0.3], [-13.2, 5, 2], [-14.6, 5.6, 4], [-12.6, 4.2, 5]] as const) place(makeChicken(), F[0] + dx, 0.12, F[2] + dz, r);
    // Farm detail: a free-stall cow barn with feed alley, more cows, water troughs, calf hutches and a feed wagon.
    const shed = new THREE.Group();
    shed.add(box(13, 0.15, 5, mat('#D8D5CE'), 0, 0.12, 0), box(13, 0.15, 1.2, mat('#B9A37C'), 0, 0.27, 2.0));
    for (let x = -6; x <= 6; x += 3) shed.add(box(0.2, 3.4, 0.2, M.white(), x, 0.27, -2.3), box(0.2, 3.4, 0.2, M.white(), x, 0.27, 2.3));
    shed.add(gableRoof(rib, 13.6, 4.8, 3.5, 0.7, 0.45));
    shed.position.set(F[0] - 2, 0, F[2] + 9.5);
    scene.add(shadow(shed));
    for (let k = 0; k < 6; k++) {
      const cow = makeCow();
      cow.position.set(F[0] - 7 + k * 2.1, 0.27, F[2] + 9.2);
      cow.rotation.y = 0;
      scene.add(cow);
    }
    for (const [x, z, r] of [[-15, -5.6, 1.1], [-2.2, -6.5, -0.4], [-13.5, 6.5, 2.2], [2, 3, 0.2], [-6.5, 7, 3.0], [-14, 1, 1.8]] as const) {
      const cow = makeCow();
      cow.position.set(F[0] + x, 0.12, F[2] + z);
      cow.rotation.y = r;
      scene.add(cow);
      cows.push({ g: cow, head: cow.getObjectByName('head')!, x: F[0] + x });
    }
    for (const [x, z] of [[-10, 2], [-3, -8]] as const) scene.add(box(2.2, 0.5, 0.6, mat('#5E87A8'), F[0] + x, 0.12, F[2] + z), box(2.0, 0.04, 0.45, mat('#8EC5F0'), F[0] + x, 0.6, F[2] + z));
    for (let k = 0; k < 5; k++) scene.add(box(1.0, 0.9, 1.3, M.white(), F[0] - 16.3, 0.12, F[2] - 4 + k * 1.6), box(0.5, 0.5, 0.02, M.ink(), F[0] - 15.79, 0.2, F[2] - 4 + k * 1.6));
    // Tractor and feed trailer, rounded like the trucks: red trailer, green hood, glass cab under a green roof.
    const wagon = group(
      rbox(1.6, 1.1, 2.6, 0.25, mat('#C0392B'), 0, 0.5, -1.6),
      rbox(1.4, 0.95, 1.7, 0.3, M.green(), 0, 0.55, 1.0),
      rbox(1.15, 0.85, 0.95, 0.2, mat('#1E293B', { rough: 0.3 }), 0, 1.4, 0.65),
      rbox(1.35, 0.18, 1.15, 0.08, M.roof(), 0, 2.2, 0.65),
    );
    for (const [x, z, r] of [[-0.85, -1.6, 0.45], [0.85, -1.6, 0.45], [-0.8, 1.3, 0.55], [0.8, 1.3, 0.55]] as const) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 14), M.rubber());
      w.rotation.z = Math.PI / 2;
      w.position.set(x, r, z);
      wagon.add(w);
    }
    wagon.position.set(F[0] + 4, 0.12, F[2] + 13);
    wagon.rotation.y = Math.PI / 2;
    scene.add(shadow(wagon));
    // Signs that tell the story where it happens.
    place(keepSign(makeSign(msg('NutiMilk 6S farm'))), F[0] + 21, 0, F[2] + 12, 0);
    place(keepSign(makeSign(msg('To a fresh-milk factory'), '#475569')), -43, 0, 47, 0);
    place(keepSign(makeSign(msg('From ingredient suppliers'), '#475569')), -9.5, 0, 45, 0);
    place(keepSign(makeSign(msg('Factory (illustrative)'))), -8, 0, 31, 0);
    place(keepSign(makeSign(msg('Distribution centre'))), SITES.depot.center[0] + 15.5, 0, SITES.depot.center[2] + 13.5, 0);
    // Two trucks wait at the depot docks; motorbikes park outside the factory and the store.
    for (const [x, , z] of PARKED_TRUCKS) place(makeVehicle('truck', { livery }), x, 0.15, z, 0);
    const bikeColours = ['#C0392B', '#2563EB', '#F5B700', '#334155', '#16A34A', '#E2E8F0'];
    for (let k = 0; k < 4; k++) place(makeMotorbike(bikeColours[k]), SITES.factory.center[0] - 2.4 + k * 1.1, 0.25, SITES.factory.center[2] + 12.6, 0);
    SHOP_BIKES.forEach(([x, y, z], k) => place(makeMotorbike(bikeColours[(k + 2) % bikeColours.length]), x, y, z, 0));
    scene.add(box(1.6, 2.0, 0.7, mat('#E2E8F0'), SITES.store.center[0] - 7, 0.27, SITES.store.center[2] - 4.6), box(1.4, 1.6, 0.04, mat('#8EC5F0', { emissive: '#1D4E7A' }), SITES.store.center[0] - 7, 0.47, SITES.store.center[2] - 4.24));
    // Riders on the roads: everyday traffic that loops; it never creates records.
    for (const [k, { path, speed, phase }] of RIDERS.entries()) {
      const b = makeMotorbike(bikeColours[k], ['#2F8FBF', '#E9C46A', '#7C5CBF', '#3FA58A', '#C0392B'][k]);
      scene.add(b);
      riders.push({ g: b, curve: curveOf(path), phase, speed });
    }
    // Factory: the filler's operator. The people who handle the batch act out the story in story.ts.
    add(operator('clipboard'), SPOTS.filler[0] + 1.6, 0.25, SPOTS.filler[2] + 2.6, Math.PI * 1.2);
    // Warehouse and depot: a WMS clerk, a dock hand and a van driver (the loader and forklifts are in story.ts).
    add(hiVis('scanner'), SPOTS.fgWarehouse[0] - 0.1, 0.25, SPOTS.fgWarehouse[2] + 3.2, Math.PI * 1.1);
    add(hiVis('stand'), SITES.depot.center[0] - 5.2, 0.3, SITES.depot.center[2] - 4.4, 0.3); // clear of the forklift's lane
    add(makePerson('#1F4E79', '#334155', { cap: '#086D46', pose: 'clipboard' }), SITES.depot.center[0] + 12.2, 0.15, SITES.depot.center[2] + 9.6, -1.2);
    // Store: cashier and shoppers (the receiving clerk and the carton's shopper are in story.ts).
    add(makePerson('#F28C28', '#334155', { pose: 'stand', skin: '#C98E62' }), SITES.store.center[0] + 6, 0.27, SITES.store.center[2] + 2.7, Math.PI);
    add(makePerson('#7C5CBF', '#3B3F46', { pose: 'hold' }), SITES.store.center[0] + 3, 0.27, SITES.store.center[2] - 0.9, -1.2);
    // Outside: people on the pavement near the shopper.
    add(makePerson('#3FA58A', '#3B3F46', { pose: 'stand', skin: '#E0B48A' }), SITES.consumer.center[0] + 2.4, 0.12, SITES.consumer.center[2] - 1.6, -2.4);
    add(makePerson('#C0392B', '#3B5B85', { pose: 'hold', skin: '#C98E62' }), SITES.consumer.center[0] + 1.2, 0.12, SITES.consumer.center[2] + 3.2, 2.6);
  }

  // ---------- Cloud indicator, data packets and the selection ring ----------
  const cloud = new THREE.Group();
  {
    const cm = mat('#D3E5F8', { emissive: '#0B3D73', rough: 0.6 });
    for (const [x, y, z, r] of [[0, 0, 0, 2.1], [2.1, -0.4, 0.2, 1.6], [-2.1, -0.4, -0.2, 1.6], [0.8, 0.9, -0.5, 1.4], [-0.8, -0.6, 1.1, 1.3]])
    {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), cm);
      puff.position.set(x, y, z);
      cloud.add(puff);
    }
    cloud.position.copy(V(CLOUD));
    scene.add(cloud);
  }
  const packets = Array.from({ length: 10 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), M.blueGlow());
    m.visible = false;
    scene.add(m);
    return { m, t: 0, curve: null as THREE.QuadraticBezierCurve3 | null };
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: '#FFCE02', transparent: true, opacity: 0.9, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);
  let selected: HotspotId | null = null;
  const story = buildStory({ scene, curves, tanker, powderTruck, linehaul, van, trackedCase, storeCase, heroCarton, phone: phone.group, valve, depotBeltY });
  const vehicles: Record<VehicleId, THREE.Object3D> = { 'farm-tanker': tanker, 'powder-truck': powderTruck, 'depot-truck': linehaul, 'delivery-van': van, ...story.lifts };
  for (const [id, v] of Object.entries(vehicles)) {
    v.userData.vehicleId = id;
    pickables.push(v);
  }

  const exteriors = buildExteriors(scene);
  textures.push(...exteriors.textures);
  let opened: Record<Building, boolean> = { factory: false, goods: false, depot: false, store: false };

  const tmp = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const mtx = new THREE.Matrix4();

  function place(obj: THREE.Object3D, curve: THREE.Curve<THREE.Vector3>, u: number) {
    curve.getPointAt(u, tmp);
    curve.getTangentAt(u, tan);
    obj.position.set(tmp.x, 0, tmp.z);
    obj.rotation.y = Math.atan2(tan.x, tan.z);
  }

  const PART_AT: Record<HotspotId, Array<(out: THREE.Vector3) => THREE.Vector3>> = (() => {
    const P = (x: number, y: number, z: number) => (out: THREE.Vector3) => out.set(x, y, z);
    const L = (o: THREE.Object3D, x: number, y: number, z: number) => (out: THREE.Vector3) => o.localToWorld(out.set(x, y, z));
    const [sx, , sz] = SPOTS.milkingShed;
    const [vx, , vz] = SPOTS.vessel;
    const [ox, , oz] = SPOTS.silo;
    const [ex, , ez] = SPOTS.heatExchanger;
    const [gx, , gz] = SPOTS.dockGate;
    const [kx, , kz] = SPOTS.receivingCounter;
    const [qx, , qz] = SPOTS.smartShelf;
    const [wx0, , wz0] = SPOTS.powderPallets;
    const [lx0, , lz0] = SPOTS.labBench;
    const [scx0, , scz0] = SPOTS.scale;
    const [bx0, , bz0] = SPOTS.blendTank;
    const [tx0, , tz0] = SPOTS.waterTanks;
    const [hx1, , hz1] = SPOTS.homogenizer;
    return {
      'milking-station': [P(sx + 2.6, 1.1, sz - 0.3), // the robot's arm, in view below the roof edge
        P(sx + 4.6, 1.75, sz - 0.6), P(vx, 1.3, vz + 0.76)],
      'raw-milk-silo': [P(ox + 1.1, 4.3, oz + 1.1), P(ox - 0.6, 2.5, oz + 1.56), P(ox + 0.5, 1.1, oz + 1.85), P(ox + 0.4, 0.55, oz + 3.6)],
      'ingredient-warehouse': [P(wx0 - 2.4, 1.1, wz0 - 1.5), P(wx0 + 2.6, 0.9, wz0 + 1.6), P(lx0 + 0.6, 1.5, lz0), P(scx0, 0.6, scz0)],
      'mixing-station': [P(bx0 + 1.9, 3.2, bz0 + 0.9), P(tx0 + 0.9, 4.5, tz0 + 1.6), P(bx0 + 1.1, 2.6, bz0 + 0.9)],
      'uht-unit': [P(hx1, 1.6, hz1 + 0.5), P(ex, 2.5, ez + 0.6), P(ex, 2.45, ez + 1.7), P(SPOTS.bufferTank[0] + 0.7, 2.4, SPOTS.bufferTank[2] + 0.7)],
      'fg-warehouse': [P(SPOTS.fgWarehouse[0] + 3.0, 3.8, SPOTS.fgWarehouse[2] + 0.3), P(SPOTS.fgWarehouse[0] + 1.6, 1.5, SPOTS.fgWarehouse[2] + 2.4), P(SPOTS.fgWarehouse[0] - 1.5, 1.6, SPOTS.fgWarehouse[2] + 4.0)],
      'aseptic-filler': [P(slotX0 + pitch, 2.35, beltZ), P(slotX0 + 2.6 * pitch, beltY + 0.9, beltZ - 0.55), P(slotX0 + 4 * pitch, beltY + 0.45, beltZ), P(pickX + 0.55, armTopY + 0.27, (beltZ + dropZ) / 2)],
      'rfid-dock-gate': [P(gx, 2.0, gz + 0.7), P(gx, 4.0, gz), P(gx - 3, 1.25, gz)],
      'delivery-van': [L(van, 0, 3.1, 0.1), L(van, 0, 2.2, -1.2), L(van, 0, 2.2, 1.5)],
      'receiving-scanner': [P(kx + 0.6, 1.45, kz + 0.1), P(kx - 0.3, 1.85, kz), P(kx - 1.6, 1.3, kz + 0.9)],
      'smart-shelf': [P(qx - 0.4, 0.98, qz + 0.32), P(qx + 1.2, 0.36, qz + 0.32), P(qx + 0.6, 1.62, qz + 0.1)],
      'carton-qr': [L(heroCarton, 0.045, 0.15, 0.08), L(heroCarton, 0, CARTON.h + 0.04, 0), L(heroCarton, 0, 0.055, 0.08)],
      // The screen's edge, so a caption line meets the phone without crossing what the screen says.
      // Index 2 is not a named part: the phone's top centre, where its record's upload line starts.
      'shopper-phone': [L(phone.group, -0.13, 0.05, 0.02), L(heroCarton, 0, 0.25, 0), L(phone.group, 0, 0.26, 0)],
    };
  })();

  const off = new THREE.Vector3();
  function anchor(id: HotspotId, out: THREE.Vector3): THREE.Vector3 {
    if (id === 'delivery-van') return out.copy(van.position).setY(3.4);
    if (id === 'carton-qr') return heroCarton.getWorldPosition(out).add(off.set(0.2, CARTON.h + 0.2, -0.2));
    if (id === 'shopper-phone') return phone.group.getWorldPosition(out).add(off.set(-0.2, 0.3, 0.2));
    return out.copy(V(ANCHORS[id]));
  }

  return {
    scene,
    pickables,
    vehicle: (id) => vehicles[id],
    anchor,
    part(id, i, out) {
      const f = PART_AT[id][i];
      return f ? f(out) : null;
    },
    batchMarker: (sim, out) => story.batchAt(sim, out),
    openUp: (open) => (opened = open),
    haze(distance, low) {
      fog.near = distance + lerp(2000, 40, low);
      fog.far = fog.near + 130;
    },
    update(ambient, sim, released, dt) {
      exteriors.update(opened, dt);
      for (const [i, c] of cows.entries()) {
        c.head.rotation.x = Math.sin(ambient * 0.9 + i * 1.7) * 0.2;
        c.g.position.x = c.x + Math.sin(ambient * 0.12 + i) * 0.35;
      }
      robotArm.rotation.y = Math.sin(ambient * 1.3) * 0.7;
      for (const [i, w] of workers.entries()) w.g.rotation.y = w.r + Math.sin(ambient * 0.6 + i * 1.3) * 0.35;
      for (const r of riders) place(r.g, r.curve, (((ambient * r.speed + r.phase) % 1) + 1) % 1);
      // Milk moving through the closed line.
      for (const f of flows) {
        const len = f.curve.getLength();
        for (let i = 0; i < f.n; i++) {
          const u = (((ambient * f.speed) / len + i / f.n) % 1 + 1) % 1;
          f.curve.getPointAt(u, tmp);
          f.mesh.setMatrixAt(i, mtx.makeTranslation(tmp.x, tmp.y, tmp.z));
        }
        f.mesh.instanceMatrix.needsUpdate = true;
      }
      agitator.rotation.y = ambient * 3;
      reel.rotation.z = -ambient * 0.6;
      pistons.forEach((p, i) => (p.position.y = 1.7 + Math.max(0, Math.sin(ambient * 7 + i * 2.1)) * 0.14));
      // Indexed belt: cartons stop under the head, get filled and sealed, then the arm picks the last one.
      const T = 2.4;
      const ph = ambient / T;
      const phi = ph - Math.floor(ph);
      const move = smooth(0.35, 0.85, phi);
      let k = 0;
      for (let j = -1; j <= nSlots - 2; j++) {
        const x = slotX0 + (j + move) * pitch;
        belt.set(k++, x, beltY, beltZ, 0, x > SPOTS.beltStart[0] + 0.1, j + move > 1.4 || (j === 1 && phi > 0.3));
      }
      const headDown = phi < 0.3 ? Math.sin((phi / 0.3) * Math.PI) : 0;
      fillHead.position.y = 1.95 - headDown * 0.32;
      let gz = beltZ;
      let gy = armTopY;
      if (phi < 0.1) gy = lerp(armTopY, gyPick, phi / 0.1);
      else if (phi < 0.3) gy = lerp(gyPick, armTopY, (phi - 0.1) / 0.2);
      else if (phi < 0.55) gz = lerp(beltZ, dropZ, smooth(0.3, 0.55, phi));
      else if (phi < 0.72) {
        gz = dropZ;
        gy = lerp(armTopY, gyDrop, (phi - 0.55) / 0.17);
      } else {
        gz = lerp(dropZ, beltZ, smooth(0.75, 1, phi));
        gy = lerp(gyDrop, armTopY, smooth(0.72, 0.85, phi));
      }
      gripper.position.set(pickX, gy, gz);
      carriage.position.z = gz;
      if (phi < 0.1) belt.set(k++, pickX, beltY, beltZ);
      else if (phi < 0.72) belt.set(k++, pickX, gy - PAD - CARTON.h, gz);
      else belt.set(k++, 0, 0, 0, 0, false);
      while (k < 12) belt.set(k++, 0, 0, 0, 0, false);
      belt.commit();
      // Depot belt: decorative cases loop past the portal; they never create records.
      const [dcx, , dcz] = SITES.depot.center;
      let near = false;
      for (let i = 0; i < 9; i++) {
        const x = dcx - 11 + ((ambient * 1.1 + i * 2.5) % 22.5);
        depotCases.setMatrixAt(i, mtx.makeTranslation(x, depotBeltY + 0.21, dcz + 2.5));
        if (Math.abs(x - SPOTS.dockGate[0]) < 0.5) near = true;
      }
      depotCases.instanceMatrix.needsUpdate = true;
      // Tracked batch: vehicles, forklifts and the people who handle it follow batch time (story.ts),
      // so 2× and seeking move them and the events together.
      story.update(sim, ambient);
      const reading = (trackedCase.visible && Math.abs(trackedCase.position.x - SPOTS.dockGate[0]) < 0.6) || near;
      gateLed.emissiveIntensity = reading ? 2.2 : 0.3;
      laser.opacity = sim >= 55.45 && sim < 56.4 ? 0.9 : 0;
      const shelved = released.has('evt-store-shelf-01');
      const stock = shelved ? 22 : 10;
      const [ssx, , ssz] = SPOTS.smartShelf;
      for (let i = 0; i < 36; i++) {
        const level = Math.floor(i / 12);
        const col = i % 12;
        shelfStock.set(i, ssx - 1.75 + col * 0.31, 0.4 + level * 0.55, ssz + 0.05, 0, i < stock);
      }
      shelfStock.commit();
      phone.setScanned(released.has('evt-consumer-scan-01'));
      cloud.position.y = CLOUD[1] + Math.sin(ambient * 0.8) * 0.35;
      for (const p of packets) {
        if (!p.curve) continue;
        p.t += dt / 1.6;
        if (p.t >= 1) {
          p.curve = null;
          p.m.visible = false;
          continue;
        }
        p.curve.getPoint(p.t, p.m.position);
      }
      if (selected) {
        if (selected === 'carton-qr' || selected === 'shopper-phone') tmp.copy(story.shopper.position);
        else anchor(selected, tmp);
        ring.position.set(tmp.x, 0.3, tmp.z);
        const r = Math.max(0.32, MEDIUM_SPAN[selected] * 0.1);
        ring.scale.setScalar(r * (1 + Math.sin(ambient * 4) * 0.04));
      }
    },
    pulse(id) {
      const p = packets.find((q) => !q.curve);
      if (!p) return;
      const from = anchor(id, new THREE.Vector3());
      const to = cloud.position.clone();
      const mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 8, 0));
      p.curve = new THREE.QuadraticBezierCurve3(from, mid, to);
      p.t = 0;
      p.m.visible = true;
      p.m.position.copy(from);
    },
    select(id, vehicle) {
      selected = id;
      ring.visible = !!id;
      for (const [v, o] of Object.entries(vehicles)) seeThrough(o, v === vehicle);
    },
    relabel() {
      signs.forEach((s) => (s.userData.relabel as () => void)());
      phone.relabel();
    },
    setTrace(legs, overlay = true) {
      for (const m of traceGroup.children as THREE.Mesh[]) m.geometry.dispose();
      traceGroup.clear();
      for (const leg of legs ?? []) {
        const curve = new THREE.CatmullRomCurve3(leg.map(([x, z]) => new THREE.Vector3(x, 0.4, z)), false, 'centripetal');
        // Overlay (recall trace): thick and drawn over everything. Otherwise (walkthrough road): thin, behind vehicles.
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, Math.ceil(curve.getLength() * 2)), overlay ? 0.42 : 0.22, 6), overlay ? traceMat : routeMat);
        tube.renderOrder = 10;
        traceGroup.add(tube);
      }
    },
    dispose() {
      traceMat.dispose();
      routeMat.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
        for (const x of Array.isArray(m) ? m : m ? [m] : []) {
          (x as THREE.MeshStandardMaterial).map?.dispose();
          x.dispose();
        }
      });
      textures.forEach((t) => t.dispose());
      env.dispose();
      pmrem.dispose();
    },
  };
}

