// Planning modules that follow the live plan: assumptions and scenarios, the multi-year plan and department operations.
import * as scenario from './scenario.js';
import * as longterm from './longterm.js';
import * as ops from './ops.js';
export { noLevers, sampleScenarios, assume, toPlan, versions } from './scenario.js';
export { longPlan, sampleLong } from './longterm.js';
export { DEPTS, operate, sampleOps } from './ops.js';

const all = (name) => Object.assign({}, ...[scenario, longterm, ops].map((p) => p[name] ?? {}));
export const EXTRA = all('EXTRA'), MODULES = all('MODULES'), ACTIONS = all('ACTIONS'), DIALOGS = all('DIALOGS'), OPEN = all('OPEN'), IMPORTS = all('IMPORTS'), EXPORTS = all('EXPORTS'), READ = all('READ'), RANGE = all('RANGE'), EMPTY = all('EMPTY'), UI = all('UI');
