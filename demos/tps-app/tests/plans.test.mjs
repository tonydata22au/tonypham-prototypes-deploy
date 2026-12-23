import test from 'node:test';
import assert from 'node:assert/strict';
import { start, compute, actuals, sampleActuals, emptyActuals, TAX, totals, setLines, noCats } from '../public/model.js';
import * as plans from '../public/plans.js';
import { sample, readExtra, firstUi, MODULES, EXTRA, DIALOGS, OPEN, EXPORTS, IMPORTS, ACTIONS } from '../public/modules.js';
import { breakFigures } from '../public/breakeven.js';
import { ground, play, keepPlan, advanced } from '../public/scenario.js';
import { yearRows } from '../public/longterm.js';
import { allot } from '../public/ops.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`), add = (a) => a.reduce((x, y) => x + y, 0);
/** The app around one action: same shape as context() in app.js; sure() always agrees. */
function app(change = {}) {
  const state = { ...start(), real: sampleActuals(), plans: [], approved: [{ id: 'goc', from: 0, at: '' }], kpis: [], locked: false, x: sample(), ...change }, ui = firstUi();
  const ctx = () => ({ state, ui, m: compute(state), st: { ...state, a: actuals(state.real), ui }, stamp: () => 'now', sure: () => true, open: () => {}, imports: IMPORTS, change: (v) => Object.assign(state, v), nextId: (p, list) => `${p}${1 + Math.max(0, ...list.map((v) => Number(v.id.slice(1))))}`, planOf: ({ rev, caps, rw, cx, feed }) => ({ rev, caps, rw, cx, feed }) });
  return { state, ui, ctx, act: (a, arg) => ACTIONS[a](state.x, arg, ctx()), view: (key, tab) => { const c = ctx(); return (MODULES[key] ?? EXTRA[key]).view(c.m, c.st, tab, 900); }, dialog: (kind, id) => { ui.dlg = { kind, ...OPEN[kind]?.(state.x, id, ui) }; const c = ctx(), d = DIALOGS[kind](ui.dlg, c.m, c.st); return d.body + d.foot; } };
}
const clean = (html, where) => assert.doesNotMatch(html, /NaN|Infinity|undefined|\[object/, where);

test('break-even: fixed and variable costs add up, and the margin of safety matches the plan', () => {
  const m = compute(start()), F = breakFigures(m, m);
  near(F.sumVary + add(F.lines.fixed.map(F.year)), add(m.t.cogs) + add(m.t.opex) + add(m.t.fc)); near(F.rev - F.vary - F.fixed, F.ebt); near(F.be * m.contribution, F.fixed); near(F.safety, 0.2, 0.001);
});

test('scenarios: months with actual results never move, levers change only the rest', () => {
  const a = app(), { m, st } = a.ctx(), g = ground(m, st); assert.equal(g.cut, 9);
  const s = play(m, g, { ...plans.noLevers(), price: 10 });
  for (let i = 0; i < 12; i++) near(s.t.rev[i], i < 9 ? st.a.t.rev[i] : m.t.rev[i] * 1.1, 1e-9);
  near(s.net, add(s.t.net)); near(s.bep, s.rev - add(s.t.ebt) / m.contribution);
});

test('scenario to saved plan: same revenue and profit, working plan untouched, never more than 20', () => {
  const a = app(), before = JSON.stringify(compute(a.state).rows), c = a.ctx(), v = plans.versions(c.m, c.st).find((s) => s.id === 's2');
  a.act('scnplan', 's2'); const p = a.state.plans[0]; near(compute(p).rev, v.rev); near(compute(p).profit, v.net); assert.equal(JSON.stringify(compute(a.state).rows), before);
  a.act('scnplan', 's2'); assert.notEqual(a.state.plans[1].name, p.name);
  while (a.state.plans.length < 20) a.act('scnplan', 's1'); assert.match(a.act('scnplan', 's1'), /20/); assert.equal(a.state.plans.length, 20);
});

test('scenario with project money handed over: the total is counted once', () => {
  const a = app({ feed: { prj: { rev: Array(12).fill(1), cost: Array(12).fill(0.5) } } }), c = a.ctx(), g = ground(c.m, { ...c.st, ui: { ...a.ui, smode: 'plan' } }), s = play(c.m, g, plans.noLevers());
  near(s.rev, c.m.rev); const { p } = keepPlan(c, s, 'x'); near(compute(p).rev, c.m.rev); near(compute(p).profit, c.m.profit);
});

test('scenario cell and margin target: the typed result is reached', () => {
  const a = app(); a.dialog('scline', 's1_r1'); Object.assign(a.ui.dlg, { how: 'sum', v: '53,5' }); a.act('savescline'); assert.equal(a.ui.dlg, null);
  let c = a.ctx(); near(add(play(c.m, ground(c.m, c.st), a.state.x.scn[0]).rows.r1), 53.5);
  a.ui.levk = 'nm'; a.ui.levv = '6'; a.act('levadd'); c = a.ctx(); const s = play(c.m, ground(c.m, c.st), a.state.x.lev); near(s.net / s.rev, 0.06, 1e-4);
});

test('assumptions: levers and variables lock each other, extra figures add up', () => {
  const a = app(), x = a.state.x; a.act('levpick', 'k=opex'); assert.equal(a.ui.levv, '-5'); a.act('levadd'); assert.equal(x.lev.opex, -5); assert.equal(a.ui.levk, '');
  a.dialog('scvar'); a.act('savevar'); assert.match(a.ui.dlg.err, /đòn bẩy/); assert.equal(x.lev.line.r1, 0); a.act('levdrop', 'opex'); a.dialog('scvar'); a.act('savevar'); assert.equal(x.lev.line.r1, 5);
  a.ui.levk = 'opex'; a.ui.levv = '-5'; assert.match(a.act('levadd'), /biến số/); assert.equal(x.lev.opex, 0); clean(a.view('5/3', ''), 'assumptions');
  const c = a.ctx(), g = ground(c.m, { ...c.st, ui: { ...a.ui, smode: 'plan' } }), e = play(c.m, g, plans.noLevers()), s = play(c.m, g, { ...plans.noLevers(), price: 10, opex: 10 }), A = advanced(c.m, s, e);
  near(A.risk + s.safety, 1); near(A.roi, (s.net - e.net) / (add(s.t.opex) - add(e.t.opex))); near(A.back, 12 / A.roi); assert.equal(advanced(c.m, e, e).roi, null);
});

test('multi-year: margin targets hold, months add up to the year', () => {
  const m = compute(start()), L = { ...plans.sampleLong(), years: 5 }; L.gm[1] = 40; L.nm[2] = 12; const y = plans.longPlan(m, L);
  near(y[2].gross / y[2].rev, 0.4); near(y[3].net / y[3].rev, 0.12); near(y[2].rev, y[1].rev * 1.15);
  for (const q of y) { near(q.net, (q.rev - q.cogs - q.opex + q.fi - q.fc + q.oth) * (1 - TAX)); const t = totals(yearRows(m.rows, q)); near(add(t.rev), q.rev); near(add(t.net), q.net); }
});

test('multi-year to saved plans: create, mark as different, update, keep approved, delete', () => {
  const a = app(); assert.match(a.view('nhieu-nam'), /chưa tạo/); assert.doesNotMatch(a.view('nhieu-nam'), /So sánh hai năm/); clean(a.view('nhieu-nam'), 'before create');
  a.state.x.long.years = 4; a.act('lgmake', 'all'); assert.deepEqual(a.ui.dlg.years.map((y) => y.year), [2028, 2029, 2030, 2031]); assert.equal(a.state.plans.length, 4); assert.match(DIALOGS.lgdone(a.ui.dlg).foot, /Mở Dự báo P&L năm 2028/);
  const { m } = a.ctx(), y = plans.longPlan(m, a.state.x.long); a.state.plans.forEach((p, i) => { near(compute(p).rev, y[i + 1].rev, 1e-6); near(compute(p).profit, y[i + 1].net, 1e-6); });
  assert.match(a.view('nhieu-nam'), /DỰ PHÓNG/); a.state.x.long.g.rev[0] = 20; assert.match(a.view('nhieu-nam'), /KHÁC ĐÒN BẨY/); a.act('lgmake', 'all'); assert.equal(a.ui.dlg.years.length, 4);
  near(compute(a.state.plans[0]).rev, m.rev * 1.2); const keep = a.state.plans[0].id; a.state.approved.push({ id: keep, from: 3, at: '' }); a.act('lgclear'); assert.deepEqual(a.state.plans.map((p) => p.id), [keep]);
  a.state.x.long.g.rev.fill(100); a.state.x.long.years = 10; a.act('lgmake', 'all'); assert.match(a.ui.dlg.note, /Bỏ qua/); assert.equal(a.state.plans.length, 1);
});

test('operations: allot from the P&L, then undo; the P&L never changes', () => {
  const a = app(), before = JSON.stringify(compute(a.state).rows), was = [...a.state.x.ops.plan.lead];
  for (const [id, by, target] of [['revkd', 'lead', (m) => m.t.rev], ['mcost', 'cpl', (m) => m.rows.o1], ['pay', 'staff', (m) => m.rows.o2.map((v, i) => v + m.rows.o3[i] + m.rows.c2[i])]]) {
    a.ui.dlg = { kind: 'opallot', id, by }; a.act('opallot'); const c = a.ctx(), P = plans.operate(c.m, c.st), goal = target(c.m); P[id].month.forEach((v, i) => near(v / (goal[i] * 1e9), 1, by === 'staff' ? 5e-3 : 1e-3));
    assert.equal(allot(c.m, c.st, id, by).length, 12); if (id === 'revkd') { a.act('opundo'); assert.deepEqual(a.state.x.ops.plan.lead, was); }
  }
  assert.equal(JSON.stringify(compute(a.state).rows), before);
});

test('operations: own indicators, units, empty months and loops', () => {
  const a = app(), make = (v) => { a.dialog('opm'); Object.assign(a.ui.dlg, v); a.act('opmsave'); const err = a.ui.dlg?.err; a.ui.dlg = null; return err; }, P = () => { const c = a.ctx(); return plans.operate(c.m, c.st); };
  assert.equal(make({ name: 'Doanh thu một khách', type: 'calc', unit: 'nghìn', a: 'revkd', op: '/', b: 'cust', how: 'ratio' }), undefined); const id = a.state.x.ops.own[0].id, p = P();
  near(p[id].month[0], p.revkd.month[0] / p.cust.month[0] / 1000); near(p[id].year, p.revkd.year / p.cust.year / 1000); assert.ok(a.state.x.ops.deps[0].ids.includes(id));
  assert.ok(make({ name: 'Khách hàng' })); assert.equal(make({ name: 'Tỷ lệ mua lại', unit: '%', how: 'avg' }), undefined); const h = a.state.x.ops.own[1].id; assert.equal(P()[h].year, null);
  a.state.x.ops.plan[h][0] = 10; a.state.x.ops.plan[h][1] = 20; near(P()[h].year, 15); assert.equal(make({ name: 'Khách quay lại', type: 'calc', unit: 'khách', a: 'cust', op: '*', b: h }), undefined); near(P()[a.state.x.ops.own[2].id].month[0], 86);
  assert.match(a.act('opkill', h), /Không xóa được/); const loop = a.state.x.ops.own[2]; a.state.x.ops.own[0].parts = [loop.id, '+', loop.id]; loop.parts = [id, '+', id]; assert.equal(P()[id].month[0], null); clean(a.view('6/3'), 'loop'); clean(a.view('6/5'), 'loop');
  a.state.x.ops.own[0].parts = ['revkd', '/', 'cust']; a.dialog('opm', id); a.ui.dlg.a = loop.id; a.act('opmsave'); assert.match(a.ui.dlg.err, /quay vòng/);
});

test('operations: Excel goes out and comes back the same', () => {
  const a = app(), c = a.ctx(), out = EXPORTS.ops(a.state.x, a.ui, '', c).tables[0], hand = out.rows.filter((r) => ['KH tiềm năng', 'Tỷ lệ chuyển đổi'].includes(r[0])), want = structuredClone(a.state.x.ops.plan);
  a.act('opwipe', 'dep'); assert.equal(a.state.x.ops.plan.lead[0], null); assert.ok(a.state.x.ops.plan.mlead[0]);
  const got = IMPORTS.ops.read([out.head, ...out.rows, ['Lạ', '', 1]], a.state.x, a.ctx()); assert.equal(got.rows.length, 5); assert.equal(got.bad.length, 5); IMPORTS.ops.apply(got.rows, a.state.x); assert.deepEqual(a.state.x.ops.plan, want); assert.equal(hand.length, 2);
  assert.throws(() => IMPORTS.ops.read([['a']], a.state.x, a.ctx())); assert.equal(EXPORTS.ops(a.state.x, a.ui, 'blank', c).tables[0].rows.length, 5);
});

test('saved data: a changed save comes back unchanged, a damaged one never breaks a page', () => {
  const a = app(); a.act('lgmake', 'all'); a.state.x.long.gm[0] = 38; a.act('opdrop', 'ns'); a.dialog('opm'); Object.assign(a.ui.dlg, { name: '<b>x', type: 'pl', pl: 'r.o1' }); a.act('opmsave'); a.dialog('opw'); a.act('opwsave'); a.ui.dlg = { id: 'mcost', by: 'cpl' }; a.act('opallot'); a.ui.dlg = null;
  const saved = JSON.parse(JSON.stringify(a.state.x)), back = readExtra(saved); assert.deepEqual(back.ops, saved.ops); assert.deepEqual(back.long, saved.long); assert.doesNotMatch(a.view('6/3') + a.view('6/4'), /<b>x/);
  for (const bad of [{ ops: { deps: [{ id: 'kd', name: 'x', ids: ['zz', 5, null, 'lead', 'lead'] }, { id: 'kd' }, 7], own: [{ id: 'm1', name: 'y', unit: '%', kind: 'calc', parts: ['m9', '/', 'constructor'] }, { id: 'lead' }], board: { kd: [{ id: 'w1', type: 'toString', ids: 3 }], zz: 1 }, undo: { id: 'revkd', by: 'pay' } } }, { ops: { deps: [] } }, { long: { years: 7, g: 5, gm: 'x', made: { 2028: '../x', 1: 'p1' } } }, { ops: { plan: null, real: [] } }]) {
    const b = app({ x: readExtra(bad) }); assert.deepEqual(readExtra(b.state.x).ops, b.state.x.ops); for (const k of ['5/3', '5/4', '6/3', '6/4', '6/5', 'nhieu-nam', 'hoa-von']) clean(b.view(k), k);
  }
});

test('every page and dialog draws clean text: with no actuals, no numbers and every view', () => {
  const set = (a, ui) => Object.assign(a.ui, ui), keys = ['5/3', '5/4', '6/3', '6/4', '6/5', 'nhieu-nam', 'hoa-von'];
  for (const change of [{}, { real: emptyActuals() }, { locked: true }, { plans: [{ ...start(), id: 'p1', name: '<i>P', at: '' }] }]) for (const ui of [{}, { opsv: 'cmp', opview: 'all', optree: 'open', asum: 'label', scview: 'list', cmpm: 'all', sshow: 'diff', unit: 'dong', gran: 'm', lbase: 'est' }, { opsv: 'real', dep: 'ns', opview: 'mk', sshow: 'pct', unit: 'trieu', smode: 'plan', sbase: 'p1', lbase: 'ok', opq: 'lương', months: Array.from({ length: 12 }, (_, i) => i === 11) }]) {
    const a = app(change); set(a, ui); for (const k of keys) { const h = a.view(k); clean(h, k); assert.doesNotMatch(h, /<i>P/, k); }
    for (const [kind, id] of [['scvar'], ['scname', 's1'], ['scnew'], ['scplan'], ['scline', 's1_r1'], ['lgyear', 0], ['lgyear', 3], ['lgmake'], ['opdep'], ['opdep', 'kd'], ['opm'], ['opw'], ['opw', 'w3'], ['opallot', 'pay']]) clean(a.dialog(kind, id), kind);
    a.act('opwipe', 'all'); for (const k of ['6/3', '6/4', '6/5']) clean(a.view(k), `${k} empty`); a.act('opnone'); for (const k of ['6/3', '6/4', '6/5']) clean(a.view(k), `${k} none`); a.act('opsample'); assert.equal(a.state.x.ops.deps.length, 3);
  }
});

test('operations: a save with money in triệu is read in đồng once; an unedited old sample becomes the new one', () => {
  const a = app(), old = structuredClone(a.state.x.ops); delete old.u; old.plan.lead = Array.from({ length: 12 }, (_, i) => 7000 + 200 * i); old.plan.ticket = [3.4, 3.45, 3.49, 3.54, 3.58, 3.63, 3.67, 3.72, 3.76, 3.81, 3.85, 3.9]; old.plan.cpl = Array(12).fill(180); old.plan.wage = Array(12).fill(16.5);
  const read = (ops) => readExtra({ ...a.state.x, ops }).ops, same = read(old), sold = structuredClone(old); assert.deepEqual(same.plan.lead, a.state.x.ops.plan.lead); assert.equal(same.plan.cpl[0], 180000);
  sold.plan.lead[0] = 9000; const got = read(sold); assert.equal(got.plan.lead[0], 9000); assert.equal(got.plan.ticket[0], 3400000); assert.equal(got.plan.wage[0], 16500000); assert.deepEqual(read(got), got);
  assert.ok(read({ plan: 5, real: 'x', undo: { by: 'cpl' } }).plan.lead.length === 12); a.ui.opsv = 'cmp'; clean(a.view('6/3'), 'compare'); assert.match(a.view('6/3'), /✓ khớp/);
  const c = a.ctx(), P = plans.operate(c.m, c.st), whole = (l) => l.every(Number.isInteger); a.ui.opsv = 'plan'; assert.ok(whole(a.state.x.ops.plan.lead) && whole(P.cust.month) && whole(a.state.x.ops.plan.staff)); P.revkd.month.forEach((v, i) => near(v / P.plrev.month[i], 1, 1e-6));
});

test('strategy: giving KPIs in three steps checks each step, never twice, and never in a locked month', () => {
  const a = app(), H = a.state.x.hr; H.shut[0] = true; H.kpis.find((k) => k.id === 'c6').group = 'a.b"<b>x'; a.dialog('assign'); const d = a.ui.dlg, say = () => { const m = a.ctx(), v = DIALOGS.assign(d, m.m, m.st); return v.body + v.foot; };
  a.act('asgo', '2'); assert.match(d.err, /ít nhất một người/); d.who.p1 = d.who.p2 = true; a.act('asgo', '3'); assert.equal(d.step, 2); assert.match(d.err, /ít nhất một KPI/); assert.doesNotMatch(say(), /"<b>x/);
  a.act('asat', '5'); assert.match(say(), /Giờ đào tạo/); a.act('asat', '0'); assert.doesNotMatch(say(), /Giờ đào tạo/); d.kpi.c1 = d.kpi.c6 = true; a.act('asgo', '3'); assert.equal(d.step, 3); assert.match(say(), /Giao 44 dòng KPI/);
  d.t_c1 = '100'; a.act('saveassign'); assert.match(d.err, /Giờ đào tạo/); d.t_c6 = '10'; d.up = '10'; const had = H.rows.length, old = [...H.rows.find((r) => r.who === 'p1' && r.kpi === 'c1').target];
  assert.match(a.act('saveassign'), /Đã giao 22 dòng KPI, giữ nguyên 22/); assert.equal(H.rows.length, had + 2); assert.deepEqual(H.rows.find((r) => r.who === 'p1' && r.kpi === 'c1').target, old);
  const got = H.rows.find((r) => r.who === 'p2' && r.kpi === 'c6'); assert.equal(got.goal, 'g5'); assert.equal(got.target[0], null); assert.equal(got.target[1], 10); assert.equal(got.target[2], 11);
});

test('own P&L lines: a scenario, a year and an indicator all count them, before and after a rename', () => {
  try {
    const cat = { ...noCats(), add: [{ id: 'u1', name: 'Phí nhượng quyền', group: 'opex', label: 'Chung' }] }; setLines(cat);
    const a = app({ cx: { u1: Array(12).fill(0.05) } }), m = compute(a.state), v = a.state.x.lev; delete v.line.u1;
    near(add(plans.assume(m, v).rows.u1), 0.6); v.line.u1 = 100; const s = plans.assume(m, v); near(add(s.rows.u1), 1.2);
    const next = compute({ ...a.state, ...plans.toPlan(m, s) }); near(add(next.rows.u1), 1.2); near(next.profit, s.net);
    const rows = yearRows({ ...m.rows, u1: Array(12).fill(0) }, { rev: 200, cogs: 90, opex: 60, fc: 5, fi: 0, oi: 0, oe: 0 }); assert.ok(Object.values(rows).flat().every(Number.isFinite)); near(add(rows.u1), 0);
    a.state.x.ops.own.push({ id: 'm1', name: 'Phí', unit: 'đồng', desc: '', kind: 'pl', src: 'r.u1', how: 'sum' }); a.state.x.ops.deps[0].ids.push('m1');
    assert.match(a.view('6/3'), /Phí nhượng quyền/); setLines({ ...cat, name: { u1: 'Phí thương hiệu' } }); assert.match(a.view('6/3'), /Phí thương hiệu/); clean(a.view('5/3'), 'levers');
    assert.ok(readExtra(JSON.parse(JSON.stringify(a.state.x))).ops.own.some((r) => r.src === 'r.u1'));
  } finally { setLines(); }
});

test('operations: several indicators are added from the library at once', () => {
  const a = app(), d = a.state.x.ops.deps[0], n = d.ids.length; a.ui.dep = d.id; a.dialog('oplib'); const [p, q] = ['mlead', 'cpl'];
  a.ui.dlg.on = { [p]: true, [q]: true, [d.ids[0]]: true, nope: true }; a.act('opinmany'); assert.equal(d.ids.length, n + 2); assert.equal(a.ui.dlg, null);
});

test('strategy: a goal opens its KPIs, and giving KPIs from it fills that goal in', () => {
  const a = app(), H = a.state.x.hr; assert.match(DIALOGS.goalsee({ id: 'g2' }, null, a.ctx().st).body, /Thu hồi công nợ/); assert.ok(H.kpis.every((k) => OPEN.assign(a.state.x, 'g2')[`g_${k.id}`] === 'g2'));
});
