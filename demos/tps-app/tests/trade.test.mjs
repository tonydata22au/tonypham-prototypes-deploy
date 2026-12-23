import test from 'node:test';
import assert from 'node:assert/strict';
import { compute, start, setLines, noCats, actuals, sampleActuals, sampleCash } from '../public/model.js';
import { planBy, unsaved } from '../public/pnl.js';
import { linkState } from '../public/projects.js';
import { actualSheet } from '../public/position.js';
import { ACTIONS, BADGE, DIALOGS, EXPORTS, IMPORTS, MODULES, OPEN, firstUi, readExtra, sample } from '../public/modules.js';
import { supply, supplyFlow, project, projectsOf } from '../public/teams.js';
import { accuracy, doubled, draftSupply, forecast, gather, poSum } from '../public/supply.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);
const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) <= d, `${a} is not within ${d} of ${b}`);
const fresh = () => ({ ...start(), x: { ...sample(), sup: draftSupply() } });
/** Runs a button the way app.js does, so apply and undo act on the shared state. */
const press = (st, name, arg, ui = {}) => ACTIONS[name](st.x, arg, { m: compute(st), st, state: st, ui, sure: () => true, change: (next) => Object.assign(st, next) });

test('purchase plan: every unit bought is received, sold, wasted or still in stock', () => {
  for (const [level, waste] of [[95, 0], [99, 5], [90, 0]]) {
    const { x: { sup: S } } = fresh(); Object.assign(S.orders[0], { level, waste });
    const D = supply(S);
    for (const r of D.rows) {
      near(r.open + r.come + sum(r.arrive) - sum(r.waste) - sum(r.sold), r.end[11]);
      near(sum(r.order), sum(r.arrive) + r.late);
      r.need.forEach((n, i) => near(n, r.sold[i] + r.lost[i])); assert.ok(r.end.every((v) => v >= 0) && r.safe >= 0);
    }
    for (const s of D.bySup) near(sum(s.pay) + s.later, sum(s.buy));
    near(sum(D.buyMonth), sum(D.bySup.map((s) => sum(s.buy))));
  }
});

test('forecast: samples, safety stock and the back test behave', () => {
  const { x: { sup: S } } = fresh(), F = forecast(S, S.fcs[0]), D = supply(S);
  assert.equal(sum(F.rows.map((r) => r.qty)), 5172); near(F.rev, 1780.8, 0.1); near(F.cogs, 1245.6, 0.1);
  F.rows.forEach((r) => assert.equal(sum(r.need), r.qty));
  assert.deepEqual([D.rows.filter((r) => r.risk > 0).length, D.rows.filter((r) => r.extra).length], [6, 1]);
  const safe = (level) => { const T = fresh().x.sup; T.orders[0].level = level; return sum(supply(T).rows.map((r) => r.safe)); };
  assert.ok(safe(99) > safe(95) && safe(95) > safe(90));
  assert.ok(Object.keys(accuracy(F)).length);
});

test('supplier debt moves only by goods received and payments', () => {
  const f = supplyFlow(fresh());
  f.payable.forEach((v, i) => near(v, (f.payable[i - 1] ?? 0) + f.cost[i] - f.pay[i]));
  near(f.payable[8], f.overdue); Object.values(f).flat().forEach((v) => assert.ok(Number.isFinite(v)));
  const st = fresh(); st.x.sup.orders = []; assert.equal(sum(supplyFlow(st).pay), 0);
});

test('projects: sample figures, earned value and weighted progress', () => {
  const T = fresh().x.prj.task, [a] = projectsOf(T);
  near(a.prog, 0.64, 0.005); assert.equal(a.done, 13); near(a.cpi, a.ev / a.ac); near(a.spi, a.ev / a.pv); near(a.eac, a.bac / a.cpi); near(a.net / 1000, a.rev - a.ac);
  const all = projectsOf(T); near(sum(all.map((p) => p.net)) / 1000, -7.591, 0.005);
  T[0].tasks.forEach((t) => { t.done = 100; }); near(project(0, T).prog, 1);
  T[0].tasks.forEach((t) => { t.done = 0; }); assert.equal(project(0, T).prog, 0); assert.equal(project(0, T).eac, null);
  T[0].tasks = []; T[0].fin = []; for (const v of Object.values(project(0, T))) if (typeof v === 'number') assert.ok(Number.isFinite(v));
});

