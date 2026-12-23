import test from 'node:test';
import assert from 'node:assert/strict';
import { compute, start, setLine, revForProfit, parseNum, actuals, sampleActuals, emptyActuals, editCell, flows, LINES, CASH, PLAN, LIMITS, RATE } from '../public/model.js';

const near = (a, b, d = 0.05) => assert.ok(Math.abs(a - b) <= d, `${a} is not within ${d} of ${b}`);
const sum = (a) => a.reduce((x, y) => x + y, 0);

test('starting numbers equal the video', () => {
  const m = compute(start());
  near(m.profit, 10.55, 1e-9); near(m.breakEven, 166.7, 1e-9); near(m.capTotal, 63.8, 1e-9);
  near(m.revGrowth * 100, 15.2); near(m.profitGrowth * 100, 25.6); near(m.margin * 100, 5.1);
  near(m.safety * 100, 20.05); near(m.cum[11], 208.5, 1e-9);
  assert.deepEqual(m.cash.map((c) => +c.toFixed(1)), PLAN.cash);
  assert.deepEqual(m.needMonths, [1, 2, 8]); assert.equal(m.lowMonth, 2);
  assert.deepEqual(m.cashStatus.map((s) => s[0]).join(''), 'onntoootntoo');
  assert.deepEqual([m.kpi.customers, m.kpi.digital, m.kpi.content], [12000, 7500, 4500]);
  near(m.kpi.sellerA, 110, 1e-9); near(m.kpi.sellerB, 98.5, 1e-9);
  assert.deepEqual([m.paths.good[12], m.paths.base[12], m.paths.bad[12]], [19.6, 12.8, 4.6]);
  near(m.opsTotal.sales, 37.9, 1e-9); assert.equal(m.opsTotal.leads, 8410); assert.equal(m.opsTotal.people, 58);
  near(m.assets, 150.4, 1e-9); near(m.ratio, 0.92, 0.005);
  near((m.assets / PLAN.assets2026 - 1) * 100, 7.2); near((m.equity / PLAN.equity2026 - 1) * 100, 11);
  near((m.debt / PLAN.debt2026 - 1) * 100, 3.4); near(PLAN.debt2026 + PLAN.equity2026, PLAN.assets2026, 1e-9);
});

test('linked rules agree at any target', () => {
  for (const rev of [50, 120, 180, 250, 500]) for (const cap of [0, 18.5, 60]) {
    const m = compute({ rev, caps: [cap, ...PLAN.caps.slice(1)] });
    near(sum(m.monthly), rev, 1e-9);
    assert.equal(m.profit > 0, m.rev > m.breakEven, 'profit is positive exactly when above break-even');
    near(m.cash[11] - PLAN.cash[11], m.extra, 1e-9);
    near(revForProfit(m.profit, m), rev, 1e-9);
  }
});

test('profit target is kept inside the revenue range', () => {
  assert.equal(revForProfit(9999, start()), LIMITS.rev[1]);
  assert.equal(revForProfit(-9999, start()), LIMITS.rev[0]);
});

test('equity at or below zero has no debt ratio', () => {
  assert.equal(compute({ rev: 50, caps: [60, 60, 60, 60, 60, 60] }).ratio, null);
});

test('numbers are read the Vietnamese way', () => {
  assert.equal(parseNum('208,5'), 208.5); assert.equal(parseNum('208.5'), 208.5);
  assert.equal(parseNum('12.000'), 12000); assert.equal(parseNum('1.234,5'), 1234.5);
  assert.equal(parseNum('0.125'), 0.125); assert.equal(parseNum('-3,2'), -3.2);
  for (const bad of ['', 'abc', '1,2,3', '--1']) assert.equal(parseNum(bad), null);
});

const PLANS = [start(), { ...start(), rev: 50 }, { ...start(), rev: 500, caps: [60, 60, 60, 60, 60, 60] }, { ...start(), caps: [0, 0, 0, 0, 0, 0] }];

test('the P&L adds up to the plan, at any target and caps', () => {
  for (const plan of PLANS) {
    const m = compute(plan), t = m.t;
    near(sum(t.rev), plan.rev, 1e-9); near(m.profit, PLAN.profit + RATE * (plan.rev - PLAN.rev) - 0.8 * (sum(plan.caps) - sum(PLAN.caps)), 1e-9);
    if (m.breakEven > 0) near(m.profit, (plan.rev - m.breakEven) * m.contribution * 0.8, 1e-9); else assert.ok(m.profit >= plan.rev * m.contribution * 0.8 - 1e-9, 'no break-even means costs are covered from the first sale');
    for (const l of LINES) if (sum(plan.caps) > 5) assert.ok(m.rows[l.id].every((v) => v >= -1e-9), `${l.name} is below zero`);
    for (let i = 0; i < 12; i++) near(t.rev[i] - t.cogs[i] - t.opex[i] + t.fi[i] - t.fc[i] + t.oth[i] - t.tax[i], t.net[i], 1e-9);
  }
});

