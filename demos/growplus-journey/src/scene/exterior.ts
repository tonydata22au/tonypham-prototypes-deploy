// The outsides of the factory, its goods warehouse, the depot and the store: ribbed walls and roofs with doors. They
// hide what is inside, so each one opens (its front and roof fade away) while something happens in it or the viewer
// looks in. The farm's barn and sheds use the same walls and roofing.
import * as THREE from 'three';
import { SITES, SPOTS } from './layout';
import { M, PALETTE, box, cyl, drop, group, mat, paint, shadow } from './models';

export type Building = 'factory' | 'goods' | 'depot' | 'store';

/** When the batch is inside. The factory opens a little early, for the forklift that comes out to the truck. */
const BUSY: Record<Building, [from: number, until: number]> = { factory: [9.4, 33.5], goods: [33, 37.4], depot: [40.5, 46.2], store: [52.4, 62.6] };
const HOLDS: Record<Building, string[]> = {
  factory: ['ingredient-warehouse', 'mixing-station', 'uht-unit', 'aseptic-filler', 'intake-forklift'],
  goods: ['fg-warehouse', 'goods-forklift'],
  depot: ['rfid-dock-gate', 'depot-forklift'],
  store: ['receiving-scanner', 'smart-shelf'],
};
/** The shopper's carton and phone are in the store until the shopper walks out with them. */
const CARRIED_OUT = ['carton-qr', 'shopper-phone'];

/** Which buildings stand open at batch time `simSec`, given the checkpoints and vehicles the viewer is looking at. */
export function openBuildings(simSec: number, looking: readonly string[]): Record<Building, boolean> {
  const seen = (ids: string[]) => ids.some((id) => looking.includes(id));
  const open = (b: Building) => (simSec >= BUSY[b][0] && simSec < BUSY[b][1]) || seen(HOLDS[b]);
  return { factory: open('factory'), goods: open('goods'), depot: open('depot'), store: open('store') || (simSec < BUSY.store[1] && seen(CARRIED_OUT)) };
}

const RIB = 0.62; // metres from one rib to the next
const ROOF = '#0B7A50';
const WALL = '#F1F4F8';

