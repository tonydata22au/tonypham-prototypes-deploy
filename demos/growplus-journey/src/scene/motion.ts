// Motion for the scene's people, forklifts and trucks. Time goes in, a pose comes out, so every frame is a pure
// function of batch time: seeking, 2× and the walkthrough all show the same thing, and nothing drifts.

export type XZ = [number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** 0 before `a`, 1 after `b`, easing in and out between: machines and people start and stop gently. */
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Shortest turn from angle `a` to `b`, in radians. */
export const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** Heading that faces along (dx, dz): 0 faces +z, π/2 faces +x (the models face +z). */
export const headingOf = (dx: number, dz: number) => Math.atan2(dx, dz);

export interface Key {
  t: number;
  x: number;
  z: number;
  /** Heading; keep it continuous (no wrapping), so a pivot turns the way it is written. */
  h: number;
  /** Fork height above the forks' lowest point (forklifts), or any extra channel. */
  lift: number;
}

/** Fill channels a key leaves out from the key before it, so a script lists only what changes. */
export function resolveKeys(start: Omit<Key, 't'>, keys: Array<Partial<Key> & { t: number }>): Key[] {
  const out: Key[] = [];
  let prev: Omit<Key, 't'> = start;
  for (const k of keys) {
    const r = { ...prev, ...k } as Key;
    out.push(r);
    prev = r;
  }
  return out;
}

/**
 * Where a keyframed machine is at time `t`. Each segment eases in and out, so it drives in straight lines,
 * pivots in place and lifts smoothly. `dist` is the signed distance driven so far (negative while
 * reversing), for wheel spin.
 */
export function atKeys(keys: Key[], t: number): Omit<Key, 't'> & { dist: number } {
  let dist = 0;
  const signOf = (a: Key, b: Key) => (Math.sin(a.h) * (b.x - a.x) + Math.cos(a.h) * (b.z - a.z) >= 0 ? 1 : -1);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (t < b.t) {
      const f = t <= a.t ? 0 : smooth(a.t, b.t, t);
      return { x: lerp(a.x, b.x, f), z: lerp(a.z, b.z, f), h: lerp(a.h, b.h, f), lift: lerp(a.lift, b.lift, f), dist: dist + signOf(a, b) * len * f };
    }
    dist += signOf(a, b) * len;
  }
  const last = keys[keys.length - 1];
  return { x: last.x, z: last.z, h: last.h, lift: last.lift, dist };
}

/** A walking route: arc-length position with headings that round each corner, so people turn as they walk. */
export function polyline(points: XZ[], round = 0.35) {
  const segs: Array<{ a: XZ; len: number; h: number; s0: number }> = [];
  let s0 = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) continue;
    segs.push({ a: points[i], len, h: headingOf(bx - ax, bz - az), s0 });
    s0 += len;
  }
  const length = s0;
  return {
    length,
    at(s: number): { x: number; z: number; h: number } {
      if (!segs.length) return { x: points[0][0], z: points[0][1], h: 0 };
      const d = Math.max(0, Math.min(length, s));
      let i = segs.findIndex((g) => d <= g.s0 + g.len);
      if (i < 0) i = segs.length - 1;
      const g = segs[i];
      const u = (d - g.s0) / g.len;
      const x = g.a[0] + Math.sin(g.h) * g.len * u;
      const z = g.a[1] + Math.cos(g.h) * g.len * u;
      let h = g.h;
      const r = Math.min(round, g.len / 2);
      const next = segs[i + 1];
      const prev = segs[i - 1];
      if (next && d > g.s0 + g.len - r) h = g.h + turn(g.h, next.h) * 0.5 * ((d - (g.s0 + g.len - r)) / r);
      else if (prev && d < g.s0 + r) h = g.h - turn(prev.h, g.h) * 0.5 * (1 - (d - g.s0) / r);
      return { x, z, h };
    },
  };
}

/** One part of a person's day: walk a route, or turn to face a direction, between two times. */
export type Move = { t0: number; t1: number; path: XZ[] } | { t0: number; t1: number; face: number };

export interface Gait {
  x: number;
  z: number;
  h: number;
  /** Metres walked on the current route: drives the stride, so feet do not slide at any speed. */
  dist: number;
  /** 0 standing, 1 mid-stride; it fades at each end so legs come together when a walk stops. */
  stride: number;
}

/** Where a person following `moves` is at time `t`. Routes start wherever the previous move ended. */
export function atMoves(start: { x: number; z: number; h: number }, moves: Move[], t: number): Gait {
  let { x, z, h } = start;
  for (const m of moves) {
    if (t < m.t0) break;
    if ('path' in m) {
      const line = polyline([[x, z], ...m.path]);
      const u = smooth(m.t0, m.t1, t);
      const p = line.at(line.length * u);
      if (t < m.t1) {
        const k = clamp01((t - m.t0) / (m.t1 - m.t0));
        return { x: p.x, z: p.z, h: p.h, dist: line.length * u, stride: Math.min(1, k / 0.12, (1 - k) / 0.12) };
      }
      [x, z, h] = [p.x, p.z, line.length > 1e-6 ? p.h : h];
    } else {
      if (t < m.t1) return { x, z, h: h + turn(h, m.face) * smooth(m.t0, m.t1, t), dist: 0, stride: 0 };
      h = h + turn(h, m.face);
    }
  }
  return { x, z, h, dist: 0, stride: 0 };
}

/** 0 → 1 → 0 over [a, b]: rises in the first `edge` share and falls in the last, for reach-and-return gestures. */
export const pulse = (a: number, b: number, x: number, edge = 0.3) => {
  const e = (b - a) * edge;
  return Math.min(smooth(a, a + e, x), 1 - smooth(b - e, b, x));
};
