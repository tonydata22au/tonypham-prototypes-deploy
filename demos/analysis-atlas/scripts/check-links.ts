import { loadAll } from './lib/load-content';
import { chunk, passesLink, scopeIds, withNetworkRetry } from './lib/tools';

const UA = 'AnalysisAtlasLinkCheck/1.0';

// Some academic servers drop connections under a burst of requests; a network error (not an HTTP status) is retried after 5 s and 15 s.
const NETWORK_RETRY_MS = [5_000, 15_000];

async function status(url: string, method: 'HEAD' | 'GET'): Promise<number> {
  return withNetworkRetry(() => statusOnce(url, method), NETWORK_RETRY_MS);
}

async function statusOnce(url: string, method: 'HEAD' | 'GET'): Promise<number> {
  const r = await fetch(url, { method, redirect: 'follow', headers: { 'User-Agent': UA, Accept: 'text/html,*/*;q=0.8' }, signal: AbortSignal.timeout(15_000) });
  await r.body?.cancel();
  return r.status;
}

async function check(url: string): Promise<string | null> {
  let last = 'no response';
  for (let attempt = 0; attempt < 2; attempt++) { // one retry
    try {
      let s = await status(url, 'HEAD');
      if ([400, 403, 404, 405].includes(s)) s = await status(url, 'GET');
      if (passesLink(s, url)) return null;
      last = `HTTP ${s}`;
    } catch (e) { last = (e as Error).message; }
  }
  return last;
}

const { details, checklist, snapshot } = await loadAll();
const urls = new Map<string, string>(); // url -> who uses it
for (const id of scopeIds(process.argv.slice(2), checklist.methods)) {
  const d = details[id];
  if (!d) continue;
  for (const ex of d.realWorldExamples) if (ex.kind === 'case') urls.set(ex.sourceUrl, id);
  if (d.keyPaper) urls.set(d.keyPaper.url, id);
  for (const r of d.repos) { const u = snapshot.repos[r.fullName]?.url; if (u) urls.set(u, id); }
}
const errors: string[] = [];
for (const batch of chunk([...urls], 6)) { // concurrency 6
  const res = await Promise.all(batch.map(async ([u, id]) => [u, id, await check(u)] as const));
  for (const [u, id, err] of res) if (err) errors.push(`${id}: ${u} -> ${err}`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`check:links OK (${urls.size} urls)`);