/** Sheet metal: thin vertical ribs, painted light on one side and dark on the other. The colour comes from the material. */
export function ribs() {
  const t = paint(64, 4, (g) => {
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, 64, 4);
    const edge = g.createLinearGradient(0, 0, 16, 0);
    edge.addColorStop(0, '#B4BAC4');
    edge.addColorStop(1, '#FFFFFF');
    g.fillStyle = edge;
    g.fillRect(0, 0, 16, 4);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const metal = (tex: THREE.Texture, color: string) => new THREE.MeshStandardMaterial({ color, map: tex, roughness: 0.55, metalness: 0.05 });

/** Gives a geometry's surface coordinates in metres, so ribs keep their size on a wall of any length. */
function ribbed(geo: THREE.BufferGeometry, across: (x: number, y: number, z: number) => number) {
  const p = geo.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) uv.set([across(p.getX(i), p.getY(i), p.getZ(i)) / RIB, p.getY(i)], i * 2);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** A roll-up dock door that faces +z: slats, a window row, a coloured frame, rubber bumpers and a number plate. */
function dockDoor(w: number, h: number): THREE.Group {
  const g = group(box(w, h, 0.08, M.white(), 0, 0, 0.02));
  for (let y = 0.7; y < h - 0.2; y += 0.7) g.add(box(w, 0.04, 0.03, mat('#C9D1DB'), 0, y, 0.07));
  for (const x of [-0.27, 0, 0.27]) g.add(box(w * 0.17, 0.26, 0.03, mat('#1E293B', { rough: 0.25 }), x * w, h * 0.56, 0.075)); // in front of the slats
  for (const s of [-1, 1]) g.add(box(0.36, h + 0.36, 0.2, M.roof(), s * (w / 2 + 0.18), 0, 0.06), box(0.34, 0.85, 0.42, M.rubber(), s * (w / 2 + 0.2), 0, 0.24));
  g.add(box(w, 0.36, 0.2, M.roof(), 0, h, 0.06), box(0.6, 0.5, 0.05, M.white(), 0, h + 0.45, 0.1), box(0.16, 0.16, 0.1, M.red(), w / 2 + 0.18, h * 0.62, 0.18));
  return g;
}

interface Hall {
  /** Footprint (centre and size), eaves height, and how far the ridge rises above it. */
  x: number;
  z: number;
  w: number;
  d: number;
  eaves: number;
  rise: number;
  /** The way the ridge runs: along z the pointed end faces the viewer's left, along x it faces right. */
  ridge: 'x' | 'z';
  front: string;
  side: string;
}

/** A slab of ribbed green roofing, `w` across the ribs and `d` down them, centred on its own position. */
export function roofing(tex: THREE.Texture, w: number, d: number, m: THREE.Material = metal(tex, ROOF)) {
  return new THREE.Mesh(ribbed(new THREE.BoxGeometry(w, 0.2, d), (x) => x), m);
}

/** A green gable roof with its ridge along x: eaves `span` apart in z at height `eaves`, reaching `over` beyond them. */
export function gableRoof(tex: THREE.Texture, length: number, span: number, eaves: number, rise: number, over: number): THREE.Group {
  const half = span / 2 + over;
  const len = (half * Math.hypot(rise, span / 2)) / (span / 2);
  const sheet = metal(tex, ROOF);
  const roof = new THREE.Group();
  for (const s of [-1, 1]) {
    const p = roofing(tex, length, len, sheet);
    p.rotation.x = s * Math.atan2(rise, span / 2);
    p.position.set(0, eaves + rise - (rise / (span / 2)) * (half / 2) + 0.16, (s * half) / 2);
    roof.add(p);
  }
  roof.add(box(length + 0.05, 0.16, 0.7, M.roof(), 0, eaves + rise + 0.14, 0));
  return roof;
}

/** The two walls the camera can see, and the roof, of one hall. The camera's heading never changes, so nothing is behind them. */
export function hall(h: Hall, tex: THREE.Texture, floor: number): THREE.Group {
  const g = new THREE.Group();
  const wall = (len: number, pointed: boolean, m: THREE.Material) => {
    const s = new THREE.Shape([new THREE.Vector2(-len / 2, 0), new THREE.Vector2(len / 2, 0), new THREE.Vector2(len / 2, h.eaves)]);
    if (pointed) s.lineTo(0, h.eaves + h.rise);
    s.lineTo(-len / 2, h.eaves);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false });
    return new THREE.Mesh(ribbed(geo, (x) => x), m);
  };
  const front = wall(h.w + 0.56, h.ridge === 'z', metal(tex, h.front));
  front.position.set(0, 0, h.d / 2 - 0.3);
  const side = wall(h.d + 0.58, h.ridge === 'x', metal(tex, h.side));
  side.rotation.y = Math.PI / 2;
  side.position.set(h.w / 2 - 0.3, 0, 0);
  g.add(front, side); // they meet at the corner, a centimetre apart so neither flickers through the other
  const [span, length] = h.ridge === 'x' ? [h.d, h.w] : [h.w, h.d];
  const roof = gableRoof(tex, length + 1.4, span, h.eaves, h.rise, 0.7);
  if (h.ridge === 'z') roof.rotation.y = Math.PI / 2;
  g.add(roof);
  g.position.set(h.x, floor, h.z);
  return g;
}

/** The product drop in a white disc, halfway up the front slope of a roof whose ridge runs along x. */
function badge(r: number, tex: THREE.Texture, h: Hall, floor: number, shift: number) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  m.receiveShadow = true;
  m.rotation.set(-Math.PI / 2 + Math.atan2(h.rise, h.d / 2), 0, Math.PI / 4); // upright as the camera sees it
  m.position.set(h.x + shift, floor + h.eaves + h.rise / 2 + 0.36, h.z + h.d / 4);
  return m;
}

/** Shop glass that faces +z: dark panes in a white frame. */
function glazing(w: number, h: number) {
  const g = group(box(w + 0.24, h + 0.24, 0.08, M.white(), 0, -0.12, 0.02), box(w, h, 0.04, mat('#2F5378', { rough: 0.2 }), 0, 0, 0.07));
  const panes = Math.max(2, Math.round(w / 1.3));
  for (let i = 1; i < panes; i++) g.add(box(0.07, h, 0.02, M.white(), -w / 2 + (i * w) / panes, 0, 0.1));
  return g;
}

