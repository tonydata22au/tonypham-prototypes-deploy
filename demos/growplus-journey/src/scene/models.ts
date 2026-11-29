// Reusable original geometry and a small family of shared materials.
import * as THREE from 'three';
import { t } from '../i18n';
import { BATCH_ID, BEST_BEFORE, IDS } from '../data/fixture';
import { formatDay } from '../data/format';

export const PALETTE = {
  red: '#E31837', // GrowPLUS+ product red
  green: '#086D46', // Nutifood brand green
  yellow: '#FFCE02', // Nutifood brand yellow
  blue: '#005BAC',
  white: '#F8FAFC',
  slate: '#0F172A',
};

type MatOpts = { metal?: number; rough?: number; opacity?: number; emissive?: string; side?: THREE.Side };
const cache = new Map<string, THREE.Material>();

// Three flat tones give the clean, illustrated look of the reference without outline passes.
const toonRamp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

/** Shared, cached materials. Metals keep a physical highlight; everything else is flat-shaded. */
export function mat(color: string, o: MatOpts = {}): THREE.MeshStandardMaterial {
  const key = JSON.stringify([color, o]);
  let m = cache.get(key);
  if (!m) {
    const common = {
      color,
      transparent: o.opacity !== undefined,
      opacity: o.opacity ?? 1,
      depthWrite: o.opacity === undefined,
      emissive: o.emissive ?? '#000000',
      side: o.side ?? THREE.FrontSide,
    };
    m =
      (o.metal ?? 0) >= 0.4 || o.opacity !== undefined
        ? new THREE.MeshStandardMaterial({ ...common, metalness: o.metal ?? 0, roughness: o.rough ?? 0.85 })
        : new THREE.MeshToonMaterial({ ...common, gradientMap: toonRamp });
    cache.set(key, m);
  }
  // Callers only read common properties (colour, emissive), shared by both material types.
  return m as THREE.MeshStandardMaterial;
}

export const M = {
  steel: () => mat('#DCE1E7', { metal: 0.55, rough: 0.3 }),
  darkSteel: () => mat('#7C8794', { metal: 0.7, rough: 0.4 }),
  paleWall: () => mat('#E9ECEF', { rough: 0.9 }),
  white: () => mat(PALETTE.white, { rough: 0.7 }),
  slate: () => mat('#334155', { rough: 0.7 }),
  ink: () => mat(PALETTE.slate, { rough: 0.6 }),
  red: () => mat(PALETTE.red, { rough: 0.6 }),
  green: () => mat(PALETTE.green, { rough: 0.6 }),
  yellow: () => mat(PALETTE.yellow, { rough: 0.6 }),
  blue: () => mat(PALETTE.blue, { rough: 0.5 }),
  blueGlow: () => mat('#4F9CE8', { emissive: '#1D6FC4', rough: 0.4 }),
  glass: () => mat('#CFE3F3', { opacity: 0.22, rough: 0.1, metal: 0.1 }),
  milk: () => mat('#FFFDF4', { emissive: '#3B3A33', rough: 0.4 }),
  rubber: () => mat('#2B313A', { rough: 0.9 }),
  cardboard: () => mat('#C9A174', { rough: 0.95 }),
  wood: () => mat('#C4925F', { rough: 0.85 }),
  cream: () => mat('#F3E7D3', { rough: 0.9 }),
};

export function shadow<T extends THREE.Object3D>(o: T, cast = true, receive = true): T {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = cast;
      c.receiveShadow = receive;
    }
  });
  return o;
}

/** Box with its bottom face at y. */
export function box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Vertical cylinder with its bottom at y. */
export function cyl(r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 24, rTop = r): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, r, h, seg), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function group(...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  for (const c of children) g.add(c);
  return g;
}

/** A pipe along a smooth path. */
export function pipe(points: Array<[number, number, number]>, r: number, m: THREE.Material): { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3 } {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.02);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, points.length * 12), r, 12, false), m);
  mesh.castShadow = true;
  return { mesh, curve };
}

