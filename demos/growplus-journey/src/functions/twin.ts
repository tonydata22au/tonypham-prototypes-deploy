// Pages Function source for the mock Connected Product Cloud: GET and POST /api/twin/:batchId.
// Deployed as functions/api/twin/[batchId].js, built by `npm run build:functions`.
// The rules live in src/api/twinApi.ts; this file only connects them to the KV binding TWIN.
import { handleTwin, type EventStore } from '../api/twinApi';

/** The parts of Cloudflare KV this function uses. */
interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  list(options: { prefix: string; cursor?: string }): Promise<{ keys: Array<{ name: string }>; list_complete: boolean; cursor?: string }>;
}

interface Context {
  request: Request;
  params: { batchId?: string | string[] };
  env: { TWIN?: KV };
}

const kvStore = (kv: KV): EventStore => ({
  get: (k) => kv.get(k),
  put: (k, v) => kv.put(k, v),
  async values(prefix) {
    const names: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await kv.list({ prefix, cursor });
      names.push(...page.keys.map((k) => k.name));
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
    const values = await Promise.all(names.map((n) => kv.get(n)));
    return values.filter((v): v is string => v !== null);
  },
});

export async function onRequest({ request, params, env }: Context): Promise<Response> {
  const batchId = String(params.batchId ?? '');
  const body = request.method === 'POST' ? await request.text() : null;
  const { status, body: json } = await handleTwin(request.method, batchId, body, env.TWIN ? kvStore(env.TWIN) : null);
  const headers: Record<string, string> = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
  if (status === 405) headers.allow = 'GET, POST';
  return new Response(JSON.stringify(json), { status, headers });
}
