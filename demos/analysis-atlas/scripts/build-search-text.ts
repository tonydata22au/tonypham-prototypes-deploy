// Writes src/content/search-text.json: per-method search words taken from the lazy detail chunks, so search can
// use them without loading those chunks. Re-run (npm run build:search-text) after editing method details.
import { writeFileSync } from 'node:fs';
import { deepText } from '../src/lib/search/deep-text';
import { loadAll } from './lib/load-content';

const { details } = await loadAll();
const out = Object.fromEntries(Object.keys(details).sort().map((id) => [id, deepText(details[id])]));
writeFileSync(new URL('../src/content/search-text.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(`search-text.json: ${Object.keys(out).length} methods`);