// ---------- Textures ----------

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A QR-like marking with finder squares. Deterministic and clearly decorative: the scan is simulated. */
export function drawQr(g: CanvasRenderingContext2D, x: number, y: number, size: number, seedText: string) {
  const n = 21;
  const cell = size / n;
  let seed = 0;
  for (const ch of seedText) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  const rnd = mulberry32(seed);
  g.fillStyle = '#FFFFFF';
  g.fillRect(x - cell, y - cell, size + 2 * cell, size + 2 * cell);
  g.fillStyle = PALETTE.slate;
  const finder = (fx: number, fy: number) => fx < 8 && fy < 8;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const inFinder = finder(i, j) || finder(n - 1 - i, j) || finder(i, n - 1 - j);
      if (!inFinder && rnd() > 0.52) g.fillRect(x + i * cell, y + j * cell, cell + 0.4, cell + 0.4);
    }
  for (const [fx, fy] of [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ]) {
    g.fillRect(x + fx * cell, y + fy * cell, 7 * cell, 7 * cell);
    g.fillStyle = '#FFFFFF';
    g.fillRect(x + (fx + 1) * cell, y + (fy + 1) * cell, 5 * cell, 5 * cell);
    g.fillStyle = PALETTE.slate;
    g.fillRect(x + (fx + 2) * cell, y + (fy + 2) * cell, 3 * cell, 3 * cell);
  }
}

let cartonFront: THREE.CanvasTexture | null = null;