test('a milestone closes only when its checklist is complete', () => {
  const st = fresh(), P = st.x.prj.task[0], m = P.marks.find((k) => !k.ok), key = `${P.id}_${m.id}`;
  m.check[0][1] = false; press(st, 'jclose', key); assert.ok(!m.ok);
  m.check.forEach((c) => { c[1] = true; }); press(st, 'jclose', key); assert.ok(m.ok);
});

test('the four transfers change the company plan and undo exactly', () => {
  for (const [on, off, open, arg, lock] of [['jpl', 'junpl', 'jpl'], ['jcash', 'juncash', 'jcash'], ['ssend', 'sunsend', 'ssend', 'f1', 'slock'], ['spay', 'sunpay', 'spay', 'o1', 'solock']]) {
    const st = fresh(), key = (m) => JSON.stringify([m.rev, m.profit, m.cash, m.t]);
    if (lock) press(st, lock, arg);
    const before = key(compute(st)), ui = { dlg: { kind: open, ...OPEN[open](st.x, arg, {}) } };
    assert.match(DIALOGS[open](ui.dlg, compute(st), { ...st, ui }).body, /<table/);
    press(st, on, arg, ui); assert.notEqual(key(compute(st)), before, `${on} changes nothing`);
    assert.deepEqual(readExtra(JSON.parse(JSON.stringify(st.x))), st.x, `${on} survives a reload`);
    press(st, off, arg, ui); assert.equal(key(compute(st)), before, `${off} does not restore the plan`);
  }
});

test('a dialog never loses its own kind to the record it opens', () => {
  const { x } = fresh();
  for (const [name, f] of Object.entries(OPEN)) for (const key of ['', 'p1', 'p1_n1', 'p1_t1', 'p1_r1', 'p1_k1', 'i1', 'f1', 'o1', 's1']) { let d; try { d = f(x, key, {}); } catch { continue; } assert.ok(!('kind' in (d ?? {})), name); }
});