export function buildExteriors(scene: THREE.Scene) {
  const tex = ribs();
  const logo = paint(256, 256, (g) => {
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = PALETTE.green;
    drop(g, 128, 128, 170);
  });
  const [fx, , fz] = SITES.factory.center;
  const [gx, , gz] = SPOTS.fgWarehouse;
  const floor = 0.25;
  const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    return o;
  };

  // Factory: a tall hall for ingredients and mixing with its pointed end to the front, and a longer, lower filling hall.
  const filling: Hall = { x: fx + 7, z: fz, w: 16, d: 22, eaves: 6, rise: 3.4, ridge: 'x', front: WALL, side: ROOF };
  const factory = group(
    hall({ x: fx - 8, z: fz, w: 14, d: 22.6, eaves: 8, rise: 3.2, ridge: 'z', front: ROOF, side: ROOF }, tex, floor),
    hall(filling, tex, floor),
    place(dockDoor(4.6, 4.6), fx - 11.6, floor, fz + 11.62),
    place(dockDoor(3.2, 3.6), fx + 3.4, floor, fz + 11.32),
    place(dockDoor(3.2, 3.6), fx + 9.6, floor, fz + 11.32),
    place(dockDoor(3.4, 3.8), fx + 15.32, floor, fz - 6.8, Math.PI / 2),
    place(group(box(1.1, 2.2, 0.06, M.white(), 0, 0, 0), box(0.3, 0.5, 0.03, mat('#1E293B', { rough: 0.25 }), 0.2, 1.4, 0.04), box(1.6, 0.1, 0.8, M.roof(), 0, 2.5, 0.35)), fx - 4.4, floor, fz + 11.65),
    badge(2, logo, filling, floor, -0.5),
  );

  // Goods warehouse: one plain hall; its dock is on the side where the depot truck waits.
  const goods = group(
    hall({ x: gx, z: gz, w: 9, d: 10, eaves: 5.4, rise: 2, ridge: 'x', front: WALL, side: ROOF }, tex, floor),
    place(dockDoor(1.8, 3), gx + 4.82, floor, gz + 3.3, Math.PI / 2),
    place(dockDoor(2.6, 3), gx - 0.6, floor, gz + 5.32),
  );

  // Depot: one long hall over the racks and the belt, with a door at each of its four docks.
  const [dx, , dz] = SITES.depot.center;
  const sheds: Hall = { x: dx, z: dz, w: 28.4, d: 13.9, eaves: 5.4, rise: 2.4, ridge: 'x', front: WALL, side: ROOF };
  const depot = group(
    hall(sheds, tex, floor),
    ...[-10, -3.5, 3, 9].map((x) => place(dockDoor(2.6, 3.8), dx + x, floor, dz + 7.27)),
    place(dockDoor(2.6, 3), dx + 14.52, floor, dz - 2, Math.PI / 2),
    badge(1.8, logo, sheds, floor, -2),
  );

  // Store: white walls under a green roof, shop windows, the delivery door and the shoppers' door, and an orange sign band.
  const [sx, , sz] = SITES.store.center;
  const orange = mat('#F28C28', { rough: 0.6 });
  const awning = box(11.6, 0.08, 1, orange, sx + 1.6, floor + 2.95, sz + 6.85); // clear of the delivery door
  awning.rotation.x = 0.28;
  const store = group(
    hall({ x: sx, z: sz, w: 16.2, d: 12.2, eaves: 4.6, rise: 1.7, ridge: 'x', front: WALL, side: WALL }, tex, floor),
    place(dockDoor(1.6, 2.3), sx - 6.4, floor, sz + 6.42), // low enough that its number plate stays under the sign band
    ...[-1.9, 4.4].map((x) => place(glazing(5.4, 1.9), sx + x, floor + 0.75, sz + 6.42)),
    place(glazing(1.9, 2.6), sx + 8.42, floor + 0.12, sz + 1.6, Math.PI / 2),
    place(glazing(3.4, 1.9), sx + 8.42, floor + 0.75, sz - 2.8, Math.PI / 2),
    place(glazing(2.2, 1.9), sx + 8.42, floor + 0.75, sz + 4.6, Math.PI / 2),
    box(16.9, 0.62, 0.1, orange, sx, floor + 3.3, sz + 6.45),
    box(0.1, 0.62, 12.8, orange, sx + 8.45, floor + 3.3, sz),
    awning,
  );

  const shells = { factory, goods, depot, store };
  const faders = {} as Record<Building, { shown: number; mats: THREE.Material[] }>;
  for (const [name, shell] of Object.entries(shells) as [Building, THREE.Group][]) {
    shadow(shell);
    shell.name = name;
    // Each shell gets its own copies of the shared materials, so fading it leaves everything else solid.
    const copies = new Map<THREE.Material, THREE.Material>();
    shell.traverse((o) => {
      const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (!m.isMesh) return;
      if (!copies.has(m.material)) copies.set(m.material, m.material.clone());
      m.material = copies.get(m.material)!;
    });
    faders[name] = { shown: 1, mats: [...copies.values()] };
    scene.add(shell);
  }
  yard(scene);

  return {
    textures: [tex, logo],
    /** Fades each building toward open or closed, in about half a second. */
    update(open: Record<Building, boolean>, dt: number) {
      for (const name of Object.keys(shells) as Building[]) {
        const f = faders[name];
        const to = open[name] ? 0 : 1;
        if (f.shown === to) continue;
        f.shown = to ? Math.min(1, f.shown + dt * 2) : Math.max(0, f.shown - dt * 2);
        shells[name].visible = f.shown > 0;
        const see = f.shown < 1;
        for (const m of f.mats) {
          if (m.transparent !== see) {
            m.transparent = see;
            m.needsUpdate = true; // a shader built opaque ignores opacity until it is rebuilt
          }
          m.opacity = f.shown;
        }
        shells[name].traverse((o) => (o.castShadow = f.shown > 0.5));
      }
    },
  };
}