/** Original carton artwork with a restrained text wordmark. The same texture is used everywhere. */
export function cartonFrontTexture(): THREE.CanvasTexture {
  cartonFront ??= canvas(256, 404, (g) => {
    g.fillStyle = PALETTE.white;
    g.fillRect(0, 0, 256, 404);
    g.fillStyle = PALETTE.red;
    g.fillRect(0, 0, 256, 92);
    g.fillStyle = '#FFFFFF';
    g.font = 'bold 44px system-ui, -apple-system, Segoe UI, sans-serif';
    g.textAlign = 'center';
    g.fillText('GrowPLUS+', 128, 60);
    g.fillStyle = PALETTE.slate;
    g.font = '600 22px system-ui, sans-serif';
    g.fillText('NUTIFOOD', 128, 128);
    g.font = '20px system-ui, sans-serif';
    g.fillText('Original · 180 mL', 128, 160);
    g.fillStyle = PALETTE.red;
    g.beginPath();
    g.arc(48, 210, 26, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#FFFFFF';
    g.font = 'bold 22px system-ui, sans-serif';
    g.fillText('1+', 48, 218);
    drawQr(g, 120, 192, 112, IDS.carton);
    g.fillStyle = PALETTE.slate;
    g.font = '15px ui-monospace, Menlo, monospace';
    g.fillText(BATCH_ID, 128, 336);
    g.fillText(`BB ${formatDay(BEST_BEFORE)}`, 128, 358);
    g.fillStyle = PALETTE.blue;
    g.fillRect(0, 386, 256, 18);
  });
  return cartonFront;
}

export function cartonMaterials(): THREE.Material[] {
  const side = mat('#F1F4F7', { rough: 0.8 });
  const front = new THREE.MeshStandardMaterial({ map: cartonFrontTexture(), roughness: 0.75 });
  // BoxGeometry face order: +x, -x, +y, -y, +z (front), -z.
  return [mat(PALETTE.red, { rough: 0.75 }), side, side, side, front, side];
}

export const CARTON = { w: 0.24, h: 0.38, d: 0.15 };

let cartonGeo: THREE.BoxGeometry | null = null;
let seamGeo: THREE.BoxGeometry | null = null;
let cartonMats: THREE.Material[] | null = null;

export function cartonParts() {
  cartonGeo ??= new THREE.BoxGeometry(CARTON.w, CARTON.h, CARTON.d);
  seamGeo ??= new THREE.BoxGeometry(CARTON.w * 0.98, 0.035, 0.03);
  cartonMats ??= cartonMaterials();
  return { geo: cartonGeo, seam: seamGeo, mats: cartonMats };
}

/** One carton: matte body plus the top sealing seam a viewer can pick out at close range. */
export function makeCarton(): THREE.Group {
  const { geo, seam, mats } = cartonParts();
  const body = new THREE.Mesh(geo, mats);
  body.position.y = CARTON.h / 2;
  const s = new THREE.Mesh(seam, M.white());
  s.position.y = CARTON.h + 0.017;
  return shadow(group(body, s));
}

/** Instanced cartons (bodies plus seams) for belts and shelves. */
export function cartonInstances(count: number) {
  const { geo, seam, mats } = cartonParts();
  const bodies = new THREE.InstancedMesh(geo, mats, count);
  const seams = new THREE.InstancedMesh(seam, M.white(), count);
  bodies.castShadow = seams.castShadow = true;
  bodies.receiveShadow = true;
  const m = new THREE.Matrix4();
  const s = new THREE.Matrix4();
  const hidden = new THREE.Vector3(0, 0, 0);
  return {
    bodies,
    seams,
    /** Place carton i with its base at (x, y, z), rotated by ry; a zero scale hides it. */
    set(i: number, x: number, y: number, z: number, ry = 0, visible = true, sealed = true) {
      m.makeRotationY(ry).setPosition(x, y + CARTON.h / 2, z);
      if (!visible) m.scale(hidden);
      bodies.setMatrixAt(i, m);
      s.makeRotationY(ry).setPosition(x, y + CARTON.h + 0.017, z);
      if (!visible || !sealed) s.scale(hidden);
      seams.setMatrixAt(i, s);
    },
    commit() {
      bodies.instanceMatrix.needsUpdate = true;
      seams.instanceMatrix.needsUpdate = true;
    },
  };
}

export function shelfLabelTexture(): THREE.CanvasTexture {
  return canvas(512, 96, (g) => {
    g.fillStyle = '#F8FAFC';
    g.fillRect(0, 0, 512, 96);
    g.fillStyle = PALETTE.red;
    g.fillRect(0, 0, 12, 96);
    g.fillStyle = PALETTE.slate;
    g.font = 'bold 30px system-ui, sans-serif';
    g.fillText('GrowPLUS+ Red 180 mL', 28, 40);
    g.font = '24px ui-monospace, Menlo, monospace';
    g.fillText(`BB ${formatDay(BEST_BEFORE)} · demo`, 28, 78);
    g.fillStyle = PALETTE.green;
    g.beginPath();
    g.arc(480, 48, 14, 0, Math.PI * 2);
    g.fill();
  });
}

export function phoneTextures() {
  const before = canvas(160, 320, (g) => {
    g.fillStyle = '#111827';
    g.fillRect(0, 0, 160, 320);
    g.strokeStyle = '#F8FAFC';
    g.lineWidth = 5;
    const c = (x: number, y: number, dx: number, dy: number) => {
      g.beginPath();
      g.moveTo(x, y + dy * 22);
      g.lineTo(x, y);
      g.lineTo(x + dx * 22, y);
      g.stroke();
    };
    c(30, 100, 1, 1);
    c(130, 100, -1, 1);
    c(30, 200, 1, -1);
    c(130, 200, -1, -1);
    g.fillStyle = '#F8FAFC';
    g.font = '16px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(t('Point at QR'), 80, 250);
  });
  const after = canvas(160, 320, (g) => {
    g.fillStyle = '#F8FAFC';
    g.fillRect(0, 0, 160, 320);
    g.fillStyle = PALETTE.red;
    g.fillRect(0, 0, 160, 54);
    g.fillStyle = '#FFFFFF';
    g.font = 'bold 20px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('GrowPLUS+', 80, 36);
    g.fillStyle = PALETTE.green;
    g.fillRect(10, 70, 140, 150);
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.arc(80, 112, 30, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = PALETTE.green;
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(65, 112);
    g.lineTo(76, 124);
    g.lineTo(97, 99);
    g.stroke();
    g.fillStyle = '#FFFFFF';
    g.font = 'bold 22px system-ui, sans-serif';
    g.fillText(t('Record found'), 80, 172);
    g.font = 'bold 14px ui-monospace, Menlo, monospace';
    g.fillText(BATCH_ID, 80, 200);
    g.fillStyle = '#CBD5E1';
    for (let i = 0; i < 3; i++) g.fillRect(20, 240 + i * 22, 120 - (i % 2) * 30, 10);
  });
  return { before, after };
}

// ---------- Reusable models ----------

/** A small dairy cow facing +z. */
export function makeCow(): THREE.Group {
  const white = mat('#F4F1EA', { rough: 0.9 });
  const patch = mat('#2E2A27', { rough: 0.9 });
  const g = group(
    box(0.9, 0.7, 1.7, white, 0, 0.75, 0),
    box(0.92, 0.45, 0.5, patch, 0, 0.95, -0.25),
    box(0.5, 0.5, 0.55, white, 0, 1.15, 1.05),
    box(0.3, 0.22, 0.2, mat('#E8B7A8'), 0, 1.12, 1.38),
  );
  const head = g.children[2];
  head.name = 'head';
  for (const [x, z] of [
    [-0.3, -0.6],
    [0.3, -0.6],
    [-0.3, 0.6],
    [0.3, 0.6],
  ])
    g.add(box(0.16, 0.75, 0.16, white, x, 0, z));
  return shadow(g);
}

/** A vertical stainless tank with a dome, standing on legs. */
export function makeTank(r: number, h: number, legs = 0.5): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(r, h, M.steel(), 0, legs, 0, 32));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.steel());
  dome.position.y = legs + h;
  dome.scale.y = 0.35;
  g.add(dome);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.add(cyl(0.07, legs, M.darkSteel(), Math.cos(a) * r * 0.8, 0, Math.sin(a) * r * 0.8, 8));
  }
  return shadow(g);
}

