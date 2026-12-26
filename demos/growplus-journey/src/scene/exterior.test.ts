import * as THREE from 'three';
import { beforeAll, expect, it, vi } from 'vitest';
import { eventById, SCHEDULE } from '../data/fixture';
import { buildExteriors, openBuildings, type Building } from './exterior';

const at = (simSec: number, looking: string[] = []) => openBuildings(simSec, looking);
const shut = { factory: false, goods: false, depot: false, store: false };

// The textures are painted on a canvas. These tests only need the meshes, so every drawing call does nothing.
const brush = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
beforeAll(() => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => brush }) });
  vi.stubGlobal('Path2D', class {});
});

it('keeps every building closed until something happens inside', () => {
  expect(at(0)).toEqual(shut);
  expect(at(8)).toEqual(shut); // the truck is still on its way
  expect(at(50)).toEqual(shut); // the van is on the road
  expect(at(70)).toEqual(shut); // the shopper has left
});

it('opens the factory before the forklift comes out for the ingredients, and keeps it open until the batch leaves', () => {
  for (const sec of [9.9, 11, 15, 20, 26, 31, 33.4]) expect([sec, at(sec).factory]).toEqual([sec, true]);
  for (const sec of [33.5, 35, 37.2]) expect([sec, at(sec).goods]).toEqual([sec, true]);
  expect(at(36).factory).toBe(false);
});

it('opens the depot from the time the truck backs in until the loader is back inside', () => {
  for (const sec of [40.5, 41.3, 43, 46.1]) expect([sec, at(sec).depot]).toEqual([sec, true]);
  for (const sec of [39, 40.4, 46.2]) expect([sec, at(sec).depot]).toEqual([sec, false]);
});

it('opens the store from the delivery until the shopper walks out with the carton', () => {
  for (const sec of [52.4, 54, 58, 61.5, 62.5]) expect([sec, at(sec).store]).toEqual([sec, true]);
  for (const sec of [52.3, 62.6, 64]) expect([sec, at(sec).store]).toEqual([sec, false]);
});

it('opens the building that holds the machine or forklift the viewer looks at', () => {
  expect(at(0, ['uht-unit'])).toEqual({ ...shut, factory: true });
  expect(at(0, ['intake-forklift'])).toEqual({ ...shut, factory: true });
  expect(at(0, ['fg-warehouse'])).toEqual({ ...shut, goods: true });
  expect(at(0, ['goods-forklift'])).toEqual({ ...shut, goods: true });
  expect(at(0, ['rfid-dock-gate'])).toEqual({ ...shut, depot: true });
  expect(at(0, ['depot-forklift'])).toEqual({ ...shut, depot: true });
  expect(at(0, ['receiving-scanner'])).toEqual({ ...shut, store: true });
  expect(at(0, ['smart-shelf'])).toEqual({ ...shut, store: true });
  expect(at(0, ['delivery-van', 'powder-truck', 'milking-station'])).toEqual(shut);
});

it("opens the store for the shopper's carton and phone only while they are still inside", () => {
  expect(at(0, ['carton-qr'])).toEqual({ ...shut, store: true });
  expect(at(0, ['shopper-phone'])).toEqual({ ...shut, store: true });
  expect(at(64, ['carton-qr'])).toEqual(shut);
  expect(at(64, ['shopper-phone'])).toEqual(shut);
});

it('has each building open when the story saves a record for something inside it', () => {
  // The lab releases the batch after its pallet has left; the shopper scans after the carton has left the shop.
  const elsewhere = ['evt-fac-release-01', 'evt-consumer-scan-01', 'evt-consumer-view-01'];
  for (const { eventId, atSec } of SCHEDULE.filter((s) => !elsewhere.includes(s.eventId))) {
    const home = Object.entries(at(-1, [eventById(eventId)!.hotspotId])).filter(([, holds]) => holds);
    for (const [building] of home) expect([eventId, at(atSec)[building as Building]]).toEqual([eventId, true]);
  }
});

it('draws an opening building see-through on the way, then hides it, and closes it solid again', () => {
  const scene = new THREE.Scene();
  const { update } = buildExteriors(scene);
  const depot = scene.getObjectByName('depot')!;
  const materials: THREE.Material[] = [];
  depot.traverse((o) => void ((o as THREE.Mesh).isMesh && materials.push((o as THREE.Mesh).material as THREE.Material)));
  // Three reads `transparent` again only when a material's version moves. Without that the wall stays solid, then pops.
  let versions = materials.map((m) => m.version);
  update({ ...shut, depot: true }, 0.25);
  expect(materials.every((m, i) => m.transparent && m.opacity === 0.5 && m.version > versions[i])).toBe(true);
  update({ ...shut, depot: true }, 0.25);
  expect(depot.visible).toBe(false);
  versions = materials.map((m) => m.version);
  update(shut, 0.5);
  expect(depot.visible).toBe(true);
  expect(materials.every((m, i) => !m.transparent && m.opacity === 1 && m.version > versions[i])).toBe(true);
});