/** The yard in front: painted lanes, goods on pallets, a rack, lamp posts and the gatehouse on the suppliers' road. */
function yard(scene: THREE.Scene) {
  const g = new THREE.Group();
  const line = mat('#F2C230');
  const paintBox = (x: number, z: number, w: number, d: number) => {
    for (const s of [-1, 1]) g.add(box(w, 0.02, 0.12, line, x, 0.03, z + (s * d) / 2), box(0.12, 0.02, d, line, x + (s * w) / 2, 0.03, z));
  };
  paintBox(-9.5, 34.5, 6, 3.2);
  paintBox(-2.5, 34.5, 5, 3.2);
  paintBox(-35.5, 35, 5, 3.2);
  const goodsOn = (x: number, z: number, n: number) => {
    g.add(box(1.3, 0.14, 1.1, M.wood(), x, 0.05, z));
    for (let i = 0; i < n; i++) g.add(box(0.58, 0.46, 0.5, M.cardboard(), x + ((i % 2) - 0.5) * 0.6, 0.19 + Math.floor(i / 4) * 0.47, z + ((Math.floor(i / 2) % 2) - 0.5) * 0.52));
  };
  goodsOn(-10.8, 34.5, 8);
  goodsOn(-8.4, 34.5, 6);
  goodsOn(-2.6, 34.3, 4);
  goodsOn(-35.6, 35, 8);
  // Lamp posts along the road.
  for (const [x, z] of [[-36, 32.2], [-13, 32.2], [2, 26]]) g.add(cyl(0.16, 0.3, M.darkSteel(), x, 0, z, 12), cyl(0.06, 6.4, mat('#C3CBD6'), x, 0.2, z, 10), box(0.1, 0.08, 1.3, mat('#C3CBD6'), x, 6.55, z - 0.5), box(0.26, 0.07, 0.6, M.white(), x, 6.48, z - 1.1));
  // Gatehouse beside the suppliers' road, its barrier up.
  const gate = group(
    box(2.6, 0.12, 2.2, mat('#D5DCE8'), 0, 0, 0),
    box(1.9, 1.0, 1.5, M.white(), 0, 0.12, 0),
    box(1.86, 0.8, 1.46, mat('#1E293B', { rough: 0.25 }), 0, 1.12, 0),
    box(2.5, 0.22, 2.1, M.roof(), 0, 1.92, 0),
    box(0.3, 1.0, 0.3, line, -1.7, 0, 0.6),
  );
  const arm = group();
  for (let i = 0; i < 8; i++) arm.add(box(0.1, 0.4, 0.08, i % 2 ? M.white() : M.red(), 0, i * 0.4, 0));
  arm.position.set(-1.7, 0.85, 0.6);
  arm.rotation.z = 0.25;
  gate.add(arm);
  gate.position.set(-16.2, 0, 34.4);
  gate.rotation.y = 0.85;
  g.add(gate);
  // Pale blocks beyond the sites, so the low angle has a town behind it instead of an empty plain.
  const town = mat('#E3E9F3', { rough: 1, emissive: '#3A3F4A' });
  for (const [x, z, w, h, d] of [[-62, -34, 22, 11, 12], [-36, -44, 16, 15, 14], [-14, -52, 20, 10, 12], [12, -56, 16, 16, 14], [40, -52, 22, 11, 12], [-92, -18, 14, 14, 16], [-108, 14, 14, 10, 20], [70, -44, 14, 14, 14]]) g.add(box(w, h, d, town, x, 0, z));
  scene.add(shadow(g));
}