/** Vehicles face +z. */
/** Moving parts of a vehicle, and where its load space is (vehicle-local; the cab faces +z). */
export interface VehicleParts {
  wheels: THREE.Object3D[];
  wheelR: number;
  /** Rear doors: hinges at the back corners. */
  doors: THREE.Object3D[];
  /** Side curtains: they bunch up toward the front when opened. */
  curtains: THREE.Object3D[];
  /** Van sliding side doors (both sides): they slide back along the body when opened. */
  sideDoors: THREE.Object3D[];
  /** Height of the load floor, the load space's centre along z, its length, and the rear opening. */
  floorY: number;
  bodyZ: number;
  bodyLen: number;
  rearZ: number;
}

/** A wheel with a light spoke bar, so its turning shows. */
function wheel(r: number, w: number, x: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), M.rubber());
  m.rotation.z = Math.PI / 2;
  m.position.set(x, r, z);
  m.add(new THREE.Mesh(new THREE.BoxGeometry(r * 1.2, w + 0.04, r * 0.22), M.steel()));
  return m;
}

export function makeVehicle(kind: 'tanker' | 'van' | 'truck' | 'flatbed', opts: { curtains?: boolean } = {}): THREE.Group {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ'; // heading first, then the pitch of braking and pulling away
  const len = kind === 'van' ? 4.2 : 6.4;
  const cabLen = kind === 'van' ? 1.5 : 1.8;
  const cabMat = kind === 'tanker' ? M.white() : kind === 'van' ? mat('#F8FAFC') : mat('#E2E8F0');
  g.add(box(2.0, 0.35, len, M.rubber(), 0, 0.45, 0));
  // Cab
  g.add(box(2.0, 1.55, cabLen, cabMat, 0, 0.8, len / 2 - cabLen / 2));
  g.add(box(1.86, 0.55, 0.05, mat('#1E293B', { rough: 0.3, metal: 0.3 }), 0, 1.65, len / 2 + 0.01));
  g.add(box(2.02, 0.18, cabLen, M.green(), 0, 1.25, len / 2 - cabLen / 2));
  const bodyLen = len - cabLen - 0.15;
  const bz = -cabLen / 2 - 0.08;
  const parts: VehicleParts = { wheels: [], wheelR: 0.42, doors: [], curtains: [], sideDoors: [], floorY: 0.85, bodyZ: bz, bodyLen, rearZ: bz - bodyLen / 2 };
  if (kind === 'tanker') {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, len - cabLen - 0.3, 28), M.steel());
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 1.85, -cabLen / 2 - 0.1);
    g.add(tank);
    g.add(box(0.5, 0.25, 0.5, M.darkSteel(), 0, 2.75, -0.6));
  } else if (kind === 'flatbed') {
    // Open deck with a headboard behind the cab: a forklift can reach the load from either side.
    g.add(box(2.1, 0.12, bodyLen, M.wood(), 0, 0.8, bz), box(2.1, 1.0, 0.08, M.darkSteel(), 0, 0.92, bz + bodyLen / 2 - 0.04));
    for (const sx of [-1.03, 1.03]) g.add(box(0.05, 0.14, bodyLen, M.darkSteel(), sx, 0.92, bz));
    parts.floorY = 0.92;
  } else {
    // A box body built as a shell, so its rear doors and side curtains can open onto a real load space.
    const h = kind === 'van' ? 1.9 : 2.3;
    const y0 = 0.85;
    const stripe = kind === 'van' ? M.blue() : M.green();
    g.add(box(2.0, 0.05, bodyLen, M.darkSteel(), 0, 0.8, bz), box(2.1, 0.06, bodyLen, M.white(), 0, y0 + h - 0.06, bz), box(2.1, h, 0.06, M.white(), 0, y0, bz + bodyLen / 2 - 0.03));
    for (const sx of [-1, 1]) {
      // Each side hangs from the front edge; a curtain side bunches toward the front when it opens.
      const side = new THREE.Group();
      side.position.set(sx * 1.025, y0, bz + bodyLen / 2);
      if (kind === 'van') {
        // A van side has a door opening just behind the cab (z from -1.1 to -0.1); the sliding door covers it.
        const rest = bodyLen - 1.1;
        side.add(box(0.05, h, rest, M.white(), 0, 0, -1.1 - rest / 2), box(0.05, h, 0.1, M.white(), 0, 0, -0.05), box(0.05, 0.15, 1.0, M.white(), 0, h - 0.15, -0.6), box(0.05, 0.1, 1.0, M.white(), 0, 0, -0.6));
        side.add(box(0.03, 0.2, rest, stripe, sx * 0.035, 0.45, -1.1 - rest / 2));
      } else side.add(box(0.05, h, bodyLen, opts.curtains ? mat('#E8EEF2', { rough: 0.9 }) : M.white(), 0, 0, -bodyLen / 2), box(0.03, 0.2, bodyLen, stripe, sx * 0.035, 0.45, -bodyLen / 2));
      g.add(side);
      if (opts.curtains) parts.curtains.push(side);
      const hinge = new THREE.Group();
      hinge.position.set(sx * 1.05, y0, parts.rearZ);
      hinge.add(box(1.05, h - 0.02, 0.05, M.white(), -sx * 0.525, 0, -0.025), box(0.04, h * 0.7, 0.04, M.darkSteel(), -sx * 0.9, h * 0.15, -0.06));
      g.add(hinge);
      parts.doors.push(hinge);
    }
    if (kind === 'van') {
      g.add(box(1.2, 0.45, 0.6, M.darkSteel(), 0, 2.75, len / 2 - cabLen - 0.5)); // refrigeration unit
      // Sliding side doors just behind the cab, on both sides: a worker can load from whichever side is clear.
      for (const sx of [-1, 1]) {
        const door = group(box(0.04, h - 0.25, 1.0, mat('#EEF2F6'), 0, 0, 0), box(0.03, 0.2, 1.0, stripe, sx * 0.03, 0.35, 0), box(0.03, 0.05, 0.22, M.darkSteel(), sx * 0.03, h * 0.45, -0.3));
        door.position.set(sx * 1.075, y0 + 0.1, bz + bodyLen / 2 - 0.6);
        door.userData.closedZ = door.position.z;
        g.add(door);
        parts.sideDoors.push(door);
      }
    }
    parts.floorY = 0.85;
  }
  for (const z of [len / 2 - 0.8, -len / 2 + 0.9])
    for (const x of [-1.0, 1.0]) {
      const w = wheel(0.42, 0.3, x, z);
      g.add(w);
      parts.wheels.push(w);
    }
  g.userData.parts = parts;
  return shadow(g);
}

