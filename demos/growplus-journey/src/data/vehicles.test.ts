import { describe, expect, it } from 'vitest';
import { EVENTS, SCHEDULE } from './fixture';
import { batchPlace, batchStage, VEHICLES, vehicleById, vehicleFacts, vehicleNow, vehicleStage, type VehicleId } from './vehicles';

const upTo = (sec: number) => SCHEDULE.filter((s) => s.atSec <= sec).map((s) => s.eventId);
const text = (id: VehicleId, sec: number) => JSON.stringify(vehicleFacts(id, upTo(sec)));

describe('what each vehicle is doing', () => {
  // One moment inside every phase, read off the motion in scene/story.ts.
  it.each<[VehicleId, number, string, string]>([
    ['powder-truck', -20, 'Waiting to leave', 'grey'],
    ['powder-truck', 5, 'Driving', 'blue'],
    ['powder-truck', 10.3, 'Being unloaded', 'amber'],
    ['powder-truck', 40, 'Parked at the factory', 'grey'],
    ['intake-forklift', 5, 'Waiting', 'grey'],
    ['intake-forklift', 11, 'Unloading the truck', 'amber'],
    ['intake-forklift', 13, 'Parked', 'grey'],
    ['farm-tanker', 1, 'Filling up at the farm', 'amber'],
    ['farm-tanker', 6, 'Driving', 'blue'],
    ['farm-tanker', 20, 'Left the map', 'grey'],
    ['goods-forklift', 20, 'Waiting', 'grey'],
    ['goods-forklift', 34, 'Storing the pallet', 'amber'],
    ['goods-forklift', 35, 'Waiting', 'grey'],
    ['goods-forklift', 36.5, 'Loading the truck', 'amber'],
    ['goods-forklift', 40, 'Parked', 'grey'],
    ['depot-truck', 30, 'Waiting', 'grey'],
    ['depot-truck', 36.5, 'Being loaded', 'amber'],
    ['depot-truck', 39, 'Driving', 'blue'],
    ['depot-truck', 40.8, 'Backing into the dock', 'amber'],
    ['depot-truck', 41.5, 'Being unloaded', 'amber'],
    ['depot-truck', 50, 'Parked at the depot', 'grey'],
    ['delivery-van', 40, 'Waiting at the depot', 'grey'],
    ['delivery-van', 44.9, 'Being loaded', 'amber'],
    ['delivery-van', 50, 'Driving', 'blue'],
    ['delivery-van', 54, 'Being unloaded', 'amber'],
    ['delivery-van', 60, 'Parked at the store', 'grey'],
  ])('%s at %s s: %s', (id, sec, activity, tone) => {
    expect(vehicleNow(id, sec, 0)).toMatchObject({ activity, tone });
  });

  it('keeps the depot forklift on the background clock, because it never serves this batch', () => {
    const at = (ambient: number) => vehicleNow('depot-forklift', 50, ambient).activity;
    expect([at(0.5), at(5), at(12.5), at(20), at(25), at(26 + 5)]).toEqual([
      'Waiting',
      'Moving other goods',
      'Waiting',
      'Moving other goods',
      'Waiting',
      'Moving other goods',
    ]);
  });

  it('counts a trip from 0 to 1, and shows no progress when the vehicle is not driving', () => {
    const van = (sec: number) => vehicleNow('delivery-van', sec, 0).progress;
    expect(van(45)).toBeCloseTo(0);
    expect(van(47)).toBeCloseTo(0.156, 3); // it pulls away slowly, so a quarter of the time is not a quarter of the road
    expect(van(49)).toBeCloseTo(0.5);
    expect(van(52.999)).toBeCloseTo(1, 2);
    expect(van(44)).toBeNull();
    expect(van(54)).toBeNull();
  });

  it('has the van driving from the moment its departure is recorded', () => {
    const { atSec } = SCHEDULE.find((s) => s.eventId === 'evt-dc-van-depart-01')!;
    expect(vehicleNow('delivery-van', atSec, 0).activity).toBe('Driving');
  });

  it('knows which site a vehicle is at: only a trip takes it to the next one', () => {
    const at = (id: VehicleId) => [0, 37, 39, 50, 53, 60].map((sec) => vehicleStage(id, sec));
    expect(at('depot-truck')).toEqual(['factory', 'factory', 'depot', 'depot', 'depot', 'depot']);
    expect(at('delivery-van')).toEqual(['depot', 'depot', 'depot', 'depot', 'store', 'store']);
    expect(new Set(at('farm-tanker'))).toEqual(new Set(['farm']));
  });

  it('takes the tanker off the map once it has driven out of view', () => {
    expect(vehicleNow('farm-tanker', 11.5, 0).onMap).toBe(true);
    expect(vehicleNow('farm-tanker', 11.6, 0).onMap).toBe(false);
    for (const v of VEHICLES.filter((x) => x.id !== 'farm-tanker')) expect(vehicleNow(v.id, 60, 0).onMap).toBe(true);
  });
});

