import { describe, expect, it } from 'vitest';
import { handleTwin, type EventStore } from './api/twinApi';
import { startCloud } from './cloud';
import { BATCH_ID, SEEDED_EVENT_IDS } from './data/fixture';
import { makeStore } from './store';

/** A fetch that runs the real API handler against memory, and can be switched off to simulate an outage. */
function fakeCloud() {
  const map = new Map<string, string>();
  const store: EventStore = {
    get: async (k) => map.get(k) ?? null,
    put: async (k, v) => void map.set(k, v),
    values: async (p) => [...map].filter(([k]) => k.startsWith(p)).map(([, v]) => v),
  };
  const calls: string[] = [];
  const state = { down: false };
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    calls.push(method);
    if (state.down) throw new TypeError('Failed to fetch');
    const batchId = decodeURIComponent(url.pathname.split('/').pop()!);
    const r = await handleTwin(method, batchId, (init?.body as string) ?? null, store);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return { f, map, calls, state, count: () => [...map.keys()].filter((k) => k.startsWith(`event:${BATCH_ID}:`)).length };
}

const settle = () => new Promise((r) => setTimeout(r, 0));
const until = async (ok: () => boolean) => {
  for (let i = 0; i < 200 && !ok(); i++) await settle();
  expect(ok()).toBe(true);
};
const run = (s: ReturnType<typeof makeStore>, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.1) s.getState().tick(0.1);
};

describe('product cloud sync', () => {
  it('shows a record only after the cloud saves it, and sends each event once', async () => {
    const cloud = fakeCloud();
    const s = makeStore(false, 'pending');
    startCloud(s, cloud.f);
    await until(() => s.getState().source === 'cloud');
    run(s, 16); // intake at 12 s, lab test at 15 s
    expect(s.getState().emitted).toHaveLength(SEEDED_EVENT_IDS.length + 2);
    await until(() => s.getState().released.length === SEEDED_EVENT_IDS.length + 2);
    expect(cloud.count()).toBe(2);
    expect(s.getState().cloud.state).toBe('ok');
  });

  it('keeps saved records on screen when a request fails, then retries without duplicates', async () => {
    const cloud = fakeCloud();
    const s = makeStore(false, 'pending');
    const sync = startCloud(s, cloud.f);
    await until(() => s.getState().source === 'cloud');
    run(s, 13);
    await until(() => s.getState().released.length === SEEDED_EVENT_IDS.length + 1);
    cloud.state.down = true;
    run(s, 7); // lab test and blend happen while the cloud is down
    await until(() => s.getState().cloud.state === 'error');
    expect(s.getState().released).toHaveLength(SEEDED_EVENT_IDS.length + 1);
    expect(s.getState().cloud.unsent).toBe(2);
    cloud.state.down = false;
    sync.retryNow();
    await until(() => s.getState().released.length === SEEDED_EVENT_IDS.length + 3);
    expect(cloud.count()).toBe(3);
    expect(s.getState().cloud).toMatchObject({ state: 'ok', unsent: 0 });
  });

  it('continues from the records the cloud already holds after a reload', async () => {
    const cloud = fakeCloud();
    const first = makeStore(false, 'pending');
    startCloud(first, cloud.f);
    await until(() => first.getState().source === 'cloud');
    run(first, 25);
    await until(() => cloud.count() === 4);
    const reloaded = makeStore(false, 'pending');
    startCloud(reloaded, cloud.f);
    await until(() => reloaded.getState().released.length === SEEDED_EVENT_IDS.length + 4);
    expect(reloaded.getState().simSec).toBe(24);
  });

  it('replays by sending the same events again; the cloud keeps one copy of each', async () => {
    const cloud = fakeCloud();
    const s = makeStore(false, 'pending');
    startCloud(s, cloud.f);
    await until(() => s.getState().source === 'cloud');
    run(s, 16);
    await until(() => cloud.count() === 2);
    s.getState().replay();
    run(s, 16);
    await until(() => s.getState().released.length === SEEDED_EVENT_IDS.length + 2);
    expect(cloud.count()).toBe(2);
    expect(cloud.calls.filter((m) => m === 'POST')).toHaveLength(4);
  });

  it('falls back to the built-in records when no cloud answers', async () => {
    const s = makeStore(false, 'pending');
    const noCloud = (async () => new Response('<!doctype html>', { status: 404, headers: { 'content-type': 'text/html' } })) as typeof fetch;
    startCloud(s, noCloud);
    await until(() => s.getState().source === 'fixture');
    run(s, 13);
    expect(s.getState().released).toEqual(s.getState().emitted);
    expect(s.getState().cloud.state).toBe('local');
  });
});

describe('product cloud read failure', () => {
  it('shows a failed read on load, keeps it until a retry succeeds, then continues from the cloud', async () => {
    const cloud = fakeCloud();
    const seed = makeStore(false, 'pending');
    startCloud(seed, cloud.f);
    await until(() => seed.getState().source === 'cloud');
    run(seed, 13);
    await until(() => cloud.count() === 1);
    cloud.state.down = true;
    const s = makeStore(false, 'pending');
    const sync = startCloud(s, cloud.f);
    await until(() => s.getState().cloud.state === 'error');
    await settle();
    expect(s.getState().cloud.state).toBe('error');
    cloud.state.down = false;
    sync.retryNow();
    await until(() => s.getState().cloud.state === 'ok' && s.getState().released.includes('evt-fac-intake-01'));
  });
});
