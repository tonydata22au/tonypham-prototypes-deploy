// Connects the page to the mock Connected Product Cloud (functions/api/twin/[batchId].ts).
// Without a cloud (Vite, a plain static host) the demo runs on its built-in records, as in Phase 1.
import { BATCH_ID, eventById } from './data/fixture';
import type { TraceEvent } from './data/types';
import { putRecord } from './data/twin';
import { msg } from './i18n';
import { appStore, type Msg } from './store';

type Fetch = typeof fetch;

export type ReadResult =
  | { kind: 'ok'; events: TraceEvent[] }
  | { kind: 'absent'; message: Msg }
  | { kind: 'error'; message: Msg };

export type SendResult =
  | { kind: 'saved' | 'duplicate'; event: TraceEvent }
  | { kind: 'rejected'; message: Msg }
  | { kind: 'error'; message: Msg };

const NO_ANSWER: Msg = { en: msg('The product cloud did not answer.') };
const httpError = (status: number): Msg => ({ en: msg('The product cloud answered with error {status}.'), vars: { status } });
/** The server's own message: shown as sent, in English unless a translation exists. */
const serverMsg = (json: Record<string, unknown> | null, status: number): Msg => (typeof json?.message === 'string' ? { en: json.message } : httpError(status));
const base = () => (typeof document === 'undefined' ? 'http://localhost/' : document.baseURI); // tests run without a page
const apiUrl = (batchId: string) => new URL(`api/twin/${encodeURIComponent(batchId)}`, base()).toString();
const jsonOf = async (res: Response): Promise<Record<string, unknown> | null> =>
  res.headers.get('content-type')?.includes('application/json') ? res.json().catch(() => null) : null;

/** Read one batch. `absent` means no product cloud answers here, so the demo keeps its built-in records. */
export async function readTwin(batchId = BATCH_ID, f: Fetch = fetch): Promise<ReadResult> {
  let res: Response;
  try {
    // Accepting HTML too lets a static host answer with its page (200) instead of a 404 that browsers log as an error.
    res = await f(apiUrl(batchId), { headers: { accept: 'application/json, text/html;q=0.1' }, cache: 'no-store' });
  } catch {
    return { kind: 'error', message: NO_ANSWER };
  }
  const json = await jsonOf(res);
  if (!json) {
    return res.ok || res.status === 404
      ? { kind: 'absent', message: { en: msg('No product cloud on this server.') } }
      : { kind: 'error', message: httpError(res.status) };
  }
  if (res.ok && Array.isArray(json.events)) return { kind: 'ok', events: json.events as TraceEvent[] };
  if (json.error === 'storage_unavailable') return { kind: 'absent', message: serverMsg(json, res.status) };
  return { kind: 'error', message: serverMsg(json, res.status) };
}

/** Send one event. A retry with the same event ID is safe: the cloud keeps one copy. */
export async function sendEvent(e: TraceEvent, f: Fetch = fetch): Promise<SendResult> {
  let res: Response;
  try {
    res = await f(apiUrl(e.batchId), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(e) });
  } catch {
    return { kind: 'error', message: NO_ANSWER };
  }
  const json = await jsonOf(res);
  if ((res.status === 201 || res.status === 200) && json?.event) return { kind: res.status === 201 ? 'saved' : 'duplicate', event: json.event as TraceEvent };
  if (res.status === 400 || res.status === 409) return { kind: 'rejected', message: serverMsg(json, res.status) };
  return { kind: 'error', message: httpError(res.status) };
}

const RETRY_MS = [2000, 4000, 8000, 15000];
let active: { retryNow(): void } | null = null;

/** The "Try again now" button: send the waiting records without waiting for the next automatic retry. */
export const retryCloud = () => active?.retryNow();

/**
 * Find out whether a product cloud answers, then keep it in step with the scene: each event the
 * scene produces is sent once, in order. A failure keeps the saved records on screen and retries.
 */
export function startCloud(store = appStore, f: Fetch = fetch) {
  const rejected = new Set<string>();
  let busy = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let failures = 0;

  const unsent = () => {
    const s = store.getState();
    return s.emitted.filter((id) => !s.released.includes(id) && !rejected.has(id));
  };
  const batchUnsent = () => unsent().filter((id) => eventById(id)?.batchId === BATCH_ID).length;

  const flush = async () => {
    if (busy || store.getState().source !== 'cloud') return;
    busy = true;
    try {
      for (;;) {
        const ids = unsent();
        // The farm's fresh-milk lot is context, not part of the batch, so it never goes to the batch cloud.
        const local = ids.filter((id) => eventById(id)?.batchId !== BATCH_ID);
        if (local.length) store.getState().confirm(local);
        const id = ids.find((x) => eventById(x)?.batchId === BATCH_ID);
        if (!id) return; // nothing to send; the status stays as the last answer left it
        const r = await sendEvent(eventById(id)!, f);
        if (r.kind === 'error') {
          const wait = RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)];
          store.getState().setCloud({ state: 'error', message: [r.message, { en: msg('Trying again automatically.') }], unsent: batchUnsent() });
          timer = setTimeout(retryNow, wait);
          return;
        }
        if (r.kind === 'rejected') {
          rejected.add(id);
          store.getState().setCloud({ state: 'error', message: [{ en: msg('The cloud refused event {id}.'), vars: { id } }, r.message], unsent: batchUnsent() });
          continue;
        }
        failures = 0;
        putRecord(r.event);
        store.getState().confirm([id]);
        store.getState().setCloud({ state: 'ok', message: r.kind === 'duplicate' ? [{ en: msg('Already saved: the cloud kept one copy.') }] : [], unsent: batchUnsent() });
      }
    } finally {
      busy = false;
    }
  };

  const retryNow = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    void (readOk ? flush() : read());
  };

  store.subscribe((s, prev) => {
    if (s.emitted === prev.emitted && s.released === prev.released) return;
    if (s.source === 'cloud' && s.cloud.state === 'error') s.setCloud({ unsent: batchUnsent() });
    if (!timer) void flush();
  });

  /** Read the batch: decides cloud or built-in records on load, and continues from what the cloud holds. */
  let readOk = false;
  const read = async () => {
    const r = await readTwin(BATCH_ID, f);
    const s = store.getState();
    if (r.kind === 'absent') return s.setSource('fixture', { state: 'local', message: [r.message], unsent: 0 });
    const cloud = r.kind === 'ok' ? { state: 'ok' as const, message: [], unsent: 0 } : { state: 'error' as const, message: [r.message, { en: msg('New records will still be sent.') }], unsent: batchUnsent() };
    if (s.source === 'cloud') s.setCloud(cloud);
    else s.setSource('cloud', cloud);
    if (r.kind === 'ok') {
      readOk = true;
      r.events.forEach(putRecord);
      store.getState().resume(r.events.map((e) => e.eventId));
    }
    void flush();
  };
  void read();

  active = { retryNow };
  return active;
}
