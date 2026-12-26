import { describe, expect, it } from 'vitest';
import { atKeys, atMoves, polyline, pulse, resolveKeys, smooth } from './motion';

describe('keyframed machines', () => {
  const keys = resolveKeys({ x: 0, z: 0, h: 0, lift: 0 }, [{ t: 0 }, { t: 1, z: 4 }, { t: 2, lift: 1 }, { t: 3, z: 1 }, { t: 4, h: Math.PI }]);

  it('holds still before the first key and after the last', () => {
    expect(atKeys(keys, -5)).toMatchObject({ x: 0, z: 0, lift: 0, dist: 0 });
    expect(atKeys(keys, 9)).toMatchObject({ z: 1, lift: 1, h: Math.PI });
  });

  it('eases each segment: slow at both ends, halfway at the middle', () => {
    expect(atKeys(keys, 0.5).z).toBeCloseTo(2, 6);
    expect(atKeys(keys, 0.1).z).toBeLessThan(0.4 * 0.5);
    expect(atKeys(keys, 1.5)).toMatchObject({ z: 4, lift: 0.5 });
  });

  it('counts distance driven, negative while reversing, for wheel spin', () => {
    expect(atKeys(keys, 1).dist).toBeCloseTo(4, 6);
    expect(atKeys(keys, 3).dist).toBeCloseTo(4 - 3, 6); // facing +z, it backed up 3 m
    expect(atKeys(keys, 4).dist).toBeCloseTo(1, 6); // a pivot drives no distance
  });
});

describe('walking', () => {
  it('measures a route and rounds its corners', () => {
    const line = polyline([[0, 0], [0, 4], [4, 4]]);
    expect(line.length).toBeCloseTo(8, 6);
    expect(line.at(2).h).toBeCloseTo(0, 6); // along +z
    expect(line.at(6).h).toBeCloseTo(Math.PI / 2, 6); // along +x
    expect(line.at(4).h).toBeCloseTo(Math.PI / 4, 6); // halfway round the corner
  });

  it('walks routes in order, each starting where the last ended, and stands still between them', () => {
    const moves = [
      { t0: 1, t1: 3, path: [[0, 4]] as [number, number][] },
      { t0: 4, t1: 5, face: Math.PI },
      { t0: 6, t1: 8, path: [[2, 4]] as [number, number][] },
    ];
    const start = { x: 0, z: 0, h: 0 };
    expect(atMoves(start, moves, 0)).toMatchObject({ x: 0, z: 0, stride: 0 });
    const mid = atMoves(start, moves, 2);
    expect(mid.z).toBeCloseTo(2, 6);
    expect(mid.stride).toBe(1);
    expect(atMoves(start, moves, 3.5)).toMatchObject({ x: 0, z: 4, stride: 0 });
    expect(atMoves(start, moves, 5.5).h).toBeCloseTo(Math.PI, 6);
    expect(atMoves(start, moves, 9)).toMatchObject({ x: 2, z: 4, stride: 0 });
  });

  it('brings the legs together as a walk ends', () => {
    const moves = [{ t0: 0, t1: 1, path: [[0, 5]] as [number, number][] }];
    expect(atMoves({ x: 0, z: 0, h: 0 }, moves, 0.999).stride).toBeLessThan(0.02);
  });
});

describe('gestures', () => {
  it('reaches out and comes back', () => {
    expect(pulse(0, 1, -1)).toBe(0);
    expect(pulse(0, 1, 0.5)).toBe(1);
    expect(pulse(0, 1, 2)).toBe(0);
    expect(smooth(0, 1, 0.5)).toBeCloseTo(0.5, 6);
  });
});