/** Turn the wheels for `dist` metres driven; open the rear doors and side curtains (0 closed, 1 open). */
export function setVehicle(v: THREE.Object3D, s: { dist?: number; doors?: number; curtains?: number; sideDoors?: number }) {
  const p = v.userData.parts as VehicleParts;
  if (s.dist !== undefined) for (const w of p.wheels) w.rotation.x = s.dist / p.wheelR;
  if (s.doors !== undefined) p.doors.forEach((d, i) => (d.rotation.y = (i === 0 ? 1 : -1) * 1.95 * s.doors!));
  if (s.curtains !== undefined) for (const c of p.curtains) c.scale.z = 1 - 0.85 * s.curtains;
  if (s.sideDoors !== undefined) for (const d of p.sideDoors) d.position.z = (d.userData.closedZ as number) - 1.0 * s.sideDoors;
}

/** A tree for the landscape, built from two shared geometries so it can be instanced. */
export const TREE = {
  trunk: new THREE.CylinderGeometry(0.18, 0.24, 1.4, 8),
  crown: new THREE.IcosahedronGeometry(1.25, 0),
};

export type Pose = 'stand' | 'clipboard' | 'crate' | 'scanner' | 'hold';

/**
 * A standing person facing +z, drawn like the reference's illustrated workers: adult proportions,
 * slim limbs, hands, boots, a cap or hairnet, and a working pose. Colours tell roles apart.
 */
