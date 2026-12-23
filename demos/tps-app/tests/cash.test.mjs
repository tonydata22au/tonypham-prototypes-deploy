import test from 'node:test';
import assert from 'node:assert/strict';
import { setLines, LINES, start, compute, actuals, sampleActuals, sampleCash, flows, CASH } from '../public/model.js';
import { cashLines, roll, source, fromPnl, ACTIONS, EXPORTS, IMPORTS, READ, SAMPLE } from '../public/cashplan.js';
import { cashParts, sampleWc } from '../public/cash.js';
import { sample } from '../public/modules.js';
import { supply, cashOf } from '../public/supply.js';

const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`), sum = (v) => v.reduce((a, b) => a + b, 0), ALL = [...Array(12).keys()];
const world = (plan = {}) => { const s = { ...start(), ...plan, real: sampleActuals(), act: { cash: sampleCash() }, plans: [], x: { cf: SAMPLE.cf() } }; return s; };
const ctx = (s, ui = {}) => { const u = { mode: 'plan', cf: '', dlg: null, ...ui }; return { state: s, ui: u, m: compute(s), st: { ...s, a: actuals(s.real), ui: u }, stamp: () => 'now', nextId: (c, l) => c + (1 + Math.max(0, ...l.map((x) => Number(x.id.slice(1))))), sure: () => true, open() {} }; };

test('live forecast: lines add up to the money in, out and the balance, for any target', () => {
  for (const rev of [208.5, 180, 240]) { const c = ctx(world({ rev })), s = source(c.m, c.st), r = roll(s.lines, s.open); assert.ok(s.lines.every((l) => l.v.every((v) => v > -1e-9))); for (const i of ALL) { near(r.f.in[i], s.f.in[i]); near(r.f.out[i], s.f.out[i]); near(r.cash[i], c.m.cash[i]); near(r.invest[i], CASH.invest[i]); near(r.finance[i], CASH.finance[i]); } }
  const m = compute(start()), f = flows(m.cash, m.t.rev), p = cashParts({ rows: m.rows, tax: m.t.tax }, f, ALL); near(sum(p.in.map((x) => x[1])), sum(f.in)); near(sum(p.out.map((x) => x[1])), sum(f.out));
});
test('actual months without a balance count as nothing', () => { const c = ctx(world()), s = source(c.m, c.st, 'act'); assert.ok(cashLines(s, s.f).every((l) => l.v[11] === 0)); });
test('own copy: same figures at first, then edits stay in it while the live forecast follows the plan', () => {
  const s = world(); let c = ctx(s); ACTIONS.cfcopy(s.x, 'now', c); const mine = s.x.cf.list[0], id = mine.lines[0].id; near(source(c.m, c.st, 'plan', 'c1').cash[11], c.m.cash[11]);
  ACTIONS.cfset(s.x, { at: `${id}-0`, text: '5 tỷ' }, c); near(mine.lines[0].v[0], 5); assert.match(ACTIONS.cfset(s.x, { at: `${id}-0`, text: 'abc' }, c), /đồng/); near(mine.lines[0].v[0], 5);
  ACTIONS.cfpaste(s.x, { at: `cell.cfset.${id}-10`, text: '1.000.000.000\t2.000.000.000\t9\n3.000.000.000' }, c); near(mine.lines[0].v[11], 2); near(mine.lines[1].v[10], 3);
  s.rev = 230; c = ctx(s, { cf: 'c1' }); const end = source(c.m, c.st, 'plan', 'c1').cash[11]; assert.ok(Math.abs(end - source(c.m, c.st, 'plan', 'now').cash[11]) > 0.5);
  ACTIONS.cfstar(s.x, 'c1', c); ACTIONS.cfdel(s.x, 'c1', c); assert.deepEqual([s.x.cf.star, s.x.cf.list.length, c.ui.cf], ['now', 0, '']);
});
test('suggestion from the P&L: late collection moves money, never creates it after January, and tax is paid quarterly', () => {
  const m = compute(start()), now = fromPnl(m, { late: 1, part: 100, pay: 0 }), late = fromPnl(m, { late: 1, part: 60, pay: 1 }), v = (l, k) => l.find((x) => x.src === k).v;
  near(sum(v(now, 'r1')), sum(m.rows.r1)); near(v(late, 'r1')[4], m.rows.r1[4] * 0.6 + m.rows.r1[3] * 0.4); near(v(late, 'sup')[4], m.rows.c1[3] + m.rows.c3[3] + m.rows.c5[3]); near(v(now, 'tax')[3], sum(m.t.tax.slice(0, 3))); assert.equal(v(now, 'tax')[4], 0);
});
test('Excel goes out and comes back the same; damaged saves fall back', () => {
  const s = world(), c = ctx(s); ACTIONS.cfcopy(s.x, 'now', c); const was = structuredClone(s.x.cf.list[0].lines), t = EXPORTS.cf(s.x, c.ui, false, c).tables[0], read = IMPORTS.cf.read([t.head, ...t.rows]); assert.equal(read.bad.length, 0);
  IMPORTS.cf.apply(read.rows, s.x, c); s.x.cf.list[0].lines.forEach((l, i) => l.v.forEach((v, k) => near(v, was[i].v[k], 1e-8))); assert.equal(s.x.cf.list[0].lines.length, was.length);
  assert.deepEqual(READ.cf(structuredClone(s.x.cf)), s.x.cf); assert.deepEqual(READ.cf(null), SAMPLE.cf()); const bad = READ.cf({ star: 'c9', list: [{ id: 'c1', open: 'x', lines: [{ id: 'l1', act: '"', v: [NaN, -4, 2] }, { id: 'l1' }] }, { id: '<' }] }); assert.deepEqual([bad.star, bad.list.length, bad.list[0].lines.length, bad.list[0].lines[0].act, bad.list[0].lines[0].v.slice(0, 3)], ['now', 1, 1, 'kd', [0, 0, 2]]);
});
test('working capital sample covers twelve months', () => { assert.equal(Object.keys(sampleWc().per).length, 12); });

const shop = () => { const s = world(); s.x.sup = structuredClone(sample().sup); return s; }, end = (c, id) => source(c.m, c.st, 'plan', id).cash, pull = (s, id) => { const c = ctx(s, { cf: 'c1', dlg: { kind: 'cfpull', id } }); return [ACTIONS.cfpull(s.x, '', c), c.ui.dlg?.err]; };
test('purchase layer on a copy: only the difference from goods cost moves the balance, once, and removing it restores every figure', () => {
  const s = shop(), p = cashOf(supply(s.x.sup, 'o1')); ACTIONS.cfcopy(s.x, 'now', ctx(s)); const mine = s.x.cf.list[0], was = structuredClone(mine), before = end(ctx(s), 'c1');
  assert.ok(pull(s, 'o1')[0]); const c = ctx(s, { cf: 'c1' }), got = source(c.m, c.st, 'plan', 'c1'); near(before[11] - got.cash[11], sum(p.pay) - sum(p.cost)); near(sum(got.lines.find((l) => l.buy === 'o1').v), sum(p.pay)); near(end(c, 'now')[11], c.m.cash[11]);
  assert.match(pull(s, 'o1')[1], /Đã có/); s.x.sup.orders.push({ ...structuredClone(s.x.sup.orders[0]), id: 'o2', name: 'Bản khác' }, { ...structuredClone(s.x.sup.orders[0]), id: 'o3', name: 'Chưa chốt', lock: null }); assert.match(pull(s, 'o2')[1], /cùng một dự báo/); assert.match(pull(s, 'o3')[1], /chốt/); assert.equal(mine.buys.length, 1);
  s.x.sup.orders[1].fc = 'f9'; assert.ok(pull(s, 'o2')[0]); near(before[11] - end(ctx(s), 'c1')[11], 2 * (sum(p.pay) - sum(p.cost))); assert.deepEqual(READ.cf(structuredClone(s.x.cf)), s.x.cf);
  ACTIONS.cfdrop(s.x, 'o2', c); ACTIONS.cfdrop(s.x, 'o1', c); assert.deepEqual(mine, was);
});
test('purchase layer: the supplier cell keeps what was typed, a copy of a copy keeps the layer, Excel does not add it again, a small cell never goes below 0', () => {
  const s = shop(); ACTIONS.cfcopy(s.x, 'now', ctx(s)); pull(s, 'o1'); const c = ctx(s, { cf: 'c1' }), mine = s.x.cf.list[0], sup = mine.lines.find((l) => l.src === 'sup').id, cell = (i) => source(c.m, c.st, 'plan', 'c1').lines.find((l) => l.id === sup).v[i];
  ACTIONS.cfset(s.x, { at: `${sup}-11`, text: '5 tỷ' }, c); near(cell(11), 5); mine.lines.find((l) => l.id === sup).v[10] = 0.01; assert.equal(cell(10), 0);
  const was = end(c, 'c1'), n = mine.lines.length, t = EXPORTS.cf(s.x, c.ui, false, c).tables[0]; assert.match(IMPORTS.cf.apply(IMPORTS.cf.read([t.head, ...t.rows]).rows, s.x, c), /1 lớp/); assert.equal(mine.lines.length, n); end(c, 'c1').forEach((v, i) => near(v, was[i]));
  ACTIONS.cfcopy(s.x, 'c1', c); assert.deepEqual(s.x.cf.list[1].buys, mine.buys); near(end(c, 'c2')[11], was[11]);
});
test('a copy of a base that already holds the purchase plan has the same balance and cannot take it twice', () => {
  const s = shop(), feed = cashOf(supply(s.x.sup, 'o1')); s.x.sup.paid = 'o1'; s.feed = { ...s.feed, sup: feed }; const c = ctx(s); ACTIONS.cfcopy(s.x, 'now', c); end(c, 'c1').forEach((v, i) => near(v, c.m.cash[i])); assert.match(pull(s, 'o1')[1], /Đã có/);
});
test('category Excel: new names come in at 0, existing ones keep their amounts, bad rows are reported', () => {
  const s = shop(); ACTIONS.cfcopy(s.x, 'now', ctx(s)); const c = ctx(s, { cf: 'c1' }), mine = s.x.cf.list[0], was = structuredClone(mine.lines), t = EXPORTS.cflist(s.x, c.ui, false, c).tables[0]; assert.deepEqual([t.head.length, t.rows.length], [5, was.length]);
  const got = IMPORTS.cflist.read([t.head, ...t.rows, ['Đầu tư', 'Chi', 'Góp vốn liên doanh', '', '', 999], ['Đầu tư', 'Chi', 'góp vốn liên doanh'], ['Sai', 'Chi', 'X'], ['Đầu tư', 'Chi', '']]); assert.equal(got.bad.length, 2);
  assert.match(IMPORTS.cflist.apply(got.rows, s.x, c), /1 danh mục mới/); assert.deepEqual(mine.lines.slice(0, was.length), was); assert.deepEqual([mine.lines.length, sum(mine.lines.at(-1).v)], [was.length + 1, 0]); assert.match(IMPORTS.cflist.apply(got.rows, s.x, ctx(s)), /Hãy mở/);
});
test('sub-groups: create, move, rename, delete keep the money; copies, templates, Excel and saves keep the groups', () => {
  const s = world(); ACTIONS.cfcopy(s.x, 'now', ctx(s)); const c = ctx(s, { cf: 'c1', pick: {} }), f = s.x.cf.list[0], end = () => source(c.m, c.st, 'plan', 'c1').cash[11], was = end(), by = (n) => f.lines.find((l) => l.name === n), run = (k, dlg, a) => { c.ui.dlg = dlg; ACTIONS[k](s.x, a, c); return c.ui.dlg?.err; }, rent = by('Thuê mặt bằng & cửa hàng'), util = by('Điện, nước, viễn thông'), pay = by('Lương & bảo hiểm');
  assert.match(run('cfsub', { at: 'kd-out', name: 'Cửa hàng', on: {}, names: '' }), /ít nhất một/);
  assert.equal(run('cfsub', { at: 'kd-out', name: 'Cửa hàng', on: { [rent.id]: true, [util.id]: true }, names: 'Bảo vệ' }), undefined); near(end(), was); assert.deepEqual([rent.grp, util.grp, by('Bảo vệ').grp], ['Cửa hàng', 'Cửa hàng', 'Cửa hàng']);
  assert.match(run('cfsub', { at: 'kd-out', name: 'cửa hàng', on: { [pay.id]: true }, names: '' }), /đã có nhóm/);
  run('cfadd', { at: `kd-out-${rent.id}`, names: 'Vệ sinh' }); assert.equal(by('Vệ sinh').grp, 'Cửa hàng');
  c.ui.pick.cfc1 = { [pay.id]: true, [by('Thu xuất khẩu').id]: true }; run('cfmove', { to: '', name: 'CỬA HÀNG' }); assert.equal(pay.grp, 'Cửa hàng'); assert.equal(by('Thu xuất khẩu').grp, 'CỬA HÀNG'); assert.deepEqual(c.ui.pick.cfc1, {}); near(end(), was);
  run('cfgrp', { id: rent.id, name: 'Vận hành' }); assert.equal(f.lines.filter((l) => l.grp === 'Vận hành').length, 5); assert.equal(by('Thu xuất khẩu').grp, 'CỬA HÀNG');
  ACTIONS.cftag(s.x, `${rent.id}=Kênh Online`, c); ACTIONS.cftag(s.x, `${rent.id}=<b>`, c); assert.equal(rent.tag, 'Kênh Online');
  f.lines.push({ ...by('Bảo vệ'), id: 'l90', grp: '', v: Array(12).fill(0.002) }); // the same name in and out of a group
  const t = EXPORTS.cf(s.x, c.ui, false, c).tables[0], want = f.lines.map((l) => [l.name, l.grp, l.tag, ...l.v]), got = IMPORTS.cf.read([t.head, ...t.rows]); assert.deepEqual(got.bad, []); for (const l of f.lines) { l.grp = ''; l.v = Array(12).fill(0); }
  assert.match(IMPORTS.cf.apply(got.rows, s.x, c), /trong đó 0 dòng mới/); const key = (r) => r.map((v) => (typeof v === 'number' ? v.toFixed(6) : v)).join('|'); assert.deepEqual(f.lines.map((l) => key([l.name, l.grp, l.tag, ...l.v])).sort(), want.map(key).sort());
  assert.equal(IMPORTS.cf.apply(IMPORTS.cf.read([t.head.slice(0, 15), ...t.rows.map((r) => r.slice(0, 15))]).rows, s.x, c).includes(' 0 dòng mới'), true); assert.equal(rent.grp, 'Vận hành', 'an old file without the group column moves nothing');
  ACTIONS.cftpl(s.x, '', c); assert.ok(s.x.cf.tpl.some((l) => l.name === 'Bảo vệ' && l.grp === 'Vận hành')); ACTIONS.cfcopy(s.x, 'c1', c); assert.equal(s.x.cf.list[1].lines.find((l) => l.name === rent.name).grp, 'Vận hành');
  assert.deepEqual(READ.cf(structuredClone(s.x.cf)), s.x.cf); assert.equal(READ.cf({ list: [{ id: 'c1', lines: [{ id: 'l1', name: 'X', grp: { a: 1 }, tag: 'lạ' }] }] }).list[0].lines[0].grp, '');
  c.ui.cf = c.ui.cfo = 'c1'; ACTIONS.cfgrprm(s.x, rent.id, c); assert.equal(f.lines.filter((l) => l.grp === 'Vận hành').length, 0);
});
test('names of forecasts are unique, the opening balance can be typed, chosen lines can be deleted', () => {
  const s = world(), c = ctx(s, { pick: {} }); ACTIONS.cfcopy(s.x, 'now', c); ACTIONS.cfcopy(s.x, 'now', c); assert.deepEqual(s.x.cf.list.map((f) => f.name), ['Dự báo cơ sở (bản sao)', 'Dự báo cơ sở (bản sao 2)']);
  c.ui.dlg = { id: 'c2', name: 'dự báo cơ sở (BẢN SAO)' }; ACTIONS.cfname(s.x, '', c); assert.match(c.ui.dlg.err, /Đã có/); c.ui.dlg = { name: 'Dự báo cơ sở', from: 'now', open: '', min: '' }; ACTIONS.cfnew(s.x, '', c); assert.match(c.ui.dlg.err, /Đã có/);
  c.ui.cf = c.ui.cfo = 'c1'; const f = s.x.cf.list[0], before = source(c.m, c.st, 'plan', 'c1').cash[0]; near(f.open, 24, 24); const o = f.open; ACTIONS.cfopen(s.x, { text: '30 tỷ' }, c); near(source(c.m, c.st, 'plan', 'c1').cash[0], before - o + 30); assert.match(ACTIONS.cfopen(s.x, { text: 'x' }, c), /đồng/);
  c.ui.pick.cfc1 = { [f.lines[0].id]: true, [f.lines[1].id]: true }; const n = f.lines.length; ACTIONS.cfpickrm(s.x, '', c); assert.equal(f.lines.length, n - 2);
});
test("cash follows the owner's own P&L lines: an own line is counted, a merged line only once", () => {
  try {
    const base = compute(start()), all = (l) => sum(l.filter((q) => q.way === 'out').flatMap((q) => q.v)), args = { late: 0, part: 100, pay: 0 }, before = all(fromPnl(base, args));
    setLines({ add: [{ id: 'u1', name: 'Bảo vệ', group: 'opex', label: 'Chung (Global)' }], name: {}, label: {}, sub: {}, hide: [], into: { o3: 'o2' } });
    const m = compute(start()), rows = { ...m.rows, u1: Array(12).fill(0.1) }, got = fromPnl({ ...m, rows }, args); near(all(got), before + 1.2, 1e-6);
    near(sum(got.find((l) => l.src === 'oth').v), sum(m.rows.o9) + sum(m.rows.k2 ?? [0]) + 1.2); const f = flows(m.cash, m.t.rev), ls = cashLines({ rows, tax: m.t.tax }, f); near(sum(ls.filter((l) => l.way === 'out').flatMap((l) => l.v)), sum(f.out)); assert.ok(LINES.some((l) => l.id === 'u1'));
  } finally { setLines(); }
});
