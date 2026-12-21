import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { loadAll } from './lib/load-content';
import { snapshotEntry } from './lib/tools';

const { details, snapshot } = await loadAll();
const used = [...new Set(Object.values(details).flatMap((d) => d.repos.map((r) => r.fullName)))].sort();
const repos: typeof snapshot.repos = {};
const failed: string[] = [];
for (const name of used) {
  try {
    repos[name] = snapshotEntry(JSON.parse(execFileSync('gh', ['api', `repos/${name}`], { encoding: 'utf8' })));
  } catch {
    failed.push(name);
    if (snapshot.repos[name]) repos[name] = snapshot.repos[name]; // keep an entry that is still in use
  }
}
const out = { checkedAt: new Date().toISOString().slice(0, 10), repos };
writeFileSync(new URL('../src/content/repos.snapshot.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log(`snapshot:repos wrote ${used.length - failed.length}/${used.length} repos`);
if (failed.length) { console.error(`gh api failed for: ${failed.join(', ')}`); process.exit(1); }