export function makePerson(
  top: string,
  bottom: string,
  opts: { cap?: string; hat?: 'cap' | 'hair' | 'hairnet'; skin?: string; pose?: Pose; armsForward?: boolean } = {},
): THREE.Group {
  const shirt = mat(top);
  const pants = mat(bottom);
  const skin = mat(opts.skin ?? '#D9A47E');
  const boot = mat('#6B4426');
  const pose: Pose = opts.armsForward ? 'hold' : (opts.pose ?? 'stand');
  const g = new THREE.Group();
  const capsule = (r: number, len: number, m: THREE.Material) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m);
  // Legs hang from hip pivots, so they can swing when the person walks.
  const hips = [-0.085, 0.085].map((x) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.9, 0);
    const leg = capsule(0.07, 0.74, pants);
    leg.position.y = -0.42;
    hip.add(leg, box(0.12, 0.09, 0.25, boot, 0, -0.9, 0.04));
    g.add(hip);
    return hip;
  });
  const torso = capsule(0.155, 0.4, shirt);
  torso.scale.set(1, 1, 0.68);
  torso.position.y = 1.16;
  g.add(torso, cyl(0.045, 0.09, skin, 0, 1.45, 0, 8));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 14), skin);
  head.scale.set(0.9, 1.1, 1);
  head.position.y = 1.62;
  head.name = 'head';
  g.add(head);
  const hat = opts.hat ?? (opts.cap ? 'cap' : 'hair');
  const crown = new THREE.Mesh(new THREE.SphereGeometry(hat === 'hairnet' ? 0.112 : 0.106, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(hat === 'hairnet' ? '#BFE0F7' : (opts.cap ?? '#2A211C')));
  crown.position.set(0, 1.65, -0.005);
  g.add(crown);
  if (hat === 'cap') g.add(box(0.15, 0.02, 0.12, mat(opts.cap ?? '#2A211C'), 0, 1.66, 0.1));
  // Arms: a shoulder pivot with an upper arm, then an elbow pivot with the forearm and hand.
  const arm = (side: 1 | -1, shoulder: number, elbow: number) => {
    const s = new THREE.Group();
    s.position.set(side * 0.2, 1.38, 0);
    s.rotation.x = shoulder;
    s.rotation.z = side * 0.08;
    const upper = capsule(0.045, 0.24, shirt);
    upper.position.y = -0.15;
    const e = new THREE.Group();
    e.position.y = -0.3;
    e.rotation.x = elbow;
    const fore = capsule(0.04, 0.22, shirt);
    fore.position.y = -0.13;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), skin);
    hand.position.y = -0.28;
    e.add(fore, hand);
    s.add(upper, e);
    g.add(s);
    return { s, e };
  };
  // Resting arm angles per pose: [right shoulder, right elbow, left shoulder, left elbow].
  const base: Record<Pose, [number, number, number, number]> = {
    stand: [0.05, -0.15, -0.05, -0.15],
    clipboard: [-0.25, -1.3, -0.15, -1.1],
    crate: [-0.6, -0.9, -0.6, -0.9],
    scanner: [-0.5, -1.0, 0.05, -0.2],
    hold: [-0.55, -0.9, -0.6, -0.95],
  };
  const [rs, re, ls, le] = base[pose];
  const r = arm(1, rs, re);
  const l = arm(-1, ls, le);
  if (pose === 'clipboard') {
    const board = group(box(0.22, 0.3, 0.02, mat('#F8FAFC'), 0, -0.15, 0), box(0.08, 0.04, 0.025, mat('#8A5A3B'), 0, 0.13, 0));
    board.position.set(-0.08, -0.3, 0.05);
    board.rotation.x = 1.0;
    r.e.add(board);
  } else if (pose === 'crate') {
    const crate = group(box(0.46, 0.22, 0.32, mat('#C98A4B'), 0, 0, 0), box(0.4, 0.06, 0.26, mat('#E2443B'), 0, 0.2, 0));
    crate.position.set(-0.2, -0.36, 0.06);
    r.e.add(crate);
  } else if (pose === 'scanner') {
    r.e.add(box(0.07, 0.05, 0.16, mat('#1F2937'), 0, -0.3, 0.05));
  }
  // Carried things sit here, between the hands in front of the chest.
  const hold = new THREE.Group();
  hold.position.set(0, 1.0, 0.36);
  g.add(hold);
  const rig: Rig = { hipR: hips[0], hipL: hips[1], shR: r.s, elR: r.e, shL: l.s, elL: l.e, hold, base: base[pose] };
  g.userData.rig = rig;
  return shadow(g);
}

/** A person's joints, for animation. */
export interface Rig {
  hipR: THREE.Object3D;
  hipL: THREE.Object3D;
  shR: THREE.Object3D;
  elR: THREE.Object3D;
  shL: THREE.Object3D;
  elL: THREE.Object3D;
  /** Where carried things go: between the hands, in front of the chest. */
  hold: THREE.Group;
  base: [number, number, number, number];
}

/** What a person is doing; each is 0–1 and they blend. */
export interface Act {
  /** Metres walked (drives the stride) and how far into a stride the legs are allowed to swing. */
  dist?: number;
  stride?: number;
  /** Both arms forward, holding something at the chest. */
  carry?: number;
  /** Right arm straight out: pressing a button, scanning, taking or handing something over. */
  reach?: number;
  /** Both arms down and forward: picking something up from low down or setting it down. */
  low?: number;
  /** Both arms up: lifting a bag over the hopper rim. */
  lift?: number;
  /** Left arm raises the phone to the face. */
  phone?: number;
  /** Right forearm up, holding something small (a carton) in one hand. */
  holdR?: number;
}

const STEP = 0.62; // metres per step

