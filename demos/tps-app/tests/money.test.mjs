import test from 'node:test';
import assert from 'node:assert/strict';
import { LINES, PLAN, start, compute, actuals, sampleActuals, sampleCash, parseMoney, flows } from '../public/model.js';
import { fillLine, limits, READ as PL } from '../public/pnl.js';
import { ground, play, toPlan } from '../public/scenario.js';
import { safe, ring, fmt } from '../public/charts.js';
import { drop } from '../public/ui.js';
import { cashParts, capital, READ as WC, ACTIONS as CASH } from '../public/cash.js';
import { answers } from '../public/money.js';
import { position, indirect, actualSheet, readBs, sampleBs, warnings, fitActual, OPEN26 } from '../public/position.js';
import { alerts } from '../public/insight.js';
import { ACTIONS, EXPORTS, IMPORTS, sample, firstUi } from '../public/modules.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`), add = (a) => a.reduce((x, y) => x + y, 0);
const state = (change = {}) => ({ ...start(), real: sampleActuals(), a: actuals(sampleActuals()), act: { cash: Array(12).fill(null) }, closed: 8, kpis: [], plans: [], approved: [{ id: 'goc', from: 0, at: '' }], goal: { dso: 45, dpo: 40, over: 20, recv: 0.8, dio: 60, turn: 6, inv: 1 }, ui: firstUi(), x: sample(), ...change });