test('editing a cell moves the plan and nothing else', () => {
  const base = compute(start()), more = editCell(start(), 'r1', 0, base.rows.r1[0] + 1);
  const m = compute({ ...start(), ...more });
  near(m.rev, 209.5, 1e-9); near(m.rows.r1[0], base.rows.r1[0] + 1, 1e-9); near(m.rows.r2[5], base.rows.r2[5], 1e-9);
  const dear = { ...start(), ...editCell(start(), 'o4', 3, base.rows.o4[3] + 1) }, d = compute(dear);
  near(d.rows.o4[3], base.rows.o4[3] + 1, 1e-9); near(d.profit, 10.55 - 0.8, 1e-9); near(d.rev, 208.5, 1e-9);
  near(compute({ ...dear, rev: d.breakEven }).profit, 0, 1e-9);
  near(compute({ ...dear, ...editCell(dear, 'o4', 3, base.rows.o4[3]) }).profit, 10.55, 1e-9);
  near(compute({ ...dear, rev: revForProfit(20, dear) }).profit, 20, 1e-9);
  assert.equal(editCell(start(), 'r1', 0, 900), null);
});

test('an edited cost never goes below zero, and break-even follows', () => {
  let plan = start();
  for (let i = 0; i < 12; i++) plan = { ...plan, ...editCell(plan, 'c1', i, 0) };
  const low = { ...plan, rev: 120 }, m = compute(low);
  assert.ok(LINES.every((l) => m.rows[l.id].every((v) => v >= 0)));
  near(compute({ ...low, rev: m.breakEven }).profit, 0, 1e-6);
  near(compute({ ...low, rev: revForProfit(5, low) }).profit, 5, 1e-6);
});

test('cash changes in the month the profit changes', () => {
  const m = compute({ ...start(), ...editCell(start(), 'o4', 11, compute(start()).rows.o4[11] + 10) });
  for (let i = 0; i < 11; i++) near(m.cash[i], PLAN.cash[i], 1e-9);
  near(m.cash[11], PLAN.cash[11] - 8, 1e-9);
});

test('sample actuals match the source months and empty months count as missing', () => {
  const a = actuals(sampleActuals());
  [12.247, 13.5504, 14.98588, 15.81408, 16.606, 17.75445, 16.46382, 17.88612, 18.56624].forEach((v, i) => near(a.t.rev[i], v, 0.003));
  assert.deepEqual(a.has, Array.from({ length: 12 }, (_, i) => i < 9));
  const gap = sampleActuals(); gap.c1[2] = null;
  assert.equal(actuals(gap).has[2], false); assert.equal(actuals(gap).hasRev[2], true);
});

test('cash movements rebuild the balances', () => {
  const m = compute(start()), f = flows(m.cash, m.t.rev);
  near(CASH.open + sum(f.net), m.cash[11], 1e-9);
  f.net.forEach((v, i) => { near(f.in[i] - f.out[i], v, 1e-9); near(f.operate[i] + CASH.invest[i] + CASH.finance[i], v, 1e-9); });
  const part = flows([18, null, 5, ...Array(9).fill(null)], m.t.rev);
  assert.equal(part.net[1], null); assert.equal(part.net[2], null);
});