/** Pose a rigged person. Returns the height to add to their feet for the bob of walking. */
export function animatePerson(person: THREE.Object3D, a: Act): number {
  const rig = person.userData.rig as Rig | undefined;
  if (!rig) return 0;
  const phase = ((a.dist ?? 0) / STEP) * Math.PI;
  const amp = a.stride ?? 0;
  const swing = Math.sin(phase) * 0.5 * amp;
  rig.hipR.rotation.x = swing;
  rig.hipL.rotation.x = -swing;
  const carry = a.carry ?? 0;
  const reach = a.reach ?? 0;
  const low = a.low ?? 0;
  const lift = a.lift ?? 0;
  const phone = a.phone ?? 0;
  const busy = Math.max(carry, low, lift);
  const [rs, re, ls, le] = rig.base;
  // Free arms swing against the legs; busy arms blend toward their task.
  const free = (1 - busy) * (1 - reach);
  let sR = rs - swing * 0.8 * free;
  let eR = re;
  let sL = ls + swing * 0.8 * (1 - busy) * (1 - phone);
  let eL = le;
  const mix = (v: number, to: number, k: number) => v + (to - v) * k;
  sR = mix(mix(mix(sR, -0.95, carry), -0.75, low), -2.4, lift);
  eR = mix(mix(mix(eR, -0.7, carry), -0.25, low), -0.5, lift);
  sL = mix(mix(mix(sL, -0.95, carry), -0.75, low), -2.4, lift);
  eL = mix(mix(mix(eL, -0.7, carry), -0.25, low), -0.5, lift);
  sR = mix(sR, -0.55, a.holdR ?? 0);
  eR = mix(eR, -0.9, a.holdR ?? 0);
  sR = mix(sR, -1.35, reach);
  eR = mix(eR, -0.15, reach);
  sL = mix(sL, -1.15, phone);
  eL = mix(eL, -1.35, phone);
  rig.shR.rotation.x = sR;
  rig.elR.rotation.x = eR;
  rig.shL.rotation.x = sL;
  rig.elL.rotation.x = eL;
  // The carry point follows the hands: chest height, lower when reaching down, overhead when lifting.
  rig.hold.position.set(0, mix(mix(1.0, 0.55, low), 1.95, lift), mix(mix(0.36, 0.46, low), 0.3, lift));
  return Math.abs(Math.sin(phase)) * 0.035 * amp;
}

/** The shopper holds the carton and phone in front of them. */
export const makeShopper = () => makePerson('#2F8FBF', '#3B5B85', { armsForward: true, skin: '#E0B48A' });

export function makeDog(): THREE.Group {
  const fur = mat('#B7793F');
  const g = group(box(0.3, 0.3, 0.7, fur, 0, 0.3, 0), box(0.26, 0.26, 0.3, fur, 0, 0.52, 0.42), box(0.06, 0.06, 0.3, fur, 0, 0.55, -0.45));
  for (const [x, z] of [[-0.1, -0.25], [0.1, -0.25], [-0.1, 0.25], [0.1, 0.25]]) g.add(box(0.07, 0.3, 0.07, fur, x, 0, z));
  return shadow(g);
}

export function makeChicken(): THREE.Group {
  return shadow(group(box(0.22, 0.2, 0.3, mat('#FFFFFF'), 0, 0.12, 0), box(0.12, 0.14, 0.12, mat('#FFFFFF'), 0, 0.3, 0.14), box(0.04, 0.06, 0.06, mat('#E31837'), 0, 0.44, 0.14), box(0.04, 0.12, 0.04, mat('#F2A900'), 0, 0, 0)));
}

/** A yellow forklift facing +z, forks raised slightly. */
/**
 * Forklift geometry: a pallet on the forks has its centre `load` metres ahead of the forklift's centre, and at
 * lift 0 the top of the forks is `rest` metres above the forklift's base.
 */
export const FORK = { load: 1.4, rest: 0.07 };