test('fillLine keeps earlier months and refuses impossible values', () => {
  const row = [1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 4], rev = Array(12).fill(10);
  near(add(fillLine(row, rev, 'year', 30, 2).slice(2)), 30); assert.deepEqual(fillLine(row, rev, 'year', 30, 2).slice(0, 2), [1, 1]);
  assert.deepEqual(fillLine(row, rev, 'pct', 5, 0), Array(12).fill(0.5)); near(fillLine(row, rev, 'scale', 10, 11)[11], 4.4);
  for (const way of ['year', 'pct']) assert.equal(fillLine(row, rev, way, -1, 0), null); assert.equal(fillLine(row, rev, 'scale', -101, 0), null);
  near(add(fillLine(Array(12).fill(0), rev, 'year', 12, 0)), 12);
});
test('typed money: short forms work, a bare small number is refused', () => {
  near(parseMoney('350 tr'), 0.35); near(parseMoney('3,5 tỷ'), 3.5); near(parseMoney('1.200.000.000'), 1.2);
  for (const bad of ['350', 'abc', '']) assert.ok(!Number.isFinite(parseMoney(bad)), bad);
});
test('money in and out by source add up to the cash totals', () => {
  const m = compute(start()), f = flows(m.cash, m.t.rev);
  for (const idx of [[0], [3, 4, 5], [...Array(12).keys()]]) {
    const c = cashParts({ rows: m.rows, tax: m.t.tax }, f, idx);
    near(add(c.in.map((x) => x[1])), add(idx.map((i) => f.in[i])), 1e-6); near(add(c.out.map((x) => x[1])), add(idx.map((i) => f.out[i])), 1e-6);
  }
});
test('the balance sheet balances, and its cash is the cash forecast until an assumption changes', () => {
  for (const rev of [120, 187.65, 208.5, 260, 300]) {
    const st = state({ rev }), m = compute(st), check = () => { const p = position(m, st), f = indirect(m, p); for (let i = 0; i < 12; i += 1) { near(p.assets[i], p.total[i], 1e-6); near(f.end[i], p.cash[i], 1e-6); } return p; };
    const p = check(); if (p.over.every((v) => !v)) m.cash.forEach((v, i) => near(p.cash[i], Math.max(0, v), 1e-6));
    const v = st.x.bs.v[0]; v.day.ar[0] = 30; const q = check(); assert.ok(q.bal[11] > p.bal[11]); // customers pay sooner, so there is more cash
    v.capex[3] = 9; v.day.inv[5] = 120; v.wear = { how: 'pct', ids: [], pct: 2 }; v.oca[6] = 4; v.od[7] = 1; v.open.cap = 60; v.open.oca = 15.26; check();
  }
});
test('the opening balances add up to the 2026 totals and the actual sheets balance', () => {
  const O = OPEN26; near(O.cash + O.ar + O.inv + O.oca + O.fixed + O.ola, PLAN.assets2026); near(O.ap + O.sl + O.tax + O.od + O.ll, PLAN.debt2026);
  const st = state(); st.a = actuals(sampleActuals()); st.act = { cash: sampleCash() }; const a = actualSheet(compute(st), st);
  assert.equal(a.has.filter(Boolean).length, 9); a.gap.forEach((g) => { if (g !== null) near(g, 0, 1e-6); }); assert.ok(st.x.bs.real.oca.slice(0, 9).every((v) => v >= 0), String(st.x.bs.real.oca)); actualSheet(compute({ ...st, rev: 230 }), st).gap.forEach((g) => { if (g !== null) near(g, 0, 1e-6); });
});
test('old saves and broken values still give a usable financial position', () => {
  const old = { how: { ar: 'days' }, day: { ar: 5 }, lim: { now: 2 } }, a = readBs(old), b = readBs({ v: [null, { name: 7, day: { ar: [-1, 'x', 900] }, wear: { how: 'z', ids: ['zz', 'c4'], pct: 99 }, ok: true }, { ok: true }], real: { oca: ['a', 3] } });
  assert.equal(a.lim.now, 2); assert.equal(a.v.length, 2); assert.equal(b.v[0].day.ar[0], 45); assert.deepEqual(b.v[0].wear, { how: 'pl', ids: ['c4'], pct: 1 }); assert.equal(b.v.filter((v) => v.ok).length, 1); assert.equal(b.real.oca[1], 3);
  assert.deepEqual(readBs(JSON.parse(JSON.stringify(sampleBs()))), sampleBs());
});
test('working capital follows the target until the month is frozen', () => {
  const a = state(), b = state({ rev: 229.35 }), A = capital(compute(a), a, 11), B = capital(compute(b), b, 11); near(B.stock / A.stock, 1.1);
  const ctx = { ui: { ...a.ui, wm: '11' }, st: a, m: compute(a) }; CASH.wcown(a.x, '', ctx); assert.equal(a.x.wc.per[11].own, true);
  a.rev = 260; near(capital(compute(a), a, 11).stock, A.stock, 0.001);
});
test('a damaged save falls back instead of breaking', () => {
  for (const bad of [undefined, null, 5, 'x', {}, { per: { 99: {}, 11: { ar: 'no' } }, lim: null }]) assert.equal(typeof WC.wc(bad).per, 'object');
  const pl = PL.pl({ note: 7, cur: '<b>', warn: 'x', cap: 'y' }); assert.equal(pl.cur, 'goc'); assert.equal(pl.warn, 90); assert.equal(pl.cap.length, sample().pl.cap.length);
});
test('a label over its yearly limit raises one alert', () => {
  const st = state(), m = compute(st), i = limits(m, st)[0].i; st.x.pl.cap[i] = 1;
  const hit = alerts(m, st).filter((a) => a.id === 'cap'); assert.equal(hit.length, 1); assert.equal(hit[0].level, 'bad');
  st.x.pl.cap = st.x.pl.cap.map(() => 9999); assert.ok(!alerts(m, st).some((a) => a.id === 'cap'));
});
test('files this app exports can be imported again', () => {
  const st = state(), m = compute(st), ctx = { m, st, stamp: () => '', planOf: () => null, nextId: () => 'p1' };
  for (const name of ['pnl', 'ops', 'real']) {
    const t = EXPORTS[name](st.x, st.ui, false, ctx).tables[0], got = IMPORTS[name].read([t.head, ...t.rows].map((r) => r.map((c) => c ?? '')), st.x, ctx); assert.ok(got.rows.length > 0, `${name}: ${got.bad?.[0]}`);
  }
});
test('both balance sheets end the year with the same debt at any target', () => {
  for (const rev of [120, 208.5, 250, 300]) { const st = state({ rev }), m = compute(st), p = position(m, st); near(p.debt[11] - p.raise[11] - p.over[11], m.debt); }
});
test('applying a scenario keeps project money in months that have actual results', () => {
  const prj = { rev: Array(12).fill(8), cost: Array(12).fill(7) }, st = state({ feed: { prj } }), m = compute(st), g = ground(m, { ...st, ui: {} });
  const v = { price: 1, volume: 0, cogs: 0, opex: 0, fin: 0, months: Array(12).fill(true), line: Object.fromEntries(LINES.map((l) => [l.id, 0])) };
  const next = toPlan(m, play(m, g, v)); assert.deepEqual(next.feed.prj, prj); assert.ok(g.cut === 9);
});
test('names people type cannot become HTML in charts and lists', () => {
  assert.equal(safe('A & <b>"x"'), 'A &#38; &#60;b&#62;&#34;x&#34;'); assert.equal(safe(safe('A & B')), safe('A & B'));
  assert.ok(!ring([['<i>', 1, 'red']], 1, 'x', 'y').includes('<i>')); assert.ok(!drop('a', [['1', '<i>']], '1', '"><i>').includes('<i>'));
});
test('financial position: buttons change the right version, and Excel brings the same assumptions back', () => {
  const st = state(), m = compute(st), ctx = { m, st, ui: st.ui, state: st, sure: () => true }, run = (k, a) => ACTIONS[k](st.x, a, ctx), V = () => st.x.bs.v;
  run('fsday', '0-ar'); assert.equal(V()[0].day.ar[0], Math.round((OPEN26.ar / 181) * 365)); run('fswcm', '0=4'); assert.equal(V()[0].from, 4); run('fsday', '0-ar'); assert.equal(V()[0].day.ar[0], Math.round(capital(m, st, 4).dso)); run('fsopens', '0'); near(V()[0].open.ar, capital(m, st, 4).receivable); run('fswcm', '0=-1'); assert.equal(V()[0].from, -1); run('fsopens', '0'); assert.deepEqual(V()[0].open, OPEN26); run('fsline', '0-c4=0'); assert.deepEqual(V()[0].wear.ids, ['o6']); run('fsadd', '0-c4'); assert.equal(V()[0].wear.ids.length, 2); run('fswear', '0-pct=1'); assert.equal(V()[0].wear.how, 'pct');
  run('fsok', '1'); assert.equal(V()[1].ok, true); run('fscopy', '1'); assert.equal(V().filter((v) => v.ok).length, 1); run('fsdel', '2'); assert.equal(V().length, 2);
  V()[0].day.inv[4] = 33; V()[0].capex[2] = 1.25; V()[0].open.ar = 20.5; const want = structuredClone(V()[0]), t = EXPORTS.fs(st.x, st.ui, false, ctx).tables[0]; run('fsclear', '0');
  const got = IMPORTS.fs.read([t.head, ...t.rows].map((r) => r.map((c) => c ?? '')), st.x, ctx); assert.deepEqual(got.bad, []); IMPORTS.fs.apply(got.rows, st.x, ctx); for (const k of ['day', 'capex', 'open']) assert.deepEqual(V()[0][k], want[k]);
  assert.throws(() => IMPORTS.fs.read([['x']], st.x, ctx)); assert.equal(IMPORTS.fs.read([t.head, ['ngay_ar', '', '', 999]], st.x, ctx).bad.length, 1);
});

