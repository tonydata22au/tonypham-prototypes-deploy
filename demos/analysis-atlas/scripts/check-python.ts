import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadAll } from './lib/load-content';
import { classifySnippet, nonStdlibPackages, scopeIds } from './lib/tools';

const PY = new URL('../.venv/bin/python', import.meta.url).pathname;
const RUNNER = new URL('./py/snippet_runner.py', import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), 'atlas-py-'));
const { details, checklist } = await loadAll();
const errors: string[] = [];

for (const id of scopeIds(process.argv.slice(2), checklist.methods)) {
  const d = details[id];
  if (!d) { errors.push(`${id}: no details`); continue; }
  const { snippet, packages } = d.python;
  const file = join(dir, `${id}.py`);
  writeFileSync(file, snippet);
  const parse = spawnSync(PY, ['-I', RUNNER, file], { encoding: 'utf8' });
  if (parse.status !== 0) { errors.push(`${id}: does not parse: ${parse.stdout.trim() || parse.stderr.trim()}`); continue; }
  if (classifySnippet(snippet) === 'run') {
    const run = spawnSync(PY, ['-I', file], { encoding: 'utf8', timeout: 20_000, cwd: dir, env: { ...process.env, MPLBACKEND: 'Agg' } });
    if (run.error || run.status !== 0) errors.push(`${id}: run failed: ${run.error?.message ?? run.stderr.trim().split('\n').pop()}`);
    continue;
  }
  const needed = nonStdlibPackages(snippet);
  for (const pkg of needed) {
    if (!packages.includes(pkg)) errors.push(`${id}: import maps to "${pkg}" but python.packages lists ${JSON.stringify(packages)}`);
  }
  for (const pkg of new Set([...needed, ...packages])) {
    try {
      const r = await fetch(`https://pypi.org/pypi/${pkg}/json`, { signal: AbortSignal.timeout(15_000) });
      if (r.status !== 200) errors.push(`${id}: PyPI package "${pkg}" returned ${r.status}`);
    } catch (e) { errors.push(`${id}: PyPI lookup for "${pkg}" failed: ${(e as Error).message}`); }
  }
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('check:python OK');
