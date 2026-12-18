import { spawnSync } from 'node:child_process';
import { parseBatchArgs } from './lib/tools';

const { batch, only } = parseBatchArgs(process.argv.slice(2));
const scope = ['--batch', batch, ...(only ? ['--only', only.join(',')] : [])];
const tsx = (name: string, extra: string[]) => ['npx', ['tsx', `scripts/${name}.ts`, ...extra]] as const;
const steps: [string, readonly [string, readonly string[]]][] = [
  ['content', tsx('check-content', [...scope, '--full'])],
  ['formulas', tsx('check-formulas', scope)],
  ['python', tsx('check-python', scope)],
  ['links', tsx('check-links', scope)],
  ['sandbox', ['npx', ['vitest', 'run', 'tests/stats', 'tests/sandbox', 'tests/search']]],
];
const failures: string[] = [];
for (const [name, [cmd, args]] of steps) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.status !== 0) failures.push(`FAIL ${name}:\n${(r.stderr || r.stdout).trim()}`);
}
if (failures.length) { console.error(failures.join('\n\n')); process.exit(1); }
console.log(`PASS ${batch}: content, formulas, python, links, sandbox`);