test('report editor: the unit switch changes the view only, and every listed block can be added', async () => {
  const { start, compute, sampleActuals, actuals, sampleCash } = await import('../public/model.js'), { MODULES, ACTIONS, sample, firstUi } = await import('../public/modules.js'), { tablesOf } = await import('../public/reports.js');
  const st = { ...start(), x: sample(), ui: firstUi(), goal: { dso: 45, dpo: 40, over: 20, recv: 0.8, dio: 60, turn: 6, inv: 1 }, act: { cash: sampleCash(), kpi: [] }, kpis: [], plans: [], approved: [{ id: 'goc', from: 0, at: '' }], closed: 8, real: sampleActuals() }; st.a = actuals(st.real);
  const m = compute(st), r = st.x.rep.list[0], draw = () => MODULES['bao-cao'].view(m, st, 1, 1300); st.ui.rep = r.id;
  const full = draw(), file = JSON.stringify(tablesOf(r, m, st)); assert.match(full, /208\.500\.000\.000/);
  st.ui.du = 'ty'; const short = draw(); assert.doesNotMatch(short, /208\.500\.000\.000/); assert.match(short, /208,5/);
  assert.equal(JSON.stringify(tablesOf(r, m, st)), file, 'exports stay in đồng');
  const keys = [...full.matchAll(/do\.repadd\.([\w:]+)/g)].map((x) => x[1]); assert.ok(keys.length > 30);
  for (const k of keys) { r.blocks = []; ACTIONS.repadd(st.x, k, { st, ui: st.ui, m, stamp: () => '' }); assert.equal(r.blocks.length, 1, k); }
  st.ui.bq = 'dòng tiền'; const some = [...draw().matchAll(/do\.repadd\./g)].length; assert.ok(some > 0 && some < keys.length);
});

