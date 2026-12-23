import test from 'node:test';
import assert from 'node:assert/strict';
import { start, compute, actuals, sampleActuals, setTax, editMany, LINES } from '../public/model.js';
import { analysis, typedCell, readFile, fromFile, EXPORTS, ACTIONS as SHEET, sheet } from '../public/sheet.js';
import { ACTIONS, SAMPLE, READ, samplePlans } from '../public/pnl.js';
import { budgetParts } from '../public/common.js';
import { firstUi } from '../public/modules.js';

const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`), sum = (v) => v.reduce((a, b) => a + (b ?? 0), 0);
const fresh = () => ({ ...start(), real: sampleActuals(), closed: 8, plans: samplePlans(), approved: [{ id: 'goc', from: 0, at: '' }], trail: [], x: { pl: SAMPLE.pl() } });
const ctx = (state, dlg = null, more = {}) => ({ state, ui: { dlg }, m: compute(state), st: { ...state, a: actuals(state.real) }, stamp: () => 'now', nextId: (c, l) => c + (l.length + 1), sure: () => true, open() {}, change: (n) => Object.assign(state, n), ...more });

test('sample year keeps its three key figures', () => { const m = compute(start()); near(m.rev, 208.5, 1e-3); near(m.profit, 10.55, 1e-3); near(m.breakEven, 166.7, 0.05); });
test('analysis rows: signs, parts of OPEX, and the rest row closes on the profit above it', () => {
  const m = compute(start()), a = { id: 'n1', under: 'gross', parts: [['r1', 1], ['c1', -1]] }, b = { id: 'n2', under: 'gross', parts: [['sell', 1]] }, rest = { id: 'n3', under: 'gross', rest: true, parts: [] }, all = [a, b, rest];
  near(analysis(a, all, m.rows, m.t)[0], m.rows.r1[0] - m.rows.c1[0]); near(analysis(b, all, m.rows, m.t)[2], sum(['o1', 'o2', 'o4', 'o8'].map((k) => m.rows[k][2])));
  near(sum(all.map((r) => analysis(r, all, m.rows, m.t)[5])), m.t.gross[5]);
});
test('typed cell: percent of revenue for costs only', () => {
  const s = fresh(), rev = compute(s).t.rev[3];
  near(typedCell(s, 'pl', 'o1', 3, '7%'), rev * 0.07); assert.equal(typedCell(s, 'pl', 'r1', 3, '7%'), null); assert.equal(typedCell(s, 'pl', 'o1', 3, '7'), null);
  s.x.pl.pct.o1 = 'p'; near(typedCell(s, 'pl', 'o1', 3, '7'), rev * 0.07); near(typedCell(s, 'pl', 'o1', 3, '350 tr'), 0.35); assert.equal(typedCell(s, 'pl', 'o1', 3, '-5%'), null);
});
test('tax rate: checked, saved and undone', () => {
  const s = fresh(), before = compute(s).profit; let c = ctx(s, { tax: '60' }); SHEET.pltax(s.x, '', c); assert.ok(c.ui.dlg.err); assert.equal(s.x.pl.tax, 20);
  c = ctx(s, { tax: '15%' }); SHEET.pltax(s.x, '', c); assert.equal(s.x.pl.tax, 15); assert.ok(compute(s).profit > before); setTax(0.2); near(compute(s).profit, before);
});
test('import: the exported file changes nothing; merge, overwrite, months and unknown rows', () => {
  const s = fresh(), m = compute(s), book = EXPORTS.pnl({}, {}, false, { m }).tables[0], file = [book.head, ...book.rows];
  const same = readFile(file, 'pnl', 0); assert.equal(same.year, 2027); assert.deepEqual([same.bad.length, same.strange.length], [0, 0]); assert.equal(fromFile(same, m.rows).n.change, 0);
  const row = (code, g, name, v) => [code, g, name, '', ...Array(12).fill(v)], d = readFile([book.head, row('o1', 'Chi phí hoạt động', 'x', 1e9), row('', 'Doanh thu', 'Cho thuê kho', 2e8), row('o2', '', '', -5)], 'pnl', 0);
  assert.deepEqual([d.rows.length, d.strange.length, d.bad.length], [1, 1, 1]); assert.equal(d['to-0'], 'new'); d['to-0'] = 'r6';
  d.mon[0] = false; let r = fromFile(d, m.rows); near(r.lists.o1[0], m.rows.o1[0]); near(r.lists.o1[1], 1); near(r.lists.r6[1], 0.2); assert.equal(r.lists.o3, undefined);
  d.mode = 'over'; r = fromFile(d, m.rows); near(r.lists.o3[1], 0); near(r.lists.o3[0], m.rows.o3[0]);
});
test('import of actuals never touches a closed month', () => {
  const s = fresh(), a = actuals(s.real), head = EXPORTS.real({}, {}, true, { st: { a } }).tables[0].head, d = readFile([head, ['o1', '', '', '', ...Array(12).fill(1e9)]], 'real', 8); d.mon[0] = true;
  const { lists } = fromFile(d, s.real, 8); assert.equal(lists.o1[0], s.real.o1[0]); near(lists.o1[8], 1);
});
test('paste: fills right and down, and one bad cell changes nothing', () => {
  const s = fresh(), was = structuredClone(s.real); assert.match(SHEET.plpaste(s.x, { at: 'real.o1.9', text: '700.000.000\t800,000,000\n1.000.000.000\t' }, ctx(s)), /3 ô/); near(s.real.o1[9], 0.7); near(s.real.o1[10], 0.8); near(s.real.o2[9], 1);
  const now = structuredClone(s.real); SHEET.plpaste(s.x, { at: 'real.o1.9', text: '5\tabc' }, ctx(s)); assert.deepEqual(s.real, now); SHEET.plpaste(s.x, { at: 'real.o1.7', text: '700.000.000\t8' }, ctx(s)); assert.deepEqual(s.real, now); assert.notDeepEqual(now, was);
});
test('closing: only complete months, and reopening goes back to the month', () => {
  const s = fresh(); ACTIONS.plshut(s.x, '11', ctx(s)); assert.equal(s.closed, 8); ACTIONS.plshut(s.x, '8', ctx(s)); assert.equal(s.closed, 9);
  assert.match(ACTIONS.plshut(s.x, '2', ctx(s, null, { sure: () => false })), /lần nữa/); assert.equal(s.closed, 9); ACTIONS.plshut(s.x, '2', ctx(s)); assert.equal(s.closed, 2);
});
test('approve from the list, set as base, and reset to the base', () => {
  const s = fresh(), c = ctx(s); c.ui.apf_p1 = "3"; ACTIONS.plok(s.x, "p1", c); assert.deepEqual(budgetParts(s).map((p) => [p.plan.id, p.from, p.to]), [['goc', 0, 2], ['p1', 3, 11]]);
  ACTIONS.plbase(s.x, 'p1', ctx(s)); ACTIONS.plreset(s.x, '', ctx(s)); assert.equal(s.rev, 214); s.plans = []; ACTIONS.plreset(s.x, '', ctx(s)); near(s.rev, 208.5);
});
test('sheet: every line has a number, folding hides lines, and saved settings are cleaned', () => {
  const s = fresh(), st = { ...s, a: actuals(s.real), locked: false, feed: s.feed ?? {}, ui: { ...firstUi(), pick: {}, label: 'all', ctx: 'ok' } }; st.x.sup = { fcs: [], orders: [], items: [], sent: null };
  const html = sheet(compute(s), st, 'plan'); assert.ok(html.includes(`<i class="no">${LINES.length - 1}</i>`)); assert.ok(!/NaN|undefined/.test(html)); st.ui.fold = 'rev,sell'; assert.ok(!sheet(compute(s), st, 'plan').includes('data-k="pl.o1.0"'));
  const r = READ.pl({ tax: 99, pct: { o1: 'x', o2: 'pr', r1: 'p' }, rows: [{ id: 'n1', under: 'net', name: '<b>', parts: [['r1', 5], ['zz', 1]], den: 'zz' }, { id: 'n1', under: 'net' }, { id: '"', under: 'net' }], base: 7 });
  assert.deepEqual([r.tax, r.pct, r.rows.length, r.rows[0].parts, r.rows[0].den, r.base], [20, { o2: 'pr' }, 1, [['r1', 1]], '', 'goc']);
});

test('an imported file wins over costs that would follow new revenue', () => {
  const s = start(), m = compute(s), book = LINES.map((l) => [l.id, '', '', '', ...m.rows[l.id].map((v) => v * 1e9 * (l.group === 'rev' ? 1.1 : 1))]);
  const head = EXPORTS.pnl({}, {}, true, { st: s, m }).tables[0].head, { lists, n } = fromFile(readFile([head, ...book], 'pnl', 0), m.rows), after = compute({ ...s, ...editMany(s, lists) });
  for (const l of LINES) near(after.rows[l.id].reduce((a, b) => a + b, 0), m.rows[l.id].reduce((a, b) => a + b, 0) * (l.group === 'rev' ? 1.1 : 1), 1e-6);
  assert.equal(n.change, LINES.filter((l) => l.group === 'rev' && m.rows[l.id].some(Boolean)).length);
});

test('P&L lines: an import creates new ones, and merging, deleting and splitting keep every total', async () => {
  const { setLines, readCats, SUBS, INCOME, homeOf } = await import('../public/model.js'), L = await import('../public/lines.js'), { evaluate, DIALOGS } = await import('../public/sheet.js');
  const s = fresh(), c = () => ({ ui: s.ui, state: s, m: compute(s), st: { ...s, a: actuals(s.real), ui: s.ui }, change: (n) => Object.assign(s, n), open() {}, nextId: () => 'n1' });
  s.ui = { ...firstUi(), pick: {}, dlg: null }; s.plans = []; s.x.sup = { fcs: [], orders: [], items: [], sent: null }; const before = compute(s);
  try {
    const t = EXPORTS.pnl(s.x, s.ui, 'try', c()).tables[0], add = t.rows.filter((r) => !r[0]).length;
    s.ui.dlg = { kind: 'plin', file: 'x.xlsx', ...readFile([t.head, ...t.rows], 'pnl', 0) };
    const see = DIALOGS.plin(s.ui.dlg, before, c().st).body; assert.match(see, /＋11 thêm · ~2 cập nhật · =0 không đổi/); assert.equal(add, 11); assert.equal(LINES.length, 25); // looking changes nothing
    SHEET.plin(s.x, '', c()); assert.equal(s.ui.dlg, null); assert.equal(LINES.length, 36);
    const own = LINES.filter((l) => l.own), now = compute(s), at = (l) => t.rows.find((r) => r[2] === l.name).slice(4).reduce((x, y) => x + y) / 1e9;
    for (const l of own) near(now.rows[l.id].reduce((x, y) => x + y), at(l)); assert.ok(SUBS.sell[1].includes(own.find((l) => l.name === 'Hoa hồng bán hàng').id));
    near(now.profit, now.t.net.reduce((x, y) => x + y)); assert.equal(actuals(s.real).has[0], true); // an own line without actuals does not reopen a month
    const total = JSON.stringify(Object.values(now.t).map((v) => v.map((x) => x.toFixed(9)))), real = actuals(s.real).t.net.map((x) => x.toFixed(9)).join(), same = () => { assert.equal(JSON.stringify(Object.values(compute(s).t).map((v) => v.map((x) => x.toFixed(9)))), total); assert.equal(actuals(s.real).t.net.map((x) => x.toFixed(9)).join(), real); };
    for (const [a, b] of [['r2', 'r1'], [own[0].id, 'r2'], ['o5', own.find((l) => l.name === 'Đào tạo nhân viên').id], ['c2', 'c1']]) { s.ui.dlg = { kind: 'plline', id: a, to: homeOf(b) }; L.ACTIONS.lnmerge(s.x, '', c()); assert.ok(!LINES.some((l) => l.id === a)); same(); }
    near(compute({ ...s, rev: s.rev * 1.1 }).t.rev.reduce((x, y) => x + y), s.rev * 1.1);
    const saved = readCats(JSON.parse(JSON.stringify(s.x.pl.cat))); assert.deepEqual(saved, s.x.pl.cat);
    L.ACTIONS.lnsplit(s.x, 'r2', c()); same(); assert.ok(LINES.some((l) => l.id === 'r2'));
    s.ui.dlg = L.OPEN.plline(s.x, 'new:run', s.ui); s.ui.dlg.name = 'Dòng <b>"thử"'; L.ACTIONS.lnsave(s.x, '', c()); const last = LINES.at(-1); assert.equal(last.name, 'Dòng ‹b›”thử”'); s.ui.dlg = L.OPEN.plline(s.x, last.id, s.ui); L.ACTIONS.lndel(s.x, '', c()); assert.ok(!LINES.some((l) => l.id === last.id)); same();
    const st = { ...c().st, locked: false, feed: {} }; for (const mode of ['plan', 'real']) assert.ok(!/NaN|undefined/.test(sheet(compute(s), st, mode)));
    s.x.pl.cat.hide.push('o9'); assert.match(sheet(compute(s), st, 'plan'), /1 dòng đang ẩn/); same();
    assert.deepEqual(readCats({ add: [{ id: 'x', name: 'a', group: 'rev' }, { id: 'u1', name: 'a', group: 'constructor' }], into: { r1: 'r1', r2: 'c1', r3: 'r4', r4: 'r5' }, name: { zz: 'a' }, hide: ['zz', 'r1', 'r1'] }), { n: 0, add: [], name: {}, label: {}, sub: {}, hide: ['r1'], into: { r4: 'r5' } });
  } finally { setLines(); }
  assert.equal(LINES.length, 25); assert.deepEqual(LINES.map((l) => l.name).slice(0, 2), ['Điện máy - Bán lẻ', 'Gia dụng - Bán lẻ']); assert.equal(INCOME.length, 3);
  const get = (k) => Array(12).fill({ a: 6, b: 3 }[k]); near(evaluate(['a', '+', 'b', '*', 2], get)[0], 12); near(evaluate(['(', 'a', '+', 'b', ')', '*', 2, '/', '-', 'b'], get)[0], -6); near(evaluate(['a', '/', 0], get)[0], 0); for (const bad of [[], ['a', '+'], ['(', 'a'], ['a', 'b'], [')']]) assert.equal(evaluate(bad, get), null);
  const x = fresh(), w = { ui: { dlg: { id: '', name: 'Tỷ', under: 'net', parts: [['r1', 1], ['c1', -1]], rest: false, ratio: false, den: '' } }, nextId: () => 'n1' }, draw = () => DIALOGS.anrow(w.ui.dlg, compute(x), { ...x, a: actuals(x.real) }).body;
  assert.match(draw(), /Chuyển sang công thức nâng cao/); SHEET.anadv(x.x, '', w); SHEET.antok(x.x, '*', w); assert.match(draw(), /chưa trọn/); SHEET.annum(x.x, { text: '0,5' }, w); assert.ok(!/chưa trọn/.test(draw())); SHEET.ansave(x.x, '', w);
  const row = READ.pl(x.x.pl).rows[0], m = compute(x); assert.deepEqual(row.tok, ['r1', '-', 'c1', '*', 0.5]); near(analysis(row, [row], m.rows, m.t)[0], m.rows.r1[0] - m.rows.c1[0] / 2);
});
test('merged lines: only the same kind, no lost edits, no double counting, and no code used twice', async () => {
  const { setLines, readCats, noCats, homeOf } = await import('../public/model.js'), L = await import('../public/lines.js');
  const s = fresh(), year = (id, p = s) => sum(compute(p).rows[id]), c = () => ({ ui: s.ui, state: s });
  s.ui = { dlg: null }; s.x.bs = { v: [{ wear: { ids: ['c4', 'o6'] } }] }; s.x.sup = { sent: null };
  const merge = (a, b) => { s.ui.dlg = { kind: 'plline', id: a, to: b }; L.ACTIONS.lnmerge(s.x, '', c()); return homeOf(a) === b; };
  try {
    assert.ok(!merge('o1', 'o3')); assert.ok(!merge('o6', 'o3')); assert.ok(!merge('o3', 'o6')); assert.ok(!merge('r1', 'c1')); // follows revenue, depreciation, another group
    s.x.pl.rows = [{ id: 'n1', name: 'Hiệu số', under: 'net', parts: [['o3', 1], ['o5', -1]] }]; assert.ok(!merge('o3', 'o5')); assert.match(s.ui.dlg.err, /Hiệu số/); s.x.pl.rows = [];
    s.kpis = [{ name: 'Hai kênh', f: '{{r1}} + {{ r2 }}' }]; assert.ok(!merge('r2', 'r1')); assert.match(s.ui.dlg.err, /Hai kênh/); s.kpis = [];
    // an edit far below zero shows 0, and the merge must not let it eat the other line's money
    Object.assign(s, editMany(s, { o3: Array(12).fill(0.5) })); s.cx.o5 = Array(12).fill(-9); s.plans[0].cx = { ...s.plans[0].cx, o5: Array(12).fill(-9) };
    const net = compute(s).profit, other = compute(s.plans[0]).profit; assert.ok(merge('o3', 'o5')); near(compute(s).profit, net); near(compute(s.plans[0]).profit, other); near(year('o5'), 6);
    Object.assign(s, editMany(s, { o5: Array(12).fill(0.1) })); near(year('o5'), 1.2); // lower than what it took over
    const low = compute(s).profit; L.ACTIONS.lnsplit(s.x, 'o3', c()); near(compute(s).profit, low); near(year('o3') + year('o5'), 1.2);
    // codes are not used again after a delete, also after a reload
    const one = L.withLines(noCats(), [{ name: 'A', place: 'run' }]); assert.deepEqual(one.ids, ['u1']);
    const gone = readCats(JSON.parse(JSON.stringify({ ...one.cat, add: [] }))); assert.deepEqual(L.withLines(gone, [{ name: 'B', place: 'run' }]).ids, ['u2']);
    // a code from another browser counts only with the same name
    setLines(one.cat); const t = EXPORTS.pnl(s.x, {}, false, { m: compute(s) }).tables[0], mine = t.rows.find((r) => r[0] === 'u1'), read = (name) => readFile([t.head, [...mine.slice(0, 2), name, ...mine.slice(3, 4), ...Array(12).fill(1e6)]], 'pnl', 0);
    assert.equal(read('A').rows[0].id, 'u1'); assert.equal(read('Khác').rows.length, 0); assert.equal(read('Khác').strange.length, 1);
  } finally { setLines(); }
});
