// Two modules that look after goods and projects: supply.js and projects.js. This file joins what they offer to modules.js.
import * as S from './supply.js';
import * as P from './projects.js';

export { sampleSupply, supply, spread, supplyFlow } from './supply.js';
export { sampleProjects, project, projectsOf } from './projects.js';
const both = (k) => ({ ...S[k], ...P[k] });
export const ACTIONS = both('ACTIONS'), DIALOGS = both('DIALOGS'), OPEN = both('OPEN'), IMPORTS = both('IMPORTS'), EXPORTS = both('EXPORTS'), RANGE = both('RANGE'), EMPTY = both('EMPTY'), UI = both('UI'), BADGE = both('BADGE');
export const SAMPLE = { sup: S.sampleSupply, prj: P.sampleProjects }, READ = { sup: S.readSupply, prj: P.readProjects };
export const MODULES = { 'cung-ung': S.page, 'du-an': P.page };