test('financial position: a version can use any cash forecast, still balances, and other pages follow the approved one', async () => {
  const { start, compute, sampleActuals, actuals, sampleCash } = await import('../public/model.js'), { ACTIONS, sample, firstUi } = await import('../public/modules.js'), { position, planFor, readBs } = await import('../public/position.js');
  const st = { ...start(), x: sample(), ui: firstUi(), act: { cash: sampleCash(), kpi: [] }, plans: [], closed: 8, real: sampleActuals() }; st.a = actuals(st.real); const m = compute(st), base = position(m, st);
  st.x.cf.list = [{ id: 'c1', name: 'Bản vay thêm', buys: [], open: 21, min: 10, lines: [{ id: 'l1', name: 'Vay', act: 'tc', way: 'in', v: Array(12).fill(1) }] }];
  ACTIONS.fscash(st.x, '0=c1', { st, ui: st.ui, m }); assert.equal(st.x.bs.v[0].cf, 'c1'); st.x.bs.v[0].ok = true;
  const other = position(m, st), direct = position(planFor(st, st.x.bs.v[0], m), st, st.x.bs.v[0]);
  assert.deepEqual(other.cash, direct.cash); assert.notDeepEqual(other.assets, base.assets);
  other.assets.forEach((v, i) => assert.ok(Math.abs(v - other.debt[i] - other.equity[i]) < 1e-6));
  st.x.bs.v[0].pl = 'goc'; for (const tab of [0, 1, 2, 3, 4]) { const p = (await import('../public/views.js')).screen(7, m, { ...st, kpis: [], approved: [{ id: 'goc', from: 0 }], trail: [], done: [], goal: { dso: 45, dpo: 40, over: 20, recv: 0.8, dio: 60, turn: 6, inv: 1 } }, tab, 1000); assert.doesNotMatch(p, /NaN|undefined/); }
  assert.equal(readBs(structuredClone(st.x.bs)).v[0].cf, 'c1'); st.x.cf.list = []; assert.deepEqual(position(m, st).cash, base.cash);
});

test('every page reads the approved position from the plan it is built on', () => {
  const small = { ...start(), rev: 150 }, st = state({ plans: [{ id: 'p9', name: 'Nhỏ', ...small }] }), V = st.x.bs.v[0]; V.ok = true; V.pl = 'p9';
  const m = compute(st), p = position(m, st), lev = p.debt[11] / p.equity[11], card = answers(m, st).find((x) => x.id === '7');
  assert.ok(Math.abs(lev - m.ratio) > 0.05); assert.equal(card.tiles[3][1], `${fmt(lev, 2)} lần`);
  assert.deepEqual(warnings(m, st).find((w) => w.id === 'lev').v[11], lev);
});
test('sample balance sheets fit any actual results', () => {
  const st = state({ act: { cash: sampleCash().map((v, i) => (v === null ? null : v + (i % 2 ? 3 : -3))) } }); st.x.bs.real = fitActual(st);
  actualSheet(compute(st), st).gap.forEach((g) => { if (g !== null) near(g, 0, 1e-6); }); assert.ok(Object.values(st.x.bs.real).flat().every((v) => v === null || v >= 0));
});

