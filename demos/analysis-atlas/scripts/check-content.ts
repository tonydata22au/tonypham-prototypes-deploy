import { validateDetails, validatePacks, validatePlaybooks, validateSchema } from '../src/content/validate';
import { PLAYBOOKS } from '../src/content/playbooks';
import { SAMPLE_FILES } from '../src/content/samples';
import { loadAll } from './lib/load-content';
import { scopeIds } from './lib/tools';

const args = process.argv.slice(2);
const { packs, details, checklist, snapshot } = await loadAll();
const ids = scopeIds(args, checklist.methods);
const scoped = checklist.methods.filter((m) => ids.includes(m.id));
const errors = [
  ...validatePacks(packs, checklist),
  ...validateDetails(packs, details, snapshot, { full: args.includes('--full') }, { ...checklist, methods: scoped }),
  ...validateSchema(packs, details, scoped),
  // Playbooks cover the whole checklist, so they run only when no scope flag narrows the check.
  ...(!['--batch', '--only', '--question'].some((f) => args.includes(f)) ? validatePlaybooks(PLAYBOOKS, checklist, SAMPLE_FILES) : []),
];
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('check:content OK');
