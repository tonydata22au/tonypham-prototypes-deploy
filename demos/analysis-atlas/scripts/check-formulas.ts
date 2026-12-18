import { createRng } from '../src/lib/rng';
import { loadAll } from './lib/load-content';
import { katexErrors, missingSymbols, scopeIds, undeclaredConstants, fixedKeys } from './lib/tools';

const { details, checklist } = await loadAll();
const errors: string[] = [];
for (const id of scopeIds(process.argv.slice(2), checklist.methods)) {
  const d = details[id];
  if (!d) { errors.push(`${id}: no details`); continue; }
  const { latex, symbols, substituted } = d.formula;
  for (const e of katexErrors(latex)) errors.push(`${id}: formula.latex: ${e}`);
  for (const k of missingSymbols(latex, symbols)) errors.push(`${id}: symbol "${k}" has no \\sym{${k}} in the formula`);
  for (const c of undeclaredConstants(latex)) errors.push(`${id}: constant ${c} is not declared with \\fixed{key}{${c}}`);
  const declared = new Set((d.fixedConstants ?? []).map((c) => c.key));
  for (const k of fixedKeys(latex)) if (!declared.has(k)) errors.push(`${id}: \\fixed{${k}} has no fixedConstants entry "${k}"`);
  if (substituted) {
    const p = Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default]));
    try {
      for (const e of katexErrors(substituted(d.sandbox.compute(p, createRng(42)), p))) errors.push(`${id}: substituted: ${e}`);
    } catch (e) { errors.push(`${id}: substituted threw: ${(e as Error).message}`); }
  }
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('check:formulas OK');