test("the owner's own, renamed and merged P&L lines reach every page, KPI, depreciation and remark", async () => {
  const { setLines, sampleCash } = await import('../public/model.js'), { MODULES, EXTRA } = await import('../public/modules.js'), { kpiData, FIGS, parseFormula, sampleKpis } = await import('../public/kpi.js'), { wearIds } = await import('../public/position.js');
  try {
    setLines({ add: [{ id: 'u1', name: 'Bảo vệ', group: 'opex', label: 'Chung (Global)' }, { id: 'u2', name: 'Khấu hao xe', group: 'opex', label: 'Chung (Global)' }], name: { o1: 'Tiếp thị' }, label: {}, sub: {}, hide: [], into: { o6: 'u2', o3: 'o2' } });
    const s = state({ act: { cash: sampleCash(), kpi: Array(6).fill(null) }, trail: [], kpis: sampleKpis() }), m = compute(s); s.a = actuals(s.real); let pages = 0;
    for (const [id, mod] of Object.entries(MODULES)) for (const mode of ['plan', 'act', 'diff']) for (let tab = 0; tab < (mod.tabs?.length || 1); tab++) { const html = String(mod.view(m, { ...s, ui: { ...firstUi(), mode } }, tab, 1300)); assert.doesNotMatch(html, /NaN|undefined|Infinity/, `${id} tab ${tab} ${mode}`); pages++; }
    for (const [at, page] of Object.entries(EXTRA)) { const html = String(page.view(m, { ...s, ui: firstUi() }, 0, 1300)); assert.doesNotMatch(html, /NaN|undefined|Infinity/, at); pages++; } assert.ok(pages > 30);
    assert.equal(FIGS.o1.name, 'Tiếp thị'); assert.ok(parseFormula('{{u1}} / {{o6}}').run); assert.ok(parseFormula('{{u999}}').run, 'a deleted own line reads as no data'); assert.equal(kpiData(m, s).plan('u999')[0], null); assert.equal(FIGS.o6.name, 'Khấu hao xe');
    const cost = kpiData(m, s).plan('cost_total'); near(add(cost) / 1e9, add(m.t.cogs) + add(m.t.opex) + add(m.t.fc) + add(m.t.oe));
    assert.deepEqual(wearIds({ wear: { ids: ['c4', 'o6', 'u2'] } }), ['c4', 'u2']); assert.ok(alerts(m, s).every((a) => !/NaN|undefined/.test(a.name + a.why)));
  } finally { setLines(); }
});

test('screens start in the state the video shows', () => {
  const ui = firstUi(); assert.deepEqual([ui.befc, ui.fsm, ui.fsd, ui.kpi], ['0', 'plan', 'lite', '']);
});

test('a new report takes its cover line, comparison and colour from the template, and templates survive a save', async () => {
  const { ACTIONS: REP, readReports, sampleReports, COLORS } = await import('../public/reports.js');
  const x = { rep: sampleReports() }, go = (id, plans) => { REP.repnew(x, id, { ui: {}, state: { plans }, open() {}, stamp: () => '' }); return x.rep.list[0]; }, id = (name) => x.rep.tpl.find((t) => t.name === name).id;
  x.rep = readReports(JSON.parse(JSON.stringify(x.rep)));
  const a = go(id('Báo cáo điều hành tổng thể'), [{ id: 'p2', name: 'Ngân sách gốc 2027' }]); assert.deepEqual([a.cmp, a.color, a.sub], ['p2', COLORS[0], 'Bức tranh điều hành toàn diện: tổng quan, P&L, nhận định & giả định']);
  assert.equal(go(id('Báo cáo điều hành tổng thể'), []).cmp, 'ok'); assert.equal(go(id('So sánh liên kỳ — Vận hành & KPI'), []).cmp, 'prev'); assert.equal(go('blank', []).cmp, 'none');
  x.rep.tpl.push({ ...x.rep.tpl[0], id: 't900', name: 'Mẫu riêng', cmp: 'goc' }); assert.equal(go('t900', [{ id: 'p2', name: 'Ngân sách gốc 2027' }]).cmp, 'goc'); // a person's own choice of the sample plan stays
});

test('the executive summary compares plan and actual over the same months', async () => {
  const { tablesOf, readReports } = await import('../public/reports.js'), m = compute(start()), a = actuals(sampleActuals()), cash = sampleCash(), st = { ...start(), x: sample(), kpis: [], a, act: { cash, kpi: Array(6).fill(null) }, plans: [], approved: [], closed: 8, ui: firstUi() };
  const r = readReports({ list: [{ id: 'r1', name: 'x', blocks: ['exec'] }] }).list[0], [t] = tablesOf(r, m, st), nine = (v) => v.slice(0, 9).reduce((p, q) => p + q, 0);
  assert.equal(t.rows[0][1], Math.round(nine(m.t.rev) * 1e9)); assert.equal(t.rows[0][3], t.rows[0][2] - t.rows[0][1]); assert.equal(t.rows[3][2], Math.round(cash[8] * 1e9));
  assert.equal(tablesOf(r, m, { ...st, a: actuals(Array(12).fill(null)), act: { cash: Array(12).fill(null) } })[0].rows[0][2], null);
});
