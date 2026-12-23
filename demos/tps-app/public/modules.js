// Every page beyond the seven approved ones, and the saved numbers of the planning modules.
import * as money from './money.js';
import * as cash from './cash.js';
import * as cashplan from './cashplan.js';
import * as position from './position.js';
import * as balance from './balance.js';
import * as sheet from './sheet.js';
import * as lines from './lines.js';
import * as pnl from './pnl.js';
import * as kpi from './kpi.js';
import * as breakeven from './breakeven.js';
import * as plans from './plans.js';
import * as teams from './teams.js';
import * as strategy from './strategy.js';
import * as reports from './reports.js';
import * as insight from './insight.js';
import * as settings from './settings.js';

// Each module file may export any of these; they are merged here, so a new page never needs a change in this file.
//   EXTRA tabs added to the seven screens · MODULES pages with their own address · ACTIONS buttons · DIALOGS, OPEN pop-ups · IMPORTS, EXPORTS Excel
//   SAMPLE first numbers per part of state.x · READ checks a saved part · RANGE allowed numbers · EMPTY which numbers may be left empty · UI first view choices · BADGE red number in the left menu, slug -> (state) => count
const FILES = [money, cash, cashplan, position, balance, sheet, lines, pnl, kpi, breakeven, plans, teams, strategy, reports, insight, settings];
const all = (name) => Object.assign({}, ...FILES.map((f) => f[name] ?? {}));
export const EXTRA = all('EXTRA'), MODULES = all('MODULES'), ACTIONS = all('ACTIONS'), DIALOGS = all('DIALOGS'), OPEN = all('OPEN'), IMPORTS = all('IMPORTS'), EXPORTS = all('EXPORTS'), UI = all('UI'), BADGE = all('BADGE');
const SAMPLE = all('SAMPLE'), READ = all('READ'), RANGE = all('RANGE'), EMPTY = all('EMPTY');

/** View choices a fresh page starts with; never saved. */
export const firstUi = () => ({ months: Array(12).fill(true), view: 'both', side: 'plan', gran: 'q', metric: 'rev', du: 'dong', grp: 'all', mode: 'plan', kpi: 'k0', add: '', fa: 'ebit', fop: '/', fb: 'rev', del: '', sim: { p: 0, v: 0, f: 0 }, sc: 'plan', dep: 'kd', opsv: 'plan', lib: 'all', prj: '0', sup: 'buy', hk: '0', hd: 'all', al: 'all', rep: 'r1', blk: '', tpl: '', file: null, pick: {}, dlg: null, per: '50', label: 'all', ctx: 'now', ...structuredClone(UI) });
export const sample = () => ({ lev: plans.noLevers(), scn: plans.sampleScenarios(), long: plans.sampleLong(), ops: plans.sampleOps(), sup: teams.sampleSupply(), prj: teams.sampleProjects(), hr: strategy.sampleTeam(), rep: reports.sampleReports(), set: settings.sampleSettings(), say: Object.fromEntries(insight.PARTS.map(([k]) => [k, ''])), seen: {}, ...Object.fromEntries(Object.entries(SAMPLE).map(([k, f]) => [k, f()])) });
/** Allowed range of a number, from its address, such as ['lev', 'price']. */
export const rangeOf = (path) => { const [a, b, c] = path; return RANGE[a]?.(path) ?? (a === 'set' ? [0, 100] : a === 'lev' || a === 'scn' ? [-90, 200] : a === 'long' ? [-50, 100] : a === 'prj' ? [0, 2] : a === 'hr' ? [0, 1e9] : a === 'ops' && (c === 'conv' || c === 'mar') ? [0, 100] : [0, 1e6]); };
/** Only these may be left empty. */
export const mayBeEmpty = (path) => { const [a, b, , d] = path; return EMPTY[a]?.(path) ?? ((b === 'real' && (a === 'ops' || a === 'sup')) || (a === 'hr' && d === 'actual')); };

/** Saved numbers in the exact shape of the sample; anything missing, of the wrong type or out of range falls back to the sample. */
function fit(like, saved, path) {
  if (Array.isArray(like)) return like.map((v, i) => fit(v, saved?.[i], [...path, i]));
  if (like && typeof like === 'object') return Object.fromEntries(Object.entries(like).map(([k, v]) => [k, fit(v, saved?.[k], [...path, k])]));
  if (mayBeEmpty(path) && saved === null) return null;
  if (typeof like === 'boolean') return typeof saved === 'boolean' ? saved : like;
  const [lo, hi] = rangeOf(path);
  return Number.isFinite(saved) && saved >= lo && saved <= hi ? saved : like;
}
export function readExtra(saved) {
  const s = sample(), x = Object.fromEntries(Object.keys(s).filter((k) => !['scn', 'hr', 'rep', 'set', 'say', 'seen', ...Object.keys(READ)].includes(k)).map((k) => [k, fit(s[k], saved?.[k], [k])]));
  for (const [k, f] of Object.entries(READ)) x[k] = f(saved?.[k]);
  if (!READ.long && ![3, 5, 7, 10].includes(x.long.years)) x.long.years = 5;
  if (!READ.sup && ![90, 95, 99].includes(x.sup.level)) x.sup.level = 95;
  if (!READ.prj) x.prj.task = x.prj.task.map((t) => t.map(Math.round));
  if (!READ.lev && !x.lev.months.some(Boolean)) x.lev.months.fill(true);
  const seen = new Set();
  if (!READ.scn) x.scn = !Array.isArray(saved?.scn) ? s.scn : saved.scn.filter((v) => v && /^s\d{1,6}$/.test(v.id) && !seen.has(v.id) && seen.add(v.id)).slice(0, 8).map((v) => ({ id: v.id, name: String(v.name).slice(0, 60), ...fit(plans.noLevers(), v, ['scn']) }));
  x.hr = strategy.readTeam(saved?.hr);
  x.rep = reports.readReports(saved?.rep);
  x.set = settings.readSettings(saved?.set);
  x.say = Object.fromEntries(insight.PARTS.map(([k]) => [k, typeof saved?.say?.[k] === 'string' ? saved.say[k].slice(0, 600) : '']));
  x.seen = Object.fromEntries(Object.entries(saved?.seen ?? {}).filter(([k, v]) => /^[a-z]+(-\w+)?$/.test(k) && typeof v === 'string').slice(0, 100));
  return x;
}