export function makeForklift(): THREE.Group {
  const yellow = mat('#F5B700');
  const dark = mat('#334155');
  const g = group(box(1.0, 0.7, 1.5, yellow, 0, 0.3, 0), box(0.9, 0.08, 0.9, dark, 0, 1.75, -0.1));
  for (const x of [-0.4, 0.4]) g.add(box(0.06, 1.75, 0.06, dark, x, 0, -0.55), box(0.06, 1.75, 0.06, dark, x, 0, 0.35));
  g.add(box(0.9, 0.35, 0.3, mat('#475569'), 0, 0.3, -0.85)); // counterweight
  // The mast tilts back under load; the carriage (backrest and forks) rides up it.
  const mast = group(box(0.08, 2.1, 0.08, dark, -0.3, 0, 0), box(0.08, 2.1, 0.08, dark, 0.3, 0, 0), box(0.68, 0.06, 0.08, dark, 0, 2.04, 0));
  mast.position.z = 0.8;
  const carriage = group(box(0.7, 0.55, 0.05, dark, 0, 0, 0.04), box(0.12, 0.05, 1.1, mat('#475569'), -0.2, 0, 0.6), box(0.12, 0.05, 1.1, mat('#475569'), 0.2, 0, 0.6));
  carriage.position.y = 0.02;
  mast.add(carriage);
  g.add(mast);
  const wheels: THREE.Object3D[] = [];
  for (const z of [-0.5, 0.5])
    for (const x of [-0.55, 0.55]) {
      const w = wheel(0.25, 0.2, x, z);
      g.add(w);
      wheels.push(w);
    }
  const driver = makePerson('#F28C28', '#334155', { cap: '#F5B700' });
  driver.scale.setScalar(0.85);
  driver.position.set(0, 0.55, -0.15);
  g.add(driver);
  g.userData.forklift = { mast, carriage, wheels };
  return shadow(g);
}

/** Raise the forks to `lift`, turn the wheels for `dist` metres, and tilt the mast back by `tilt` (0–1). */
export function setForklift(f: THREE.Object3D, lift: number, dist: number, tilt: number) {
  const p = f.userData.forklift as { mast: THREE.Object3D; carriage: THREE.Object3D; wheels: THREE.Object3D[] };
  p.carriage.position.y = 0.02 + lift;
  p.mast.rotation.x = -0.06 * tilt;
  for (const w of p.wheels) w.rotation.x = dist / 0.25;
}

export function makePhone(): { group: THREE.Group; setScanned(on: boolean): void; relabel(): void } {
  let tex = phoneTextures();
  const screen = new THREE.MeshBasicMaterial({ map: tex.before });
  const g = group(box(0.24, 0.46, 0.025, M.ink(), 0, -0.23, 0));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.42), screen);
  s.position.set(0, 0, 0.014);
  g.add(s);
  let state = false;
  return {
    group: g,
    setScanned(on) {
      if (on === state) return;
      state = on;
      screen.map = on ? tex.after : tex.before;
      screen.needsUpdate = true;
    },
    /** Redraw the screen text in the current language. */
    relabel() {
      tex.before.dispose();
      tex.after.dispose();
      tex = phoneTextures();
      screen.map = state ? tex.after : tex.before;
      screen.needsUpdate = true;
    },
  };
}

/** A motorbike facing +z, the everyday vehicle on Vietnamese streets; optionally with a rider. */
export function makeMotorbike(color: string, rider?: string): THREE.Group {
  const g = new THREE.Group();
  for (const z of [-0.55, 0.55]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 14), M.rubber());
    w.rotation.z = Math.PI / 2;
    w.position.set(0, 0.26, z);
    g.add(w);
  }
  g.add(box(0.28, 0.32, 0.9, mat(color), 0, 0.3, -0.05), box(0.26, 0.1, 0.5, M.ink(), 0, 0.62, -0.2), box(0.5, 0.05, 0.05, M.ink(), 0, 0.95, 0.45), box(0.06, 0.45, 0.06, M.ink(), 0, 0.5, 0.45));
  if (rider) {
    const p = makePerson(rider, '#334155', { cap: '#F8FAFC', armsForward: true });
    p.scale.setScalar(0.92);
    p.position.set(0, 0.0, -0.15);
    // Seated: tuck the legs by lowering the whole figure onto the seat.
    p.position.y = -0.18;
    g.add(p);
  }
  return shadow(g);
}

/** A roadside signboard whose face turns toward the fixed camera. */
export function makeSign(text: string, bg = '#086D46'): THREE.Group {
  const draw = () =>
    canvas(512, 128, (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, 512, 128);
      g.fillStyle = '#FFCE02';
      g.fillRect(0, 112, 512, 16);
      g.fillStyle = '#FFFFFF';
      g.font = 'bold 44px system-ui, -apple-system, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t(text), 256, 58, 490);
    });
  const faceMat = new THREE.MeshBasicMaterial({ map: draw() });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), faceMat);
  face.position.set(0, 1.9, 0.03);
  const g = group(box(3.3, 0.9, 0.06, M.ink(), 0, 1.45, 0), cyl(0.06, 1.5, M.darkSteel(), -1.3, 0, -0.02, 8), cyl(0.06, 1.5, M.darkSteel(), 1.3, 0, -0.02, 8), face);
  g.rotation.y = Math.PI / 4;
  // The sign text follows the page language: the world calls this when it changes.
  g.userData.relabel = () => {
    faceMat.map?.dispose();
    faceMat.map = draw();
    faceMat.needsUpdate = true;
  };
  return shadow(g);
}