test('saved goods and projects survive a round trip; damaged ones fall back', () => {
  const s = sample(), { sup, prj } = readExtra(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(sup, s.sup); assert.deepEqual(prj, s.prj);
  for (const bad of [null, 7, 'x', [], { items: 5 }, { items: [null] }, { task: [[9]] }, { task: [{ id: 'p1', tasks: 'x' }] }]) {
    const x = readExtra({ sup: bad, prj: bad }), st = { ...start(), x };
    for (const v of [supply(x.sup).rev, ...Object.values(supplyFlow(st)).flat(), ...projectsOf(x.prj.task).map((p) => p.net)]) assert.ok(Number.isFinite(v));
  }
});

test('project break-even, dashboard figures and stages of the Đà Nẵng warehouse match the tour', () => {
  const st = fresh(), P = projectsOf(st.x.prj.task).find((p) => p.id === 'p5');
  near(P.prog, 0.605, 0.001); near(P.gone, 0.7); assert.deepEqual([P.done, P.late, P.high.length], [2, 1, 1]);
  assert.deepEqual([P.S.revP, P.S.costP, P.S.revA, P.S.costA, P.net], [240, 96, 103, 66, 37]); near(P.needP, 24); near(P.needA, 16 / (1 - 50 / 103));
  assert.match(MODULES['du-an'].view(compute(st), { ...st, ui: firstUi() }, 0, 1300), new RegExp(`Cần chú ý <b>${BADGE['du-an'](st)}</b>`));
  P.fin.forEach((f) => { f.vary = false; }); near(project(4, st.x.prj.task).needP, 96); // all cost fixed: revenue must cover all of it
  const html = ['1', '2', '3', '4', '5', '6', '7'].map((tab) => MODULES['du-an'].view(compute(st), { ...st, ui: { ...firstUi(), jop: 'money' } }, Number(tab), 1200)).join('');
  assert.doesNotMatch(html, /undefined|NaN/);
});

test('project bulk entry, stages and changes to many tasks', () => {
  const st = fresh(), P = st.x.prj.task[4], ui = { ...firstUi(), pick: {} };
  ui.dlg = { ...OPEN.jmany(st.x, 'p5'), ph: '2', list: 'Lắp biển hiệu; 1/11/2027; 15/11/2027; Nguyễn Văn An\nSai ngày; 32/1/2027\nDọn kho' }; press(st, 'jmany', '', ui);
  assert.deepEqual(P.tasks.slice(-2).map((t) => [t.name, t.start, t.who, t.ph]), [['Lắp biển hiệu', '2027-11-01', 'c1', 2], ['Dọn kho', '2027-03-03', '', 2]]);
  ui.dlg = { ...OPEN.jlines(st.x, 'p5'), list: 'Biển hiệu; Vật tư; 25 tr\nXe nâng; Máy; 40.000.000' }; press(st, 'jlines', '', ui);
  assert.deepEqual(P.fin.slice(-2).map((f) => sum(f.plan)), [25, 40]);
  ui.dlg = OPEN.jphase(st.x, 'p5'); press(st, 'jphup', '2', ui); press(st, 'jphadd', '', ui); ui.dlg.n3 = 'Bảo hành'; press(st, 'jphase', '', ui);
  assert.deepEqual(P.phases, ['Chuẩn bị', 'Bàn giao', 'Thi công', 'Bảo hành']); assert.equal(P.tasks[2].ph, 2); assert.equal(P.marks[0].ph, 1);
  ui.pick.jt_p5 = { t1: true, t4: true }; press(st, 'jbulk', 'p5_done=70', ui); assert.deepEqual([P.tasks[0].done, P.tasks[3].done], [70, 70]);
  press(st, 'jbulkdel', 'p5', ui); assert.ok(P.tasks.every((t) => t.id !== 't1' && !t.need.includes('t1')));
  ui.jy = '2027'; press(st, 'jwipe', 'p5', ui); assert.equal(sum(P.fin.flatMap((f) => f.plan)), 0);
  assert.deepEqual(readExtra(JSON.parse(JSON.stringify(st.x))), st.x);
  delete P.phases; delete P.tasks[0].pri; P.fin.forEach((f) => delete f.vary); // a save from before stages and priorities
  const old = readExtra(JSON.parse(JSON.stringify(st.x))).prj.task[4]; assert.equal(old.phases.length, 6); assert.equal(old.tasks[0].pri, 'TB'); assert.equal(old.fin.find((f) => f.g === 'dir').vary, true);
});

test('supplier orders: one per supplier and month, placed orders are never made twice', () => {
  const S = sample().sup, o = S.orders[0], n = S.pos.length, total = sum(S.pos.map(poSum)); assert.ok(n > 30); near(total, sum(supply(S, o.id).bySup.filter((s) => s.id).flatMap((s) => s.buy)), 1e-6);
  assert.equal(new Set(S.pos.map((p) => `${p.sup}|${p.i}`)).size, n); assert.equal(new Set(S.pos.map((p) => p.code)).size, n);
  S.pos[0].st = 1; const placed = S.pos[0]; assert.equal(gather(S, o), n - 1); assert.equal(S.pos.length, n); assert.equal(S.pos[0], placed); near(sum(S.pos.map(poSum)), total, 1e-6);
  const x = { ...sample(), sup: S }; delete S.pos; assert.deepEqual(readExtra(JSON.parse(JSON.stringify(x))).sup.pos, []); // a save from before orders existed
});

test('a closed forecast keeps its numbers but is scored against new sales', () => {
  const S = sample().sup, f = S.fcs.find((v) => v.span === 'past'), was = accuracy(forecast(S, f)); assert.ok(was.wape < 0.1);
  S.items[0].hist[12] += 100; S.items[0].hist[0] += 100; const now = accuracy(forecast(S, f)); assert.equal(now.plan, was.plan); assert.equal(now.real, was.real + 100);
});

test('project sync window: plan and actuals side by side for one project, saved into the chosen plan, undone exactly', () => {
  const st = { ...fresh(), real: sampleActuals(), approved: [{ id: 'goc', from: 0 }], plans: [{ id: 'p1', name: 'Bản B', ...start(), rev: 220 }] }, ui = { dlg: OPEN.jpl(st.x, 'p5') }, view = () => DIALOGS.jpl(ui.dlg, compute(st), { ...st, ui }).body, count = () => Number(view().match(/<strong>(\d+)<\/strong> ô sẽ đổi/)[1]);
  const P = st.x.prj.task.find((p) => p.id === 'p5'), real = JSON.stringify(st.real), net = () => sum(actuals(st.real).t.net), before = net(), money = (n) => JSON.stringify([compute(st).profit, compute(st).rev]);
  assert.equal(count(), 9); assert.match(view(), /<b>3<\/b> dòng \[DA\] trong <b>3<\/b> nhóm con/); assert.match(view(), /\[DA\] Doanh thu cho thuê kho<\/td><td[^>]*>T3<\/td><td[^>]*>0 <i>→<\/i> <b>50\.000\.000<\/b><\/td><td[^>]*>0 <i>→<\/i> <b>48\.000\.000/); assert.match(view(), /Kế hoạch mẫu 2027 \(đã duyệt\)/);
  for (const [k, v] of [['by', 'grp'], ['one', '0'], ['by', 'prj']]) { press(st, 'jview', `${k}_${v}`, ui); assert.equal(count(), 9); }
  const was = money(); press(st, 'jpl', '', ui); near(sum(st.feed.prj.rev), 0.24); near(sum(st.real.x1), 0.103); near(net() - before, (0.103 - 0.066) * 0.8); assert.deepEqual(planBy(st, 'goc').feed, st.feed); assert.ok(!unsaved(st));
  const sheets = actualSheet(compute(st), { ...st, a: actuals(st.real), act: { cash: sampleCash() } }); sheets.gap.forEach((g) => { if (g !== null) near(g, 0); });
  assert.deepEqual(readExtra(JSON.parse(JSON.stringify(st.x))).prj.pl, st.x.prj.pl); assert.deepEqual(readExtra(JSON.parse(JSON.stringify(st.x))).pl.goc, st.x.pl.goc);
  ui.dlg = OPEN.jpl(st.x, 'p5'); assert.equal(count(), 0); assert.equal(linkState(st, 'pl').stale, false); P.fin[0].act[14] += 7; assert.equal(count(), 1); assert.match(view(), /48\.000\.000 <i>→<\/i> <b>55\.000\.000/); assert.equal(linkState(st, 'pl').stale, true);
  ui.dlg = OPEN.jpl(st.x, 'p1'); assert.ok(ui.dlg.on.p1 && ui.dlg.on.p5 && !ui.dlg.on.p2); assert.match(view(), /\[DA\] [^<]+ · /); // a project handed over before stays in
  press(st, 'junpl', '', ui); assert.equal(JSON.stringify(st.real), real); assert.equal(money(), was); assert.equal(st.x.pl.goc, null);
  ui.dlg = OPEN.jpl(st.x, 'p5'); ui.dlg.to = 'p1'; press(st, 'jpl', '', ui); assert.equal(st.rev, 220); assert.equal(st.x.pl.cur, 'p1'); assert.deepEqual(st.plans[0].feed, st.feed); press(st, 'junpl', '', ui); assert.equal(st.plans[0].feed.prj, undefined);
  st.rev = 230; ui.dlg = OPEN.jpl(st.x, 'p5'); assert.match(view(), /<option value="now" selected/); press(st, 'jpl', '', ui); assert.equal(st.rev, 230); assert.equal(st.plans[0].feed.prj, undefined); // unsaved work is never replaced by default
  const old = readExtra({ ...st.x, prj: { ...st.x.prj, pl: { ids: ['p5'], basis: 'act', delay: [1, 1], sent: 'x' } } }); assert.equal('sent' in old.prj.pl, false);
  const [a, b] = st.x.prj.task; press(st, 'jup', `${b.id}_${a.id}`); assert.equal(st.x.prj.task[0], b); press(st, 'jup', `${b.id}_`); assert.equal(st.x.prj.task[0], b);
});

test('goods: names and supply settings are saved apart, bulk lines are checked, several can be deleted', () => {
  const st = fresh(), S = st.x.sup, g = S.items[0], keep = structuredClone(g), ui = { pick: {}, dlg: OPEN.sitem(st.x, g.id) }; ui.dlg.name = 'Tên mới'; press(st, 'sitem', '', ui); assert.deepEqual(g, { ...keep, name: 'Tên mới' });
  ui.dlg = OPEN.sbuy(st.x, g.id); ui.dlg.lot = '0'; press(st, 'sbuy', '', ui); assert.match(ui.dlg.err, /Lô/); ui.dlg.lot = '20'; press(st, 'sbuy', '', ui); assert.deepEqual(g, { ...keep, name: 'Tên mới', lot: 20 });
  ui.dlg = { list: `${g.code}; Trùng\nSP90; <b>x; Đồ uống; lon\nSP90; Lặp\n; thiếu mã\nSP91\tCà phê` }; const body = DIALOGS.smany(ui.dlg, null, { ...st, ui }).body; assert.doesNotMatch(body, /<b>x/); assert.equal(body.match(/class="bad"/g).length, 3);
  const n = S.items.length; press(st, 'smany', '', ui); assert.equal(S.items.length, n + 2); assert.deepEqual(readExtra(st.x).sup.items, S.items); ui.pick.sit = Object.fromEntries(S.items.slice(-2).map((v) => [v.id, true])); press(st, 'sdropmany', '', ui); assert.equal(S.items.length, n);
});

test('a sales forecast can be deleted once the plan no longer uses it', () => {
  const st = fresh(), S = st.x.sup; press(st, 'slock', 'f1'); st.x.sup.sent = { fc: 'f1', line: 'r1', mode: 'set', vals: [1, 1, 1], was: { rev: st.rev, rw: null }, rev: st.rev };
  S.orders = []; st.rw = {}; assert.match(press(st, 'sdrop', 'f1') ?? '', /P&L|kết chuyển/); assert.ok(S.fcs.some((f) => f.id === 'f1'));
  st.rw = null; press(st, 'sdrop', 'f1', { pick: {} }); assert.ok(!S.fcs.some((f) => f.id === 'f1'));
});

test('purchase plans: copy and delete in bulk; two closed plans for the same goods are reported', () => {
  const st = fresh(), ui = { pick: { ord: { o1: true } } }, S = st.x.sup;
  press(st, 'solock', 'o1', ui); assert.ok(S.orders[0].at); assert.equal(doubled(S).length, 0);
  press(st, 'socopy', '', ui); assert.equal(S.orders.length, 2); assert.equal(S.orders[1].lock, null); assert.equal(S.orders[1].at, ''); assert.equal(doubled(S).length, 0, 'a draft is only a trial');
  press(st, 'solock', 'o2', ui); const twice = doubled(S); assert.ok(twice.length); assert.deepEqual(twice[0][2].map((o) => o.id), ['o1', 'o2']);
  assert.match(DIALOGS.stwice({}, null, st).body, /SP01/); assert.equal(readExtra(JSON.parse(JSON.stringify(st.x))).sup.orders[1].at, S.orders[1].at);
  ui.pick.ord = { o2: true }; press(st, 'sodrop', '', ui); assert.deepEqual(S.orders.map((o) => o.id), ['o1']); assert.equal(doubled(S).length, 0);
});

test('an order opens, moves on and back; the list of a forecast against sales opens by code', () => {
  const x = sample(), st = { ...start(), x }, id = x.sup.pos[0].id;
  assert.match(DIALOGS.sdo(OPEN.sdo(x, id), null, st).body, /<table/); assert.equal(OPEN.sgather(x).id, 'o1');
  press(st, 'spost', `1_${id}`); assert.equal(x.sup.pos[0].st, 1); press(st, 'spost', `0_${id}`); assert.equal(x.sup.pos[0].st, 0);
  const f = x.sup.fcs.find((v) => v.span === 'past'), r = accuracy(forecast(x.sup, f)).rows[0], body = DIALOGS.sacc(OPEN.sacc(x, `${f.id}_${r.id}`), null, st).body;
  assert.ok(body.includes(r.real.toLocaleString('vi-VN'))); assert.match(DIALOGS.sacc({ ids: ['f9', 'i9'] }, null, st).body, /không còn/);
});

test('project money: a line can leave the cash forecast, a whole group can be picked and deleted', () => {
  const st = fresh(), P = st.x.prj.task[0], f = P.fin[0], ui = { pick: {}, dlg: {} }, was = f.cash, rest = P.fin.filter((v) => v.g !== 'dir').length;
  press(st, 'jcashy', `${P.id}_${f.id}`, ui); assert.equal(f.cash, !was); press(st, 'jcashy', `${P.id}_${f.id}`, ui); assert.equal(f.cash, was);
  press(st, 'jgpick', `${P.id}_dir`, ui); assert.deepEqual(Object.keys(ui.pick[`jk_${P.id}`]).sort(), P.fin.filter((v) => v.g === 'dir').map((v) => v.id).sort());
  press(st, 'jgdrop', `${P.id}_dir`, ui); assert.equal(P.fin.length, rest); assert.ok(P.fin.every((v) => v.g !== 'dir'));
});

test('supply works with P&L lines the owner made or merged', () => {
  try {
    setLines({ ...noCats(), add: [{ id: 'u1', name: 'Bán lẻ mới', group: 'rev', label: 'Chung' }] });
    const st = fresh(), before = compute(st).rev, ui = { dlg: { ...OPEN.ssend(st.x, 'f1'), line: 'u1' } }; press(st, 'slock', 'f1');
    assert.match(DIALOGS.ssend(ui.dlg, null, { ...st, ui }).body, /Bán lẻ mới/); press(st, 'ssend', '', ui); assert.ok(compute(st).rev > before);
    assert.equal(readExtra(JSON.parse(JSON.stringify(st.x))).sup.sent.line, 'u1');
    setLines({ ...noCats(), add: [{ id: 'u1', name: 'Bán lẻ mới', group: 'rev', label: 'Chung' }], into: { u1: 'r1' } });
    assert.doesNotMatch(DIALOGS.slink({}, null, { ...st, ui }).body, /undefined|đã xóa/); press(st, 'sunsend', ''); near(compute(st).rev, before);
  } finally { setLines(); }
});

test('every sample file has a filled row and comes back in without a fault', () => {
  const x = sample(), st = { ...start(), x, ui: firstUi() }, c = { m: compute(st), st, state: st, ui: st.ui };
  for (const k of ['sitem', 'shist', 'sfc', 'sorder', 'jprj', 'jfirm', 'jtask', 'jfin', 'kpi', 'staff', 'line', 'review']) {
    const { head, rows } = EXPORTS[k](x, st.ui, 'blank', c).tables[0], got = IMPORTS[k].read([head, ...rows], x, c);
    assert.ok(got.rows.length, k); assert.deepEqual(got.bad, [], k); assert.ok(rows[0].slice(2).some((v) => v !== null && v !== ''), `${k} is empty`);
  }
});

test('purchase orders: the button on every step leads to the list, even while a plan is open', () => {
  const st = fresh(), view = (ui, tab) => MODULES['cung-ung'].view(compute(st), { ...st, ui: { ...firstUi(), ...ui } }, tab, 1300), n = st.x.sup.pos.length;
  for (const tab of [0, 1, 2, 3]) assert.match(view({}, tab), new RegExp(`data-k="ui.s3v.po"[^>]*>🧾 Đơn đặt hàng \\(${n}\\)`));
  // A link to the address already on screen redraws nothing, so step 3 needs a button.
  assert.match(view({}, 2), /<button[^>]*data-k="ui\.s3v\.po"[^>]*>🧾/);
  assert.match(view({ s3: st.x.sup.orders[0].id, s3v: 'po' }, 2), /Gom từ bản/);
});

test('project money: the year tabs are the years of the project and the one on screen', () => {
  const st = fresh(), tabs = (jy) => [...MODULES['du-an'].view(compute(st), { ...st, ui: { ...firstUi(), prj: 'p5', jy } }, 7, 1300).matchAll(/data-k="ui\.jy\.(\d+)" aria-pressed/g)].map((x) => x[1]);
  assert.deepEqual(tabs('2027'), ['2027']); assert.deepEqual(tabs('2029'), ['2027', '2029']);
});