describe('where the batch is', () => {
  it('moves from site to site in the order of the story', () => {
    expect([-20, 5, 34, 36.9, 37.6, 44, 50, 53, 60, 61.3, 90].map(batchStage)).toEqual(['factory', 'factory', 'factory', 'factory', 'depot', 'depot', 'depot', 'store', 'store', 'consumer', 'consumer']);
  });

  it('names one place for every part of the journey', () => {
    const at = (sec: number) => Object.values(batchPlace(sec))[0];
    expect([-20, 5, 11, 15, 20, 26, 30, 34, 39, 42, 50, 55, 60, 63, 90].map(at)).toEqual([
      'powder-truck',
      'powder-truck',
      'ingredient-warehouse',
      'ingredient-warehouse',
      'mixing-station',
      'uht-unit',
      'aseptic-filler',
      'fg-warehouse',
      'depot-truck',
      'rfid-dock-gate',
      'delivery-van',
      'receiving-scanner',
      'smart-shelf',
      'carton-qr',
      'carton-qr',
    ]);
  });

  it('agrees with the checkpoint of every record as it is saved', () => {
    // Two records are saved away from the goods: the quality release (a desk decision) and the phone page (the shopper's screen).
    const elsewhere = ['evt-fac-release-01', 'evt-consumer-view-01'];
    for (const { eventId, atSec } of SCHEDULE) {
      const e = EVENTS.find((x) => x.eventId === eventId)!;
      if (e.stageId === 'farm' || elsewhere.includes(eventId)) continue;
      expect([eventId, Object.values(batchPlace(atSec))[0]]).toEqual([eventId, e.hotspotId]);
    }
  });

  it('is on at most one vehicle at a time, and on the vehicle that batchPlace names', () => {
    const seen = new Set<VehicleId>();
    for (let sec = -30; sec < 70; sec += 0.05) {
      const holders = VEHICLES.filter((v) => vehicleNow(v.id, sec, sec).hasBatch).map((v) => v.id);
      expect(holders.length, `at ${sec.toFixed(2)} s`).toBeLessThanOrEqual(1);
      holders.forEach((id) => seen.add(id));
      const place = batchPlace(sec);
      if ('vehicle' in place) expect(holders, `at ${sec.toFixed(2)} s`).toEqual([place.vehicle]);
    }
    expect([...seen].sort()).toEqual(VEHICLES.filter((v) => v.inBatch).map((v) => v.id).sort());
  });
});

describe('what the records say about a vehicle', () => {
  it('shows the van and shipment IDs only once the departure is recorded', () => {
    expect(text('delivery-van', 44)).not.toMatch(/VAN-51D-1206|SHP-261025-031|27\.4/);
    expect(text('delivery-van', 45)).toMatch(/VAN-51D-1206/);
    expect(text('delivery-van', 45)).toMatch(/SHP-261025-031/);
    expect(text('delivery-van', 45)).not.toMatch(/27\.4/); // the cargo reading comes with the arrival
    expect(text('delivery-van', 53)).toMatch(/27\.4 °C/);
  });

  it('shows the pallet and the ingredient weight only once they are recorded', () => {
    expect(text('goods-forklift', 33)).not.toMatch(/PAL-/);
    expect(text('goods-forklift', 33.5)).toMatch(/PAL-889-0012/);
    expect(text('powder-truck', 11)).not.toMatch(/kg/);
    expect(text('powder-truck', 12)).toMatch(/1,012 kg/);
  });

  it('claims no record for the trip that has none, and says so', () => {
    expect(vehicleById('depot-truck').eventIds).toEqual([]);
    expect(vehicleById('depot-truck').note).toMatch(/No event records this trip/);
    expect(vehicleFacts('depot-truck', upTo(99))).toEqual(vehicleFacts('depot-truck', []));
  });

  it('points only at records that exist, and lists at most five facts', () => {
    for (const v of VEHICLES) {
      for (const id of v.eventIds) expect(EVENTS.some((e) => e.eventId === id), id).toBe(true);
      expect(vehicleFacts(v.id, upTo(99)).length, v.id).toBeLessThanOrEqual(5);
    }
  });
});
