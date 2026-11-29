import { describe, expect, it } from 'vitest';
import { BATCH_ID, EVENTS, FARM_BATCH_ID, OTHER_BATCH_ID } from '../data/fixture';
import { canonicalJson, handleTwin, validateEvent, type EventStore } from './twinApi';

const memStore = (): EventStore & { map: Map<string, string> } => {
  const map = new Map<string, string>();
  return {
    map,
    get: async (k) => map.get(k) ?? null,
    put: async (k, v) => void map.set(k, v),
    values: async (p) => [...map].filter(([k]) => k.startsWith(p)).map(([, v]) => v),
  };
};

const batchEvents = EVENTS.filter((e) => e.batchId === BATCH_ID);
const uht = batchEvents.find((e) => e.type === 'uht_treated')!;
const post = (store: EventStore | null, body: unknown, batch = BATCH_ID) =>
  handleTwin('POST', batch, typeof body === 'string' ? body : JSON.stringify(body), store);
const get = (store: EventStore | null, batch = BATCH_ID) => handleTwin('GET', batch, null, store);
const bodyOf = (r: { body: unknown }) => r.body as Record<string, unknown>;

describe('GET /api/twin/:batchId', () => {
  it('returns a known batch with no events as an empty list', async () => {
    const r = await get(memStore());
    expect(r.status).toBe(200);
    expect(bodyOf(r)).toMatchObject({ batchId: BATCH_ID, simulated: true, count: 0, events: [] });
  });

  it('answers an unknown batch with the same 404 shape for reads and writes', async () => {
    for (const r of [await get(memStore(), 'NTF-0000-000'), await post(memStore(), uht, 'NTF-0000-000')]) {
      expect(r.status).toBe(404);
      expect(bodyOf(r)).toMatchObject({ error: 'unknown_batch', batchId: 'NTF-0000-000' });
    }
  });

  it('keeps the farm’s fresh-milk lot out of the batch cloud', async () => {
    expect((await get(memStore(), FARM_BATCH_ID)).status).toBe(404);
    expect((await get(memStore(), OTHER_BATCH_ID)).status).toBe(200);
  });

  it('returns events in recorded order whatever order they arrived in', async () => {
    const store = memStore();
    for (const e of [...batchEvents].reverse()) expect((await post(store, e)).status).toBe(201);
    const ids = (bodyOf(await get(store)).events as Array<{ eventId: string }>).map((e) => e.eventId);
    expect(ids).toEqual(batchEvents.map((e) => e.eventId));
  });
});

describe('POST /api/twin/:batchId', () => {
  it('accepts every fixture event of the batch', () => {
    for (const e of batchEvents) expect(validateEvent(e, BATCH_ID)).toEqual([]);
  });

  it('stores a new event once; an identical retry leaves one event', async () => {
    const store = memStore();
    const first = await post(store, uht);
    expect(first.status).toBe(201);
    expect(bodyOf(first)).toMatchObject({ status: 'created', event: { eventId: uht.eventId } });
    const retry = await post(store, uht);
    expect(retry.status).toBe(200);
    expect(bodyOf(retry).status).toBe('duplicate');
    expect(bodyOf(await get(store)).count).toBe(1);
  });

  it('treats the same content with keys in another order as the same event', async () => {
    const store = memStore();
    await post(store, uht);
    const shuffled = Object.fromEntries(Object.entries(uht).reverse());
    expect((await post(store, shuffled)).status).toBe(200);
  });

  it('rejects different content under an existing event ID and keeps the first record', async () => {
    const store = memStore();
    await post(store, uht);
    const r = await post(store, { ...uht, measurement: { ...uht.measurement!, value: 120 } });
    expect(r.status).toBe(409);
    expect(bodyOf(r)).toMatchObject({ error: 'conflict', eventId: uht.eventId });
    expect(store.map.get(`event:${BATCH_ID}:${uht.eventId}`)).toBe(canonicalJson(uht));
  });

  it('rejects malformed events with a reason for each problem', async () => {
    const store = memStore();
    const cases: Array<[unknown, number, string]> = [
      ['{not json', 400, 'invalid_json'],
      [[uht], 400, 'invalid_event'],
      [{ ...uht, batchId: OTHER_BATCH_ID }, 400, 'invalid_event'],
      [{ ...uht, stageId: 'store' }, 400, 'invalid_event'],
      [{ ...uht, recordedAt: 'yesterday' }, 400, 'invalid_event'],
      [{ ...uht, measurement: { value: 137, material: 'milk' } }, 400, 'invalid_event'],
      [{ ...uht, extra: 1 }, 400, 'invalid_event'],
      [{ ...uht, simulated: false }, 400, 'invalid_event'],
      [{ ...uht, note: 'x'.repeat(70 * 1024) }, 413, 'too_large'],
    ];
    for (const [body, status, error] of cases) {
      const r = await post(store, body);
      expect([r.status, bodyOf(r).error]).toEqual([status, error]);
    }
    const missing = await post(store, { eventId: 'evt-x-01', batchId: BATCH_ID });
    expect((bodyOf(missing).issues as string[]).length).toBeGreaterThanOrEqual(5);
    expect(store.map.size).toBe(0);
  });

  it('says clearly when storage is not bound, and refuses other methods', async () => {
    expect(bodyOf(await get(null)).error).toBe('storage_unavailable');
    expect((await handleTwin('DELETE', BATCH_ID, null, memStore())).status).toBe(405);
  });
});
