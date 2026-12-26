import type * as THREE from 'three';
import { expect, it } from 'vitest';
import { makeVehicle, seeThrough } from './models';

/** Every mesh of a vehicle: what it is made of, and whether it throws a shadow. */
function looks(v: THREE.Object3D) {
  const out: { material: THREE.Material; castShadow: boolean }[] = [];
  v.traverse((o) => {
    const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    if (m.isMesh) out.push({ material: m.material, castShadow: m.castShadow });
  });
  return out;
}
const clear = (v: THREE.Object3D) => looks(v).filter((m) => m.material.transparent && !m.castShadow).length;
const unchanged = (v: THREE.Object3D, before: ReturnType<typeof looks>) => looks(v).every((m, i) => m.material === before[i].material && m.castShadow === before[i].castShadow);

it('turns the sides of a chosen van to glass, and back to exactly what they were', () => {
  const van = makeVehicle('van');
  const before = looks(van);
  const clearBefore = clear(van);

  seeThrough(van, true);
  seeThrough(van, true); // choosing it again must not forget the solid sides
  expect(clear(van)).toBeGreaterThan(clearBefore + 3); // at least its two sides, roof and a door

  seeThrough(van, false);
  expect(unchanged(van, before)).toBe(true);
});

it('leaves a tanker as it is: it has no box body to look into', () => {
  const tanker = makeVehicle('tanker');
  const before = looks(tanker);
  seeThrough(tanker, true);
  expect(unchanged(tanker, before)).toBe(true);
});