test('every screen and tab draws without a broken number, at laptop and phone width', async () => {
  const { SCREENS, screen } = await import('../public/views.js'), { MODULES, sample, firstUi } = await import('../public/modules.js'), { BLOCKS, PERIODS, readReports } = await import('../public/reports.js');
  const { readKpis } = await import('../public/kpi.js'), kpis = [...readKpis([{ id: 'k0', name: '<b>x', a: 'net', op: '/', b: 'rev', up: true, goal: null, on: true }, { id: 'k1', name: 'y', a: 'c1', op: '', b: '', up: false, goal: 80, on: true }]), ...readKpis([{ id: 'k2', name: '<b>c', f: '{{cash_end}} - {{ops_mcost}} * (2 + 1)', unit: 'đồng', vs: '', on: true }, { id: 'k3', name: 'bad', f: '{{nope}}' }])];
  const ui = (o) => ({ ...firstUi(), add: '1', ...o });
  const UI = [ui({}), ui({ view: 'diff', side: 'act', gran: 'm', metric: 'net', grp: 'fc', mode: 'act', kpi: 'k1', sim: { p: -20, v: 20, f: 30 }, months: Array.from({ length: 12 }, (_, i) => i > 8), sc: 's2', dep: 'mk', opsv: 'real', lib: 'ns', prj: '2', sup: 'stock', hk: '1', hd: '2' }), ui({ dep: 'ns', opsv: 'cmp', prj: '3', sup: 'pay', hk: '3' }), ui({ dep: 'kd', opsv: 'cmp', prj: '1', sup: 'gain', al: 'new', file: { name: '<b>x', rev: 1, reports: 1 } })];
  const full = { cash: Array(12).fill(5), kpi: Array(6).fill(null) }, none = { ...full, cash: Array(12).fill(null) };
  const pages = [...SCREENS.map((s) => [s.n, s]), ...Object.entries(MODULES)];
  for (const plan of PLANS) for (const [real, act, closed] of [[sampleActuals(), full, 8], [emptyActuals(), none, 0], [sampleActuals(12), full, 12]]) for (const u of UI)
    for (const [n, s] of pages) for (let tab = 0; tab < Math.max(1, s.tabs.length); tab++) for (const w of [313, 1000]) {
      const st = { ...plan, act, real, closed, ui: u, kpis, plans: [{ ...plan, id: 'p1', name: 'P', at: '<b>x' }], approved: [{ id: 'goc', from: 0 }, { id: 'p1', from: 6 }], trail: [{ at: '', text: '<b>x' }], goal: { dso: 45, dpo: 40, over: 20, recv: 0.8, dio: 60, turn: 6, inv: 1 }, done: [], locked: false, x: sample() };
      const at = tab + closed + UI.indexOf(u); st.x.rep = readReports({ list: [{ id: 'r1', role: ['now', 'ok', 'p1'][at % 3], label: ['all', 'Kênh Online'][at % 2], cmp: ['none', 'prev', 'goc', 'ok'][at % 4], blocks: [...Object.keys(BLOCKS), { k: 'cmp', ix: 'dso', gr: 'm', md: 'seq' }, { k: 'say', run: true, text: '<p>ok' }] }], tpl: [] }); st.x.rep.list[0].name = st.x.say.rev = st.x.set.company = '<b>x'; st.x.rep.list[0].period = PERIODS[at % 6][0];
      const html = screen(n, compute(plan), st, tab, w);
      assert.doesNotMatch(html, /NaN|undefined|Infinity|∞|\[object|<b>x/, `screen ${n} tab ${tab} revenue ${plan.rev}`);
    }
});

test('an untouched assumption matches the plan, and applying a scenario gives exactly its numbers', async () => {
  const { noLevers, assume, toPlan, longPlan, sampleLong, sampleScenarios } = await import('../public/plans.js');
  for (const plan of PLANS) {
    const m = compute(plan), same = assume(m, noLevers());
    near(same.net, m.profit, 1e-6); near(same.rev, m.rev, 1e-9);
    for (const v of sampleScenarios()) {
      const s = assume(m, v), next = toPlan(m, s);
      if (!next) { assert.ok(s.rev < 50 || s.rev > 500); continue; }
      const got = compute(next); near(got.profit, s.net, 1e-6); near(got.rev, s.rev, 1e-6);
      s.t.net.forEach((x, i) => near(got.t.net[i], x, 1e-6));
    }
  }
  const m = compute(start()), only = noLevers(); near(assume(m, only).bep, m.breakEven, 1e-6);
  for (const v of [{ price: 10 }, { cogs: 5 }, { volume: 18, opex: 22, cogs: 1, fin: 15 }, { opex: -10 }]) { // the preview promises what the plan shows after applying
    const s = assume(m, { ...only, ...v }), after = compute(toPlan(m, s));
    near(s.bep, after.breakEven, 1e-6); near(s.safety, after.safety, 1e-6); near(s.net, after.profit, 1e-6);
  }
  only.price = 10; only.months = Array.from({ length: 12 }, (_, i) => i === 0); near(assume(m, only).rev, m.rev + m.t.rev[0] * 0.1, 1e-9);
  const y = longPlan(m, sampleLong()); assert.equal(y.length, 3); near(y[0].net, m.profit, 1e-9); near(y[1].rev, m.rev * 1.15, 1e-9);
});

test('department plans follow their formulas and the live revenue', async () => {
  const { operate } = await import('../public/plans.js'), { sample } = await import('../public/modules.js');
  const st = { x: sample(), a: actuals(sampleActuals()) }, P = operate(compute(start()), st), R = operate(compute(start()), st, true);
  near(P.cust.month[0], 864, 1e-9); P.revkd.month.forEach((v, i) => near(v / P.plrev.month[i], 1, 1e-6)); near(P.plrev.year / 1e9, 208.5, 1e-6);
  near(P.cust.year * P.tx.year * P.ticket.year, P.revkd.year, 1);
  assert.equal(R.cust.n, 9); assert.equal(R.cust.month[10], null);
});

test('supply: units add up, stock balances and payments never lose an order', async () => {
  const { supply, spread, draftSupply: sampleSupply } = await import('../public/supply.js');
  for (const change of [(S) => S, (S) => { S.orders[0].level = 99; }, (S) => { S.orders[0].waste = 5; }, (S) => S.items.forEach((g, i) => { g.open = i * 90; })]) {
    const S = sampleSupply(); change(S); const D = supply(S);
    D.rows.forEach((r) => { near(r.open + r.come + sum(r.arrive) - sum(r.waste) - sum(r.sold), r.end[11], 1e-6); assert.ok(r.end.every((x) => x >= 0)); r.need.forEach((n, i) => near(n, r.sold[i] + r.lost[i], 1e-6)); });
    D.bySup.forEach((s) => near(sum(s.pay) + s.later, sum(s.buy), 1e-9));
  }
  assert.deepEqual(spread(10, [1, 1, 1]), [3, 4, 3]);
  const D = supply(sampleSupply()); near(D.rev, 1780.8, 1); near(D.cogs, 1245.6, 1);
});

test('projects start at the sample figures and move with their tasks', async () => {
  const { project, sampleProjects } = await import('../public/teams.js'), T = sampleProjects().task, a = project(0, T);
  near(a.prog, 0.64, 0.005); near(a.cpi, 0.805, 0.001); near(a.spi, 0.96, 0.001); assert.equal(a.done, 13); assert.equal(a.late, 1); assert.equal(T[0].tasks.length, 26);
  assert.deepEqual([1, 2, 3].map((k) => [project(k, T).done, project(k, T).late]), [[12, 2], [7, 7], [3, 11]]);
  T[0].tasks.forEach((t) => { t.done = 100; }); near(project(0, T).prog, 1, 1e-9); T[0].tasks.forEach((t) => { t.done = 0; }); assert.equal(project(0, T).prog, 0); assert.equal(project(0, T).eac, null);
});

test('damaged saved numbers fall back to the sample', async () => {
  const { readExtra, sample } = await import('../public/modules.js'), s = sample();
  for (const bad of [undefined, null, 5, 'x', [], { lev: { price: 'a', months: Array(12).fill(false), line: null }, scn: 'x', long: { years: 99, g: { rev: [1e9] } }, ops: { plan: { lead: [null, NaN] } }, sup: { level: 7, price: [-5] }, prj: { task: [[9]] }, hr: { score: { a: 1 } } }]) assert.deepEqual(readExtra(bad), s);
  const kept = readExtra({ scn: [{ id: 's9', name: '<i>', price: 5 }, { id: 's9' }, { id: 'zz' }], ops: { real: { lead: [null, 12] } }, hr: { lines: 5 } });
  assert.equal(kept.scn.length, 1); assert.equal(kept.scn[0].price, 5); assert.equal(kept.ops.real.lead[0], null); assert.equal(kept.ops.real.lead[1], 12);
});

const stateOf = async (real = sampleActuals()) => { const { sample } = await import('../public/modules.js'); return { ...start(), a: actuals(real), act: { cash: Array(12).fill(null) }, closed: 8, kpis: [], goal: { dso: 45, dpo: 40, over: 20, recv: 0.8, dio: 60, turn: 6, inv: 1 }, ui: { rep: 'r1' }, x: sample() }; };

/** A report with only the parts named, the way a save is read. */
const reportOf = async (blocks, more = {}) => (await import('../public/reports.js')).readReports({ list: [{ id: 'r1', name: 'x', blocks, ...more }] }).list[0];
test('a report carries the live plan into its tables, for every period', async () => {
  const { tablesOf, paper, BLOCKS, sampleTemplates, monthsOf } = await import('../public/reports.js'), st = await stateOf();
  assert.equal(sampleTemplates().length, 15); for (const t of sampleTemplates()) for (const b of t.blocks) assert.ok(BLOCKS[b.k], b.k);
  for (const rev of [208.5, 250]) for (const [period, n] of [['year', 12], ['ytd', 9], ['q3', 3]]) {
    const m = compute({ ...start(), rev }), idx = monthsOf(period, st), [fig, pl] = tablesOf(await reportOf(['fig', 'pl'], { period }), m, st);
    assert.equal(idx.length, n);
    near(fig.rows[0][1], sum(idx.map((i) => m.t.rev[i])) * 1e9, 1); near(pl.rows.at(-1).at(-1), sum(idx.map((i) => m.t.net[i])) * 1e9, 1);
    for (const r of pl.rows) assert.ok(r.length === 1 || r.length === n + 2);
  }
  st.approved = [{ id: 'goc', from: 0 }]; const m = compute({ ...start(), rev: 250 }), first = async (more) => tablesOf(await reportOf(['fig'], more), m, st)[0].rows[0];
  assert.ok((await first({}))[1] > (await first({ role: 'ok' }))[1], 'the approved budget does not move with the target');
  const one = await first({ label: 'Nhóm Điện máy' }); assert.equal(one[1] > 0 && one[1] < 250e9, true, 'one label shows only its own revenue');
  const print = paper(await reportOf(Object.keys(BLOCKS)), m, st, { print: true }); assert.doesNotMatch(print, /data-k|contenteditable|<select/, 'paper has no controls');
});

test('every comparison block works at every step', async () => {
  const { tablesOf, paper } = await import('../public/reports.js'), { metricsOf } = await import('../public/blocks.js'), m = compute(start());
  for (const st of [await stateOf(), await stateOf(emptyActuals())]) for (const [, l] of metricsOf(st)) for (const [ix] of l) for (const gr of ['m', 'q', 'y']) for (const md of ['in', 'seq']) {
    const r = await reportOf([{ k: 'cmp', ix, gr, md }]); assert.doesNotMatch(paper(r, m, st, { edit: true }), /NaN|undefined|Infinity|∞/, `${ix} ${gr} ${md}`);
    for (const t of tablesOf(r, m, st)) for (const row of t.rows) { assert.equal(row.length, t.head.length); for (const c of row) assert.ok(c === null || typeof c === 'string' || Number.isFinite(c) || Number.isFinite(c.p)); }
  }
});

test('text written in a report keeps simple formatting and nothing that can run', async () => {
  const { clean } = await import('../public/reports.js');
  assert.equal(clean('<p onclick="x()">a <b>b</b> <font color="#dc2626">c</font></p>'), '<p>a <b>b</b> <span style="color:#dc2626">c</span></p>');
  assert.equal(clean('<img src=x onerror=alert(1)><script>bad()</script><a href="javascript:x">y</a>'), 'y');
  assert.equal(clean('<b>open <i>both'), '<b>open <i>both</i></b>'); assert.equal(clean('</div></p>x'), 'x'); assert.equal(clean('<p><br></p>'), '');
  assert.equal(clean('<span style="background:url(x);color:rgb(1, 2, 3)">z</span>'), '<span style="color:rgb(1, 2, 3)">z</span>');
  assert.doesNotMatch(clean('<svg><style><img src=x onerror=1></style></svg><scr<script>ipt>1'), /<(?!\/?(p|b|i|br)\b)/);
  for (const t of ['a < b & c > d &amp; &lt;', '<ul><li>x</ul>y']) assert.equal(clean(clean(t)), clean(t), 'cleaning twice changes nothing');
});

test('saved reports, settings and remarks are checked', async () => {
  const { readExtra, sample } = await import('../public/modules.js');
  const x = readExtra({ rep: { list: [{ id: 'r2', name: 5, color: 2, period: 'z', role: 'q', logo: 'javascript:1', blocks: ['fig', 'cash', 'constructor', { id: 'b9', k: 'say', text: '<b onclick=1>a' }] }, { id: 'r2' }, { id: 'x' }], mine: [{ id: 'm1', name: 'Của tôi', blocks: ['pl'] }] }, set: { over: -1, safe: 12, off: { 'du-an': true, 'cai-dat': true, 1: true } }, say: { rev: 'a'.repeat(900) }, seen: { loss: 'x', bad: 5, __proto__: 'x' } });
  assert.equal(x.rep.list.length, 1); const [r] = x.rep.list; assert.deepEqual([r.name, r.color, r.period, r.role, r.logo, r.blocks.map((b) => b.k)], ['Báo cáo', '#0f766e', 'year', 'now', '', ['fig', 'dcash', 'say']]);
  assert.equal(r.blocks[2].text, '<b>a</b>'); assert.equal(new Set(r.blocks.map((b) => b.id)).size, 3); assert.equal(x.rep.tpl.length, 16); assert.equal(x.rep.tpl.at(-1).name, 'Của tôi');
  assert.deepEqual([x.set.over, x.set.safe, x.set.off, x.say.rev.length, x.seen], [5, 12, { 'du-an': true }, 600, { loss: 'x' }]);
  assert.deepEqual(readExtra(JSON.parse(JSON.stringify(sample()))), sample(), 'a save comes back unchanged');
  assert.deepEqual(readExtra({ rep: { list: [], mine: [] } }).rep.list, [], 'deleting every report sticks');
});

test('alerts follow the numbers, and a read alert returns when its numbers change', async () => {
  const { alerts, unread, ACTIONS } = await import('../public/insight.js'), st = await stateOf(), m = compute(start()), ids = (p, s = st) => alerts(compute(p), s).map((a) => a.id);
  assert.ok(ids(start()).includes('cash')); assert.ok(!ids(start()).includes('loss')); assert.equal(ids({ ...start(), rev: 150 })[0], 'loss');
  const empty = await stateOf(emptyActuals()); assert.ok(!alerts(m, empty).some((a) => ['rev', 'net'].includes(a.id) || /^[rc]-/.test(a.id)));
  ACTIONS.seen(st.x, 'cash', { m, st }); assert.ok(!unread(m, st).some((a) => a.id === 'cash')); assert.ok(unread(compute({ ...start(), rev: 190 }), st).some((a) => a.id === 'cash'));
  const plan0 = { ...start(), caps: [0, ...PLAN.caps.slice(1)] }; assert.ok(ids(plan0).some((i) => i.startsWith('c-o1')), 'spending with no plan is over plan'); assert.ok(alerts(compute(plan0), st).every((a) => !/∞|Infinity/.test(a.name + a.why)));
  assert.match(alerts(m, st).find((a) => a.id === 'cash').todo, /từ T2/);
  st.x.set.over = 100; assert.ok(!ids(start()).some((i) => i.startsWith('c-')));
});

test('exports: a valid Excel file, a Vietnamese CSV, and an HTML file only the password opens', async () => {
  const { xlsx, csv, html } = await import('../public/export.js'), t = [{ name: 'A/B', head: ['x', 'y'], rows: [['=1+1', 1234.5], ['a"<b', { p: 0.125 }], ['n', null]] }, { name: 'a:b', head: ['x'], rows: [] }];
  const { mkdtempSync, writeFileSync } = await import('node:fs'), { execFileSync } = await import('node:child_process'), { tmpdir } = await import('node:os');
  const file = `${mkdtempSync(`${tmpdir()}/tps-`)}/t.xlsx`; writeFileSync(file, Buffer.from(await xlsx(t).arrayBuffer()));
  const out = execFileSync('python3', ['-I', '-c', 'import sys,zipfile,xml.dom.minidom as d\nz=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None\n[d.parseString(z.read(n)) for n in z.namelist()]\nprint(z.read("xl/workbook.xml").decode(),z.read("xl/worksheets/sheet1.xml").decode())', file], { encoding: 'utf8' });
  assert.match(out, /name="A B".*name="a b 2"/); assert.match(out, /<v>1234.5<\/v>/); assert.match(out, /s="4"><v>0.125/);
  const text = Buffer.from(await csv(t).arrayBuffer()).toString('utf8'); assert.ok(text.startsWith('\ufeff"A/B"')); assert.match(text, /"'=1\+1";1234,5\r\n"a""<b";12,5%\r\n"n";/);
  assert.match(await (await html('<n>', '<p>secret</p>', 'p{}')).text(), /&lt;n&gt;.*secret/s);
  const locked = await (await html('n', '<p>secret</p>', '', 'mật khẩu')).text(), D = JSON.parse(locked.match(/const D=(\{.*?\})/)[1]), U = (x) => Buffer.from(x, 'base64'); assert.doesNotMatch(locked, /secret|<title>n</);
  const open = async (pw) => { const b = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']), k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: U(D.s), iterations: 600000, hash: 'SHA-256' }, b, { name: 'AES-GCM', length: 256 }, false, ['decrypt']); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: U(D.i) }, k, U(D.d))); };
  assert.match(await open('mật khẩu'), /secret/); await assert.rejects(open('sai'));
});

test('staff results roll up by difficulty to the strategy map, and survive saving', async () => {
  const { sampleTeam, team, readTeam } = await import('../public/strategy.js'), H = sampleTeam(), T = team(H), avg = (l) => l.reduce((a, x) => a + x.done, 0) / l.length;
  assert.equal(T.lines.length, 204);
  assert.deepEqual(readTeam(JSON.parse(JSON.stringify(H))), H);
  assert.ok(Math.abs(avg(T.lines) - 90) < 3);
});
test('handed-over numbers move profit and cash once, and undo exactly', () => {
  const base = compute(start()), y = (v) => Array(12).fill(v), feed = { prj: { rev: y(1), cost: y(0.6) }, prjCash: { in: y(1), out: y(0.6) } }, m = compute({ ...start(), feed });
  assert.ok(Math.abs(m.profit - base.profit - 12 * 0.4 * 0.8) < 1e-6);
  assert.ok(Math.abs(m.rev - base.rev - 12) < 1e-9);
  assert.ok(m.cash[11] > base.cash[11] && m.cash[11] - base.cash[11] < 12 * 0.4 + 1e-6);
  assert.deepEqual(compute({ ...start(), feed: {} }).cash, base.cash);
  const cost = base.rows.c1, moved = compute({ ...start(), feed: { sup: { pay: cost.map((_, i) => (i ? cost[i - 1] : 0)), cost } } });
  assert.equal(moved.profit, base.profit);
  assert.ok(Math.abs(moved.cash[11] - base.cash[11] - cost[11]) < 1e-6);
});
test('the approved budget is a chain of plans, each from its own month', async () => {
  const { approve, budgetParts, budget } = await import('../public/common.js'), p1 = { ...start(), rev: 220, id: 'p1', name: 'A' }, st = { plans: [p1], approved: [{ id: 'goc', from: 0 }] };
  assert.equal(approve(st.approved, 'goc', null), null);
  st.approved = approve(st.approved, 'p1', 6);
  assert.deepEqual(budgetParts(st).map((p) => [p.plan.id, p.from, p.to]), [['goc', 0, 5], ['p1', 6, 11]]);
  const b = budget(st), a = compute(start()), c = compute(p1);
  assert.ok(Math.abs(b.t.rev[5] - a.t.rev[5]) < 1e-9 && Math.abs(b.t.rev[6] - c.t.rev[6]) < 1e-9);
  assert.deepEqual(approve(st.approved, 'p1', 0).map((a) => a.id), ['goc', 'p1']); st.approved = approve(st.approved, 'p1', 0); assert.deepEqual(budgetParts(st).map((p) => [p.plan.id, p.from, p.to]), [['p1', 0, 11]]); // the covered plan stays on the list
});
test('replacing one revenue line sets that line and leaves the others', () => {
  const list = Array(12).fill(2), next = { ...start(), ...setLine(start(), 'r1', list) }, a = compute(start()), b = compute(next);
  b.rows.r1.forEach((v) => assert.ok(Math.abs(v - 2) < 1e-6));
  b.rows.r2.forEach((v, i) => assert.ok(Math.abs(v - a.rows.r2[i]) < 1e-6));
});

test('KPI formulas are read by hand, follow the plan, and refuse anything else', async () => {
  const { parseFormula, readKpis, sampleKpis, kpiData, kpiValue, kpiGoal } = await import('../public/kpi.js'), st = await stateOf(), m = compute(start()), D = kpiData(m, st), all = [...Array(12).keys()];
  const at = (f, extra = {}) => kpiValue({ f, src: '', agg: 'sum', ...extra }, D.plan, all);
  near(at('{{net_profit}} / {{revenue_total}} * 100'), (m.profit / m.rev) * 100, 1e-9);
  near(at('2 + 3 * (4 - 1) / 2'), 6.5, 1e-9); near(at('-{{ebit}} + {{ebit}}'), 0, 1e-3);
  assert.equal(at('{{ebit}} / 0'), null);
  near(at('{{cash_end}}'), m.cash[11] * 1e9, 1); near(at('{{ops_mcost}}') / 1e6, all.reduce((s, i) => s + (st.x.ops.plan.mlead[i] * st.x.ops.plan.cpl[i]) / 1e6, 0), 1e-6);
  for (const bad of ['', '{{ebit}} +', '(1', '1 2', 'alert(1)', '{{constructor}}', '{{ebit}} ** 2']) assert.ok(parseFormula(bad).err, bad);
  assert.equal(sampleKpis().length, 10);
  const [old, gone] = readKpis([{ id: 'k1', name: 'Biên', a: 'gross', op: '/', b: 'rev', up: true, goal: 40, on: true }, { id: 'k2', name: 'x', src: 'toString' }]);
  assert.equal(gone, undefined); assert.equal(old.f, '{{gross_profit}} / {{revenue_total}} * 100'); assert.equal(kpiGoal(old, D.plan, [3]), 40);
  const money = { ...sampleKpis()[0], goal: 100e9 }; near(all.reduce((s, i) => s + kpiGoal(money, D.plan, [i]), 0), 100e9, 1);
});
test('PDF with a password: a separate reader opens it with the password only', async () => {
  const { createHash, createCipheriv, createDecipheriv } = await import('node:crypto'), { pdf } = await import('../public/pdf.js');
  const jpg = new TextEncoder().encode('SECRET PICTURE'), file = Buffer.from(await (await pdf([{ jpg, w: 1, h: 1 }, { jpg, w: 1, h: 1, wide: true }], 'matkhau-2027')).arrayBuffer()), text = file.toString('latin1');
  assert.match(text, /^%PDF-2\.0/); assert.match(text, /\/Count 2/); assert.match(text, /\/R 6/); assert.doesNotMatch(text, /SECRET/);
  assert.equal(text.slice(Number(text.match(/startxref\n(\d+)/)[1])).slice(0, 4), 'xref');
  const get = (k) => Buffer.from(text.match(new RegExp(`/${k}<([0-9a-f]+)>`))[1], 'hex');
  const hash = (pass, salt) => { let k = createHash('sha256').update(pass).update(salt).digest(); for (let i = 1; ; i++) { const c = createCipheriv('aes-128-cbc', k.subarray(0, 16), k.subarray(16, 32)); c.setAutoPadding(false); const e = c.update(Buffer.concat(Array(64).fill(Buffer.concat([Buffer.from(pass), k])))); k = createHash(['sha256', 'sha384', 'sha512'][Number(BigInt(`0x${e.subarray(0, 16).toString('hex')}`) % 3n)]).update(e).digest(); if (i >= 64 && e.at(-1) <= i - 32) return k.subarray(0, 32); } };
  const U = get('U'), opens = (p) => hash(p, U.subarray(32, 40)).equals(U.subarray(0, 32));
  assert.ok(opens('matkhau-2027')); assert.ok(!opens('')); assert.ok(!opens('matkhau-2028'));
  const d = createDecipheriv('aes-256-cbc', hash('matkhau-2027', U.subarray(40, 48)), Buffer.alloc(16)); d.setAutoPadding(false); const key = d.update(get('UE'));
  const m = text.match(/DCTDecode\/Length (\d+)>>stream\n/), body = file.subarray(m.index + m[0].length, m.index + m[0].length + Number(m[1])), c = createDecipheriv('aes-256-cbc', key, body.subarray(0, 16));
  assert.equal(Buffer.concat([c.update(body.subarray(16)), c.final()]).toString(), 'SECRET PICTURE');
});
test('PDF pages: rows stay whole, table heads repeat, and nothing is lost', async () => {
  const { cutPages } = await import('../public/pdf.js'), rows = Array.from({ length: 30 }, (_, i) => [20 + i * 10, 30 + i * 10]);
  const pages = cutPages([{ y: 0, end: 320, wide: false }, { y: 320, end: 900, wide: true }], { cuts: rows.map((r) => r[0]), keep: rows, heads: [{ top: 10, bottom: 20, end: 320 }] }, () => 105);
  assert.deepEqual(pages.slice(0, 3).map((p) => [p.y, p.end, !!p.head]), [[0, 100, false], [100, 190, true], [190, 280, true]]);
  pages.reduce((at, p) => { assert.equal(p.y, at); assert.ok(p.end > p.y && p.end - p.y <= 105); return p.end; }, 0); assert.equal(pages.at(-1).end, 900);
});
test('Every PDF button opens the password window', async () => {
  const { DIALOGS } = await import('../public/reports.js'), src = await (await import('node:fs/promises')).readFile(new URL('../public/reports.js', import.meta.url), 'utf8');
  assert.equal(src.match(/out\.pdf/g).length, 1); // only the window's own button exports
  assert.match(DIALOGS.reppdf({ id: 'r1', lock: false }).body, /AES-256/); assert.doesNotMatch(DIALOGS.reppdf({ id: 'r1', lock: false }).body, /type="password"/);
  assert.equal(DIALOGS.reppdf({ id: 'r1', lock: true }).body.match(/type="password"/g).length, 2);
});
