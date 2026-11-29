// The mock Connected Product Cloud: read a batch's recorded events and accept new ones.
// Pure logic with a storage interface, so Vitest covers it and the Pages Function only wires it to KV.
import { BATCH_ID, HOTSPOTS, OTHER_BATCH_ID, PRODUCT } from '../data/fixture';
import { EVENT_TYPES, type TraceEvent } from '../data/types';

/** Batches the cloud knows. Any other ID reads as "unknown batch", never as an empty batch. */
export const KNOWN_BATCHES: readonly string[] = [BATCH_ID, OTHER_BATCH_ID];
export const MAX_BODY_BYTES = 64 * 1024;

/** Where events live: Cloudflare KV under `wrangler pages dev`, a Map in tests. */
export interface EventStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  /** Every stored value whose key starts with the prefix. */
  values(prefix: string): Promise<string[]>;
}

export interface ApiResult {
  status: number;
  body: unknown;
}

const FIELDS = new Set([
  'eventId', 'batchId', 'stageId', 'hotspotId', 'type', 'recordedAt', 'source',
  'measurement', 'quantities', 'dates', 'links', 'checks', 'series', 'note', 'simulated',
]);
const ISO_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isQty = (q: unknown) => isObj(q) && typeof q.value === 'number' && Number.isFinite(q.value) && typeof q.unit === 'string' && q.unit !== '';

/** Every reason the event is not a valid traceability record for this batch. Empty means valid. */
export function validateEvent(x: unknown, batchId: string): string[] {
  if (!isObj(x)) return ['The body must be one JSON object.'];
  const issues: string[] = [];
  for (const k of Object.keys(x)) if (!FIELDS.has(k)) issues.push(`${k}: not a field of a traceability event.`);
  if (typeof x.eventId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{2,79}$/.test(x.eventId))
    issues.push('eventId: use 3 to 80 letters, digits, dots, dashes or underscores.');
  if (x.batchId !== batchId) issues.push(`batchId: must be ${batchId}, the batch in the address.`);
  if (!(EVENT_TYPES as readonly unknown[]).includes(x.type)) issues.push('type: not a known event type.');
  const h = HOTSPOTS.find((s) => s.id === x.hotspotId);
  if (!h) issues.push('hotspotId: not a known checkpoint.');
  else if (x.stageId !== h.stageId) issues.push(`stageId: checkpoint ${h.id} belongs to stage ${h.stageId}.`);
  if (typeof x.recordedAt !== 'string' || !ISO_TIME.test(x.recordedAt) || Number.isNaN(Date.parse(x.recordedAt)))
    issues.push('recordedAt: use an ISO 8601 time with a time zone, such as 2026-10-22T09:30:00+07:00.');
  if (typeof x.source !== 'string' || !x.source.trim()) issues.push('source: name the device or system that recorded the event.');
  if (x.simulated !== true) issues.push('simulated: must be true in this demo.');
  if (x.measurement !== undefined && !(isQty(x.measurement) && typeof (x.measurement as Record<string, unknown>).material === 'string'))
    issues.push('measurement: needs a number, a unit and a material.');
  if (x.quantities !== undefined && !(isObj(x.quantities) && Object.values(x.quantities).every(isQty)))
    issues.push('quantities: every quantity needs a number and a unit.');
  for (const k of ['links', 'dates'] as const) if (x[k] !== undefined && !isObj(x[k])) issues.push(`${k}: must be an object.`);
  for (const k of ['checks', 'series'] as const) if (x[k] !== undefined && !Array.isArray(x[k])) issues.push(`${k}: must be a list.`);
  if (x.note !== undefined && typeof x.note !== 'string') issues.push('note: must be text.');
  return issues;
}

/** JSON with object keys sorted, so the same event always has the same text whatever order its keys arrive in. */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  if (isObj(v))
    return `{${Object.keys(v)
      .filter((k) => v[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(v[k])}`)
      .join(',')}}`;
  return JSON.stringify(v);
}

const keyOf = (batchId: string, eventId: string) => `event:${batchId}:${eventId}`;

export async function handleTwin(method: string, batchId: string, body: string | null, store: EventStore | null): Promise<ApiResult> {
  if (method !== 'GET' && method !== 'POST')
    return { status: 405, body: { error: 'method_not_allowed', message: 'Use GET to read a batch or POST to add an event.' } };
  if (!KNOWN_BATCHES.includes(batchId))
    return { status: 404, body: { error: 'unknown_batch', batchId, message: `The product cloud has no batch called ${batchId}.` } };
  if (!store)
    return { status: 503, body: { error: 'storage_unavailable', message: 'The product cloud has no storage binding called TWIN.' } };

  if (method === 'GET') {
    const events = (await store.values(`event:${batchId}:`))
      .map((v) => JSON.parse(v) as TraceEvent)
      .sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt) || a.eventId.localeCompare(b.eventId));
    return { status: 200, body: { batchId, product: PRODUCT.name, simulated: true, count: events.length, events } };
  }

  if (body === null || new TextEncoder().encode(body).length > MAX_BODY_BYTES)
    return { status: 413, body: { error: 'too_large', message: `Send one event of at most ${MAX_BODY_BYTES / 1024} KB.` } };
  let event: unknown;
  try {
    event = JSON.parse(body);
  } catch {
    return { status: 400, body: { error: 'invalid_json', message: 'The body is not valid JSON.' } };
  }
  const issues = validateEvent(event, batchId);
  if (issues.length) return { status: 400, body: { error: 'invalid_event', message: 'The event was rejected.', issues } };

  const e = event as TraceEvent;
  const text = canonicalJson(e);
  const key = keyOf(batchId, e.eventId);
  const existing = await store.get(key);
  // A retry with the same event ID and content leaves one record; different content under that ID is a conflict.
  if (existing === text) return { status: 200, body: { status: 'duplicate', event: JSON.parse(existing) } };
  if (existing !== null)
    return {
      status: 409,
      body: { error: 'conflict', eventId: e.eventId, message: `Event ${e.eventId} already exists with different content. Use a new event ID for a new record.` },
    };
  await store.put(key, text);
  return { status: 201, body: { status: 'created', event: JSON.parse(text) } };
}
