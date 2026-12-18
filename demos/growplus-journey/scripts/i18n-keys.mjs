// Lists English strings with no Vietnamese translation yet: node scripts/i18n-keys.mjs [out.json] [--prune]
// --prune removes translations whose English text the page no longer shows.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createJiti } from 'jiti';

const root = new URL('..', import.meta.url).pathname;
const jiti = createJiti(import.meta.url);
const { dataKeys, literalKeys } = await jiti.import(join(root, 'src/i18n/keys.ts'));
const vi = JSON.parse(readFileSync(join(root, 'src/i18n/vi.json'), 'utf8'));
const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));
const keys = new Set(dataKeys());
for (const f of files(join(root, 'src'))) if (/\.(tsx?|ts)$/.test(f) && !f.endsWith('.test.ts')) literalKeys(readFileSync(f, 'utf8')).forEach((k) => keys.add(k));
const missing = [...keys].filter((k) => !(k in vi));
const unused = Object.keys(vi).filter((k) => !keys.has(k));
console.log(`${keys.size} strings, ${missing.length} without Vietnamese, ${unused.length} unused translations`);
const out = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (out) writeFileSync(out, JSON.stringify(missing, null, 1));
if (process.argv.includes('--prune') && unused.length) {
  for (const k of unused) delete vi[k];
  writeFileSync(join(root, 'src/i18n/vi.json'), JSON.stringify(vi, null, 1) + '\n');
  console.log(`pruned ${unused.length}`);
}
