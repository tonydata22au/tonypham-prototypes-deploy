import * as THREE from 'three';
import { expect, it } from 'vitest';
import { PARKED_TRUCKS, RIDERS, ROUTES, SHOP_BIKES } from './layout';

const road = (points: Array<[number, number]>) => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);

/** Points over a vehicle standing on its road as the scene places it: centred at `u`, nose along the road. */
function footprint(curve: THREE.Curve<THREE.Vector3>, u: number, length: number, width: number) {
  const p = curve.getPointAt(u);
  const t = curve.getTangentAt(u);
  return steps(12).flatMap((a) =>
    steps(4).map((b) => ({ x: p.x + t.x * (a - 0.5) * length - t.z * (b - 0.5) * width, z: p.z + t.z * (a - 0.5) * length + t.x * (b - 0.5) * width })),
  );
}

// A truck is 2.2 wide and 6.52 long; a parked one stands nose toward +z.
it("keeps the batch's truck clear of the trucks parked at the depot", () => {
  const route = road(ROUTES.linehaul);
  const hits = steps(400).flatMap((u) => footprint(route, u, 6.52, 2.2)).filter((q) => PARKED_TRUCKS.some(([x, , z]) => Math.abs(q.x - x) < 1.1 && Math.abs(q.z - z) < 3.26));
  expect(hits.length).toBe(0);
});

// The van (4.2 x 2.2) waits at the end of its route, facing along the road; a bike is 1.62 x 0.52.
it('keeps riders and parked bikes clear of the van waiting at the store', () => {
  const [vx, vz] = ROUTES.van[ROUTES.van.length - 1];
  const inVan = (x: number, z: number, halfX: number, halfZ: number) => Math.abs(x - vx) < 2.1 + halfX && Math.abs(z - vz) < 1.1 + halfZ;
  const riding = RIDERS.filter((r) => steps(200).some((u) => footprint(road(r.path), u, 1.62, 0.52).some((q) => inVan(q.x, q.z, 0, 0))));
  expect({ riding: riding.length, parked: SHOP_BIKES.filter(([x, , z]) => inVan(x, z, 0.26, 0.81)) }).toEqual({ riding: 0, parked: [] });
});

it('keeps riders from riding through each other', () => {
  const riders = RIDERS.map((r) => ({ ...r, curve: road(r.path) }));
  let closest = Infinity;
  for (let sec = 0; sec < 600; sec += 0.2) {
    const at = riders.map((r) => r.curve.getPointAt((sec * r.speed + r.phase) % 1));
    at.forEach((a, i) => at.slice(i + 1).forEach((b) => (closest = Math.min(closest, a.distanceTo(b)))));
  }
  expect(closest).toBeGreaterThan(1.62);
});

// The filling hall's front corner (exterior.ts) reaches x = -5.72 and z = 26.9.
it('keeps riders out of the closed factory', () => {
  const hits = RIDERS.flatMap((r) => steps(400).flatMap((u) => footprint(road(r.path), u, 1.62, 0.52))).filter((q) => q.x > -22.28 && q.x < -5.72 && q.z > 14 && q.z < 26.9);
  expect(hits.length).toBe(0);
});
