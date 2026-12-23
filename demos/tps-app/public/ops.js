// Department operations: every department plans twelve months on shared indicators. Numbers are typed, calculated by one shared formula,
// or pulled one way from the P&L and the KPIs. Differences from the financial plan are shown; the approved numbers are never changed from here.
import { LINES, GROUPS, parseNum, homeOf } from './model.js';
import { fmt, MONTHS, combo, donut, spark } from './charts.js';
import { pct, signed, legend, field, sum, money, seg, esc, btn, drop, line, input, grid, upload, search } from './ui.js';
import { ALL, compare, reach, rate } from './common.js';

const ramp = (from, step, d = 2) => ALL.map((i) => Number((from + step * i).toFixed(d)));
const HAND = {
  lead: ramp(18000, 6000 / 11, 0), conv: [4.8, 4.88, 4.96, 5.05, 5.13, 5.21, 5.29, 5.37, 5.45, 5.54, 5.62, 5.7], tx: [1.6, 1.64, 1.67, 1.71, 1.75, 1.78, 1.82, 1.85, 1.89, 1.93, 1.96, 2], // Average order per month, worked out so that the business plan adds up to the P&L revenue.
  ticket: [8886166, 8947753, 9656901, 9394634, 9165117, 9066965, 8269756, 8192206, 8069914, 8133524, 8225360, 8494315], mar: [18, 18.18, 18.36, 18.55, 18.73, 18.91, 19.09, 19.27, 19.45, 19.64, 19.82, 20],
  mlead: ramp(1200, 81.82, 0), cpl: [180, 180, 170, 170, 170, 160, 160, 150, 150, 150, 140, 140].map((x) => x * 1e3), staff: ramp(110, 1.73, 0), wage: ramp(16e6, 18e4, 0),
};
// The shared indicators. parts: the formula, worked out in base units (đồng, share), so units never need converting by hand.
// year: how months add up. s(id) is a sum, w(a, b) a weighted sum, n the number of months; need lists what must be filled in that month.
const CORE = [
  ['kd', 'Kế hoạch kinh doanh', '#4f46e5', [
    { id: 'lead', name: 'KH tiềm năng', unit: 'người', kind: 'hand', d: 0, desc: 'Số khách hàng tiềm năng tiếp cận được trong kỳ.' },
    { id: 'conv', name: 'Tỷ lệ chuyển đổi', unit: '%', kind: 'hand', d: 2, desc: 'Tỷ lệ khách tiềm năng trở thành khách mua.', need: ['lead', 'cust'], year: (s) => (s('cust') / s('lead')) * 100 },
    { id: 'cust', name: 'Khách hàng', unit: 'người', kind: 'calc', d: 0, parts: ['lead', '*', 'conv'], desc: 'Số khách phát sinh mua = KH tiềm năng × tỷ lệ chuyển đổi.' },
    { id: 'tx', name: 'Số giao dịch / KH', unit: 'lần', kind: 'hand', d: 2, desc: 'Số lần giao dịch bình quân mỗi khách hàng.', need: ['cust', 'tx'], year: (s, w) => w('cust', 'tx') / s('cust') },
    { id: 'ticket', name: 'DT TB / giao dịch', unit: 'đồng', kind: 'hand', d: 0, desc: 'Doanh thu bình quân mỗi giao dịch.', need: ['revkd', 'cust', 'tx'], year: (s, w) => s('revkd') / w('cust', 'tx') },
    { id: 'plrev', name: 'Doanh thu (∑ P&L)', unit: 'đồng', kind: 'pl', d: 0, src: 't.rev', desc: 'Doanh thu kéo trực tiếp từ P&L (Kế hoạch & Thực đạt).' },
    { id: 'revkd', name: 'Doanh thu (kế hoạch KD)', unit: 'đồng', kind: 'calc', d: 0, parts: ['cust', '*', 'tx', '*', 'ticket'], desc: 'Doanh thu dựng từ khách hàng × số giao dịch × DT bình quân; đối soát với P&L.' },
    { id: 'mar', name: 'Tỷ suất lợi nhuận', unit: '%', kind: 'hand', d: 2, desc: 'Tỷ lệ lợi nhuận trên doanh thu.', need: ['prof', 'revkd'], year: (s) => (s('prof') / s('revkd')) * 100 },
    { id: 'prof', name: 'Lợi nhuận', unit: 'đồng', kind: 'calc', d: 0, parts: ['revkd', '*', 'mar'], desc: 'Lợi nhuận = doanh thu kế hoạch × tỷ suất lợi nhuận.' }]],
  ['mk', 'Kế hoạch marketing', '#0d9488', [
    { id: 'mlead', name: 'Số lead', unit: 'lead', kind: 'hand', d: 0, desc: 'Số khách tiềm năng do marketing tạo ra.' },
    { id: 'cpl', name: 'Chi phí / lead', unit: 'đồng', kind: 'hand', d: 0, low: true, desc: 'Chi phí marketing bình quân cho mỗi lead (càng thấp càng tốt).', need: ['mcost', 'mlead'], year: (s) => s('mcost') / s('mlead') },
    { id: 'mcost', name: 'Chi phí Marketing', unit: 'đồng', kind: 'calc', d: 0, low: true, parts: ['mlead', '*', 'cpl'], desc: 'Tổng chi phí marketing = số lead × chi phí mỗi lead.' },
    { id: 'kpirev', name: 'Doanh thu (◎ KPI)', unit: 'đồng', kind: 'pl', d: 0, src: 'k.rev', desc: 'Doanh thu kéo từ KPI tài chính (Mục tiêu & Thực tế).' },
    { id: 'mkshare', name: 'Chi phí Mkt / Doanh thu', unit: '%', kind: 'calc', d: 2, low: true, parts: ['mcost', '/', 'kpirev'], desc: 'Tỷ lệ chi phí marketing trên doanh thu (càng thấp càng tốt).', need: ['mcost', 'kpirev'], year: (s) => (s('mcost') / s('kpirev')) * 100 }]],
  ['ns', 'Kế hoạch nhân sự', '#be123c', [
    { id: 'staff', name: 'Số nhân sự', unit: 'người', kind: 'hand', d: 0, desc: 'Định biên nhân sự bình quân trong kỳ.', how: 'avg' },
    { id: 'wage', name: 'Lương bình quân', unit: 'đồng', kind: 'hand', d: 0, low: true, desc: 'Lương bình quân mỗi nhân sự.', need: ['pay', 'staff'], year: (s) => s('pay') / s('staff') },
    { id: 'pay', name: 'Chi phí lương', unit: 'đồng', kind: 'calc', d: 0, low: true, parts: ['staff', '*', 'wage'], desc: 'Tổng quỹ lương = số nhân sự × lương bình quân.' },
    { id: 'perhead', name: 'Doanh thu / nhân sự', unit: 'đồng', kind: 'calc', d: 0, parts: ['plrev', '/', 'staff'], desc: 'Năng suất = doanh thu P&L / số nhân sự.', need: ['plrev', 'staff'], year: (s, w, n) => (s('plrev') / s('staff')) * n }]],
];
const SHARED = Object.fromEntries(CORE.flatMap(([, , , rows]) => rows.map((r) => [r.id, r]))), HANDS = Object.keys(HAND);
/** The standard departments as [id, name, colour, [[indicator, name, unit, kind, decimals]]]; reports and KPIs read these. */
export const DEPTS = CORE.map(([id, name, color, rows]) => [id, name, color, rows.map((r) => [r.id, r.name, r.unit, r.kind, r.d])]);
export const sampleOps = () => ({
  plan: Object.fromEntries(HANDS.map((k) => [k, [...HAND[k]]])),
  // Actual inputs are sample numbers for nine months, within 6% of the plan.
  real: Object.fromEntries(HANDS.map((k, j) => [k, HAND[k].map((x, i) => (i > 8 ? null : Number((x * (1 + [-3, 2, -5, 4, 1, -2, 5, -6, 3][(i + j * 2) % 9] / 100)).toFixed(Number.isInteger(x) ? 0 : 2))))])),
  deps: CORE.map(([id, name, color, rows]) => ({ id, name, color, ids: rows.map((r) => r.id) })), own: [], board: {}, undo: null, u: 'đồng',
});

// ---------- Calculation ----------
const BASE = { '%': 0.01, 'nghìn': 1e3, 'triệu': 1e6, 'tỷ': 1e9 }, base = (u) => BASE[u] ?? 1, isCash = (u) => u === 'đồng' || base(u) >= 1e3, OPS = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b }, SIGN = { '+': '+', '-': '−', '*': '*', '/': '÷' };
const PEOPLE = ['người', 'khách']; // counted, so a result is always a whole number
const metrics = (st) => ({ ...SHARED, ...Object.fromEntries(st.x.ops.own.map((r) => [r.id, r])) });
const PL = { 't.rev': 'Tổng Doanh Thu', 't.cogs': 'Tổng Giá Vốn', 't.gross': 'Lợi Nhuận Gộp', 't.opex': 'Tổng Chi Phí Hoạt Động', 't.ebit': 'EBIT', 't.fc': 'Chi Phí Tài Chính', 't.net': 'Lợi Nhuận Ròng' };
/** Name of a P&L source. Lines can be renamed or merged, so it is looked up each time; empty for a line that is gone. */
const plName = (src) => { if (Object.hasOwn(PL, src)) return PL[src]; const l = LINES.find((x) => x.id === homeOf(String(src).slice(2))); return String(src).startsWith('r.') && l ? `${GROUPS[l.group]}: ${l.name}` : ''; };
const KPI = { 'k.rev': 'Tổng Doanh Thu', 'k.net': 'Lợi nhuận ròng', 'k.gm': 'Biên lợi nhuận gộp', 'k.nm': 'Biên lợi nhuận ròng' }, isKpi = (r) => r.kind === 'pl' && r.src.startsWith('k.');
const pull = (src, i, t, rows) => { const [from, k] = src.split('.'); return from === 'r' ? (rows[k]?.[i] ?? 0) * 1e9 : k === 'gm' ? t.gross[i] / t.rev[i] : k === 'nm' ? t.net[i] / t.rev[i] : t[k][i] * 1e9; };
/** at(id, month) and over(id, months). A month without its inputs is null and never counts as zero. */
function measure(m, st, real) {
  const M = metrics(st), src = st.x.ops[real ? 'real' : 'plan'], t = real ? st.a.t : m.t, rows = real ? st.a.rows : m.rows, memo = new Map(), ok = (x) => (Number.isFinite(x) ? x : null);
  const at = (id, i) => {
    const key = `${id}.${i}`; if (memo.has(key)) return memo.get(key); memo.set(key, null); // null first: a formula that refers to itself gives no number
    const r = M[id]; let v = null;
    if (r?.kind === 'hand') v = src[id]?.[i] ?? null;
    else if (r?.kind === 'pl') v = real && !st.a.has[i] ? null : pull(r.src, i, t, rows) / base(r.unit);
    else if (r) { const xs = r.parts.filter((_, j) => j % 2 === 0).map((k) => { const x = at(k, i); return x === null ? null : x * base(M[k].unit); }); if (!xs.includes(null)) v = xs.slice(1).reduce((a, b, j) => OPS[r.parts[j * 2 + 1]](a, b), xs[0]) / base(r.unit); if (v !== null && PEOPLE.includes(r.unit)) v = Math.round(v); }
    v = ok(v); memo.set(key, v); return v;
  };
  const over = (id, months) => {
    const r = M[id]; if (!r) return null; const full = months.filter((i) => [id, ...(r.need ?? [])].every((k) => at(k, i) !== null)); if (!full.length) return null;
    const s = (k) => sum(full.map((i) => at(k, i))); return ok(r.year ? r.year(s, (a, b) => sum(full.map((i) => at(a, i) * at(b, i))), full.length) : r.how === 'avg' ? s(id) / full.length : r.how === 'ratio' ? (s(r.parts[0]) * base(M[r.parts[0]].unit)) / (s(r.parts[2]) * base(M[r.parts[2]].unit)) / base(r.unit) : s(id));
  };
  return { M, at, over };
}
/** Values of every indicator per month and for the year; n is the number of months that have a value. */
export function operate(m, st, real) {
  const { M, at, over } = measure(m, st, real);
  return Object.fromEntries(Object.keys(M).map((id) => { const month = ALL.map((i) => at(id, i)); return [id, { month, year: over(id, ALL), n: month.filter((v) => v !== null).length }]; }));
}
/** Which indicators must agree with the financial plan, and the typed numbers that can be scaled to get there. */
const RECON = { revkd: { to: 'Doanh thu (∑ P&L)', src: ['t.rev'], by: ['lead', 'tx', 'ticket'] }, mcost: { to: 'Marketing & Quảng cáo (P&L)', src: ['r.o1'], by: ['mlead', 'cpl'] }, pay: { to: 'Lương bán hàng, quản lý và kho vận (P&L)', src: ['r.o2', 'r.o3', 'r.c2'], by: ['wage', 'staff'] } }, LIMIT = 0.05;
const goalOf = (m, id) => ALL.map((i) => sum([...new Set(RECON[id].src.map((s) => (s.startsWith('r.') ? `r.${homeOf(s.slice(2))}` : s)))].map((s) => pull(s, i, m.t, m.rows))));
function gaps(m, st, P, ids) { return ids.filter((id) => RECON[id] && P[id].year !== null).map((id) => { const goal = sum(goalOf(m, id).filter((_, i) => P[id].month[i] !== null)); return { id, plan: P[id].year, goal, d: goal > 0 ? P[id].year / goal - 1 : 0 }; }); }
/** New values of one typed indicator so that its result equals the financial plan every month. */
export function allot(m, st, id, by) { const P = operate(m, st), goal = goalOf(m, id); return st.x.ops.plan[by].map((v, i) => { const now = P[id].month[i]; return v === null || !(now > 0) ? v : Number(((v * goal[i]) / now).toFixed(SHARED[by].d === 0 ? 0 : 4)); }); }

// ---------- Shared bits ----------
// Under 1 triệu the full đồng is shown, so a cost of 180.000 does not become 0 tr.
const cash = (v) => (Math.abs(v) < 1e6 ? `${fmt(v, 0)} đ` : Math.abs(v) < 1e8 ? `${fmt(v / 1e6, 1)} tr` : money(v / 1e9));
const show = (x, d) => (x === null || x === undefined ? '—' : fmt(x, Math.abs(x) >= 1000 ? 0 : d)), say = (r, v) => (v === null ? '—' : isCash(r.unit) ? cash(v * base(r.unit)) : r.unit === '%' ? `${fmt(v, 1)}%` : `${show(v, Math.min(r.d, 1))} ${r.unit}`);
const trim = (s) => s.replace(/,(\d*?)0+$/, (_, d) => (d ? `,${d}` : '')); // 4,80 reads 4,8 and 5,00 reads 5
const deps = (st) => st.x.ops.deps, current = (st) => deps(st).find((d) => d.id === st.ui.dep) ?? deps(st)[0], short = (n) => n.replace(/^Kế hoạch (.)/, (_, c) => c.toUpperCase());
const chip = (r) => (r.kind === 'hand' ? '<span class="op-kind hand">✎ Nhập tay</span>' : r.kind === 'calc' ? '<span class="op-kind calc">ƒ Công thức 🔒</span>' : `<span class="op-kind pull">${isKpi(r) ? '◎ KPI' : '∑ P&L'} 🔒</span>`);
const formula = (r, M) => (r.kind === 'calc' ? `= ${r.parts.map((p, i) => (i % 2 ? SIGN[p] : `[${esc(M[p]?.name ?? 'đã xóa')}]`)).join(' ')}` : r.kind === 'pl' ? `← Kéo LIVE từ ${isKpi(r) ? `KPI · ${KPI[r.src]}` : `P&L · ${plName(r.src) || 'dòng đã xóa'}`}` : '');
const gapChip = (g) => (!g ? '' : Math.abs(g.d) > LIMIT ? `<span class="pill warn">▲ lệch ${signed(g.d * 100)}%</span>` : '<span class="pill ok" title="Kế hoạch của phòng khớp với P&L">✓ khớp</span>');
const emptyAll = (st) => `<section class="card op-empty"><h3>Chưa có phòng ban nào</h3><p>Thêm phòng ban đầu tiên, hoặc lấy lại bộ mẫu 3 phòng và 18 chỉ số.</p><div>${btn('dlg.opdep', '＋ Phòng ban', 'main', st.locked)}${btn('do.opsample', '↺ Lấy lại bộ mẫu', '', st.locked)}</div></section>`;

// ---------- Department plans ----------
/** The formula tree: inputs on the left, each result one column to the right of what feeds it. */
function drivers(dep, P, M) {
  const ids = [], add = (id) => { if (M[id] && !ids.includes(id)) { ids.push(id); (M[id].parts ?? []).forEach((p, i) => i % 2 || add(p)); } }; dep.ids.forEach(add); if (!ids.length) return '<p class="fine op-tree">Phòng này chưa có chỉ số nào.</p>';
  const feeds = (id) => [...new Set((M[id].parts ?? []).filter((p, i) => i % 2 === 0 && M[p]))], seen = {}, depth = (id) => { if (seen[id] === undefined) { seen[id] = 0; seen[id] = feeds(id).length ? 1 + Math.max(...feeds(id).map(depth)) : 0; } return seen[id]; }; // 0 first, so a loop ends
  const cols = []; for (const id of ids) (cols[depth(id)] ??= []).push(id); const W = 184, H = 50, X = 244, Y = 67, tall = Math.max(...Array.from(cols, (c) => c?.length ?? 0)) * Y, at = {}; cols.forEach((c, x) => c.forEach((id, y) => { at[id] = [x * X + 4, (tall - c.length * Y) / 2 + y * Y + 9]; }));
  const cut = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t), look = (r) => (r.kind === 'hand' ? ['hand', '✎', 'nhập'] : r.kind === 'calc' ? ['calc', 'ƒ', 'tính'] : isKpi(r) ? ['pull', '◎', 'kéo KPI'] : ['pull', '∑', 'kéo P&amp;L']);
  const wires = ids.flatMap((id) => feeds(id).map((k) => { const [a, b] = at[k], [c, d] = at[id]; return `<path d="M${a + W} ${b + H / 2}C${a + W + 30} ${b + H / 2} ${c - 30} ${d + H / 2} ${c} ${d + H / 2}"/>`; })).join('');
  const nodes = ids.map((id) => { const r = M[id], [x, y] = at[id], [cls, mark, from] = look(r); return `<g class="${cls}" transform="translate(${x} ${y})"><title>${esc(r.name)}: ${say(r, P[id].year)}</title><rect width="${W}" height="${H}" rx="8"/><rect class="bar" width="4" height="${H}" rx="2"/><text x="15" y="20">${esc(cut(r.name, 21))}</text><text class="u" x="15" y="36">${r.unit} · ${from}</text><text class="v" x="${W - 11}" y="${H - 6}" text-anchor="end">${show(P[id].year, Math.min(r.d, 1))}</text><circle cx="${W - 11}" cy="10" r="7"/><text class="m" x="${W - 11}" y="13" text-anchor="middle">${mark}</text></g>`; }).join('');
  return `<div class="op-tree"><p><span class="op-kind hand">✎</span> Nhập tay <span class="op-kind pull">∑</span> Kéo P&L 🔒 <span class="op-kind pull">◎</span> Kéo KPI 🔒 <span class="op-kind calc">ƒ</span> Công thức</p><div class="scroll" tabindex="0" role="region" aria-label="Cây công thức"><svg width="${cols.length * X - 44}" height="${tall + 8}" role="img" aria-label="Chỉ số nào nuôi chỉ số nào">${wires}${nodes}</svg></div></div>`;
}
function planPage(m, st) {
  const dep = current(st); if (!dep) return emptyAll(st);
  const off = st.locked, ui = st.ui, view = ui.opsv, P = operate(m, st), R = operate(m, st, true), { M, over } = measure(m, st), O = view === 'real' ? R : P, G = Object.fromEntries(gaps(m, st, P, dep.ids).map((g) => [g.id, g]));
  const used = new Set(dep.ids.flatMap((id) => M[id].parts ?? [])), rows = dep.ids.map((id) => M[id]).filter((r) => ui.opsrc === 'all' || (ui.opsrc === 'kpi' ? isKpi(r) : ui.opsrc === 'pl' ? r.kind === 'pl' && !isKpi(r) : r.kind === ui.opsrc)), picked = dep.ids.filter((id) => ui.pick.op?.[id]), file = view === 'real' ? 'real' : 'plan';
  const body = rows.map((r) => {
    const last = r.kind === 'calc' && !used.has(r.id), text = formula(r, M), seen = ALL.filter((i) => R[r.id].month[i] !== null), cmp = (a, p) => rate(reach(a, p, !r.low));
    const cells = ALL.map((i) => (r.kind === 'hand' ? field(`x.ops-${file}-${r.id}-${i}`, O[r.id].month[i], `${esc(r.name)} ${MONTHS[i]}, ${r.unit}`, off, 0) : `<b>${show(O[r.id].month[i], r.d)}</b>`));
    const name = `<div><i aria-hidden="true">${last ? '◆' : { hand: '○', calc: '▣', pl: '∑' }[r.kind]}</i><b>${esc(r.name)}${r.low ? ' <span class="low-mark" title="Càng thấp càng tốt">▼</span>' : ''}</b>${chip(r)}${r.kind === 'hand' ? '' : `<small>🔒 ${r.kind === 'pl' ? 'chỉ đọc' : 'tự tính'}</small>`}${gapChip(G[r.id])}${/^m\d/.test(r.id) ? `<button type="button" class="pen" data-k="dlg.opm.${r.id}" aria-label="Sửa chỉ số ${esc(r.name)}" ${off ? 'disabled' : ''}>✎</button>` : ''}</div>${text ? `<code>${text}</code>` : ''}`;
    if (view === 'cmp') { const layer = (t, cells, yr) => `<th scope="row" class="lay">${t}</th>${cells.map((c) => `<td>${c}</td>`).join('')}<td class="yr">${yr}</td>`, v = (O, y) => [ALL.map((i) => trim(show(O[r.id].month[i], r.d))), `<b>${trim(show(y, r.d))}</b>`];
      return `<tr class="${r.kind} lay-a"><th scope="rowgroup" rowspan="3">${name}</th><td class="un" rowspan="3">${r.unit}</td>${layer('Mục tiêu', ...v(P, P[r.id].year))}</tr><tr class="${r.kind}">${layer('Thực đạt', ...v(R, R[r.id].year))}</tr><tr class="${r.kind} lay-c">${layer('% Đạt', ALL.map((i) => (R[r.id].month[i] === null ? '—' : cmp(R[r.id].month[i], P[r.id].month[i]))), seen.length ? cmp(R[r.id].year, over(r.id, seen)) : '—')}</tr>`; }
    return `<tr class="${r.kind} ${last ? 'last' : ''}"><td class="ck"><input type="checkbox" data-k="pick.op.${r.id}" aria-label="Chọn ${esc(r.name)}" ${ui.pick.op?.[r.id] ? 'checked' : ''}></td><th scope="row">${name}</th><td class="un">${r.unit}</td>${cells.map((c) => `<td>${c}</td>`).join('')}<td class="yr"><b>${show(O[r.id].year, r.d)}</b></td></tr>`;
  }).join('');
  const open = ui.optree === 'open';
  const undo = st.x.ops.undo, g = Object.values(G);
  return `<div class="op-bar"><div class="op-pills" role="group" aria-label="Phòng ban">${deps(st).map((d) => `<span class="op-pill" style="--c:${d.color}"><button type="button" data-k="ui.dep.${d.id}" aria-pressed="${d === dep}"><i></i>${esc(d.name)} <small>${d.ids.length} chỉ số</small></button><button type="button" class="pen" data-k="dlg.opdep.${d.id}" aria-label="Sửa ${esc(d.name)}" ${off ? 'disabled' : ''}>✎</button></span>`).join('')}${btn('dlg.opdep', '＋ Phòng ban', 'op-add', off || deps(st).length >= 12)}</div><div class="op-right"><button type="button" class="btn op-bin" data-k="do.opdrop.${dep.id}" aria-label="Xóa ${esc(dep.name)}" ${off ? 'disabled' : ''}>${ui.del === `dep${dep.id}` ? `Xóa ${esc(dep.name)}?` : '🗑'}</button>${btn('do.opwipe.all', ui.del === 'opall' ? 'Xóa số của mọi phòng?' : '🧹 Xóa số toàn bộ', '', off)}${btn('do.opnone', ui.del === 'opnone' ? 'Xóa hết phòng ban?' : '🗑 Xóa tất cả phòng ban', 'red-line', off)}</div></div>
    <section class="card slab op-card"><header><div class="tools"><h3><i class="sc-dot" style="background:${dep.color}"></i>${esc(dep.name)} · 12 tháng</h3>${seg('opsv', [['plan', 'Kế hoạch'], ['real', 'Thực đạt'], ['cmp', 'So sánh %Đạt']], view)}${btn('dlg.oplib', '＋ Từ thư viện', '', off)}</div><div class="tools">${drop('ui.opsrc', [['all', 'Tất cả Nhãn'], ['hand', 'Nhập tay'], ['calc', 'Công thức'], ['pl', 'Kéo từ P&L'], ['kpi', 'Kéo từ KPI']], ui.opsrc, 'Lọc theo nguồn số')}${btn('do.opwipe.dep', ui.del === 'opdep' ? `Xóa ${file === 'real' ? 'thực đạt' : 'kế hoạch'} của phòng?` : '🧹 Xóa số (giữ chỉ số)', '', off || view === 'cmp')}${btn('xls.ops.blank', '⤓ Excel mẫu')}${upload('ops', '⬇ Nhập Excel', off || view === 'cmp')}${btn('xls.ops', '⬆ Xuất Excel')}${btn('dlg.opm', '＋ Tạo mới', 'main', off)}</div></header>
    ${picked.length ? `<p class="hint"><b>Đã chọn ${picked.length} chỉ số.</b> ${btn('do.opout', ui.del === 'opout' ? 'Bấm lần nữa để gỡ' : 'Gỡ khỏi phòng này', 'tiny', off)} <span>Chỉ số vẫn còn trong Thư viện.</span></p>` : ''}
    ${view === 'cmp' ? '<p class="hint plain-hint">Chế độ chỉ xem — % Đạt = Thực đạt / Kế hoạch (theo chiều tốt của chỉ số).</p>' : view === 'real' ? '<p class="hint plain-hint">Đang nhập <b>Thực đạt</b> — chỉ số kéo tự lấy cột thực tế của P&L/KPI nguồn.</p>' : ''}
    ${rows.length ? `<div class="scroll op-table" tabindex="0" role="region" aria-label="${esc(dep.name)}, 12 tháng"><table class="${view === 'cmp' ? 'cmp' : ''}"><thead><tr>${view === 'cmp' ? '' : `<td class="ck"><input type="checkbox" data-k="pick.op.${rows.map((r) => r.id).join(',')}" aria-label="Chọn tất cả chỉ số" ${rows.every((r) => ui.pick.op?.[r.id]) ? 'checked' : ''}></td>`}<th scope="col">Chỉ số</th><th scope="col">Đơn vị</th>${view === 'cmp' ? '<th scope="col">Lớp</th>' : ''}${MONTHS.map((t) => `<th scope="col">${t}</th>`).join('')}<th scope="col" title="% Đạt cả năm chỉ so trên các tháng đã có đủ thực đạt">Cả năm</th></tr></thead><tbody>${body}</tbody></table></div>` : `<div class="none"><i>＋</i><b>${dep.ids.length ? 'Không có chỉ số nào từ nguồn này.' : 'Phòng này chưa có chỉ số.'}</b><p>Lấy từ Thư viện chỉ số hoặc bấm Tạo mới.</p></div>`}</section>
    <section class="card slab"><header><div class="tools"><h3>🌳 Cây công thức (driver)</h3><small>Nhìn thấy logic: chỉ số nhập/kéo → chỉ số tính → kết quả. Chấm góc = nguồn.</small></div>${btn(open ? 'ui.optree.shut' : 'ui.optree.open', open ? '▾ Thu gọn' : '▸ Mở cây')}</header>${open ? drivers(dep, P, M) : ''}</section>
    ${g.length || undo ? `<section class="card slab"><header><div class="tools"><h3>⚖️ Đối soát với kế hoạch tài chính</h3><small>Chỉ để thấy chỗ lệch. Số P&L đã duyệt không bao giờ bị đổi từ trang này.</small></div>${undo ? btn('do.opundo', `↩ Hoàn tác phân bổ (${esc(M[undo.by].name)})`, '', off) : ''}</header>${g.length ? grid(['Chỉ số của phòng', 'Kế hoạch phòng', 'Đối soát với', 'Kế hoạch tài chính', 'Chênh lệch', 'Trạng thái', 'Phân bổ'], g.map((q) => [esc(M[q.id].name), say(M[q.id], q.plan), RECON[q.id].to, say(M[q.id], q.goal), `${say(M[q.id], q.plan - q.goal)} (${signed(q.d * 100)}%)`, Math.abs(q.d) <= LIMIT ? '<span class="pill ok">✓ khớp</span>' : `<span class="pill warn">▲ lệch</span>${undo?.id === q.id ? '<small>P&L hoặc số của phòng đã đổi sau khi phân bổ</small>' : ''}`, btn(`dlg.opallot.${q.id}`, '⇣ Phân bổ từ P&L', 'tiny', off)]), 'op-recon', [2]) : ''}</section>` : ''}`;
}

// ---------- Library ----------
function library(m, st) {
  const M = metrics(st), dep = current(st), q = (st.ui.opq ?? '').trim().toLowerCase(), hit = (r) => !q || `${r.name} ${r.desc}`.toLowerCase().includes(q), off = st.locked;
  const groups = [...CORE.map(([id, name, color, rows]) => [id, short(name), color, rows]), ...(st.x.ops.own.length ? [['own', 'Tự tạo', '#b45309', st.x.ops.own]] : [])].map(([id, name, color, rows]) => [id, name, color, rows.filter(hit)]).filter(([, , , rows]) => rows.length);
  return `<section class="card slab"><header><div class="tools"><h3>📒 Thư viện chỉ số</h3><small>Danh mục chuẩn các chỉ số vận hành (Tên · Đơn vị · Mô tả). Bấm <b>＋ Thêm</b> để đưa một chỉ số vào phòng ban đang mở. Sửa số ở tab <b>📅 Kế hoạch phòng ban</b>.</small></div></header><div class="op-find">${search('opq', st.ui.opq, '🔎 Tìm theo tên hoặc mô tả…')}<div>${dep ? `<label>Thêm vào: ${drop('ui.dep', deps(st).map((d) => [d.id, d.name]), dep.id, 'Phòng nhận chỉ số', false, 'strong-pick')}</label>` : '<span>Chưa có phòng ban để thêm vào.</span>'}${btn('dlg.opm', '＋ Tạo mới', 'main', off)}</div></div>
    ${groups.length ? `<div class="scroll op-lib" tabindex="0" role="region" aria-label="Thư viện chỉ số"><table><thead><tr><th scope="col">Chỉ số</th><th scope="col">Đơn vị</th><th scope="col">Mô tả</th><th scope="col">Thêm</th></tr></thead><tbody>${groups.map(([id, name, color, rows]) => { const shut = st.ui.opfold[id] && !q; return `<tr class="grp"><th colspan="4" scope="rowgroup"><button type="button" data-k="do.opfold.${id}" aria-expanded="${!shut}"><span>${shut ? '▸' : '▾'}</span><i class="sc-dot" style="background:${color}"></i>${name}<span class="pill">${rows.length} chỉ số</span></button></th></tr>${shut ? '' : rows.map((r) => `<tr><th scope="row">${esc(r.name)}</th><td>${r.unit}</td><td>${esc(r.desc)}${r.kind === 'hand' ? '' : `<code>${formula(r, M)}</code>`}</td><td>${id === 'own' ? `${btn(`dlg.opm.${r.id}`, '✎ Sửa', 'tiny', off)}<button type="button" class="btn tiny" data-k="do.opkill.${r.id}" aria-label="Xóa chỉ số ${esc(r.name)}" ${off ? 'disabled' : ''}>${st.ui.del === r.id ? 'Xóa?' : '🗑'}</button>` : ''}${!dep ? '' : dep.ids.includes(r.id) ? '<span class="pill ok">✓ đang dùng</span>' : btn(`do.opin.${r.id}`, '＋ Thêm', '', off)}</td></tr>`).join('')}`; }).join('')}</tbody></table></div>` : '<div class="none"><b>Không tìm thấy chỉ số nào.</b><p>Thử từ khác, hoặc tạo chỉ số mới.</p></div>'}</section>`;
}

// ---------- Dashboard ----------
const TYPES = { num: ['🔢', 'Thẻ số', 'Một chỉ số, có đường 12 tháng'], trend: ['📈', 'Xu hướng 12 tháng', 'Tối đa 4 chỉ số'], rank: ['📋', 'Xếp hạng cả năm', 'Tối đa 4 chỉ số'], donut: ['🍩', 'Cơ cấu tiền cả năm', 'Chỉ số tính bằng tiền'], bars: ['📊', 'Kế hoạch và Thực đạt', 'Một chỉ số, theo tháng'] }, TINT = ['#4f46e5', '#0d9488', '#d97706', '#be123c'];
function defaults(st, dep) {
  const pair = { kd: ['revkd', 'prof'], mk: ['mcost', 'mkshare'], ns: ['pay', 'perhead'], all: ['revkd', 'pay'] }[dep], ids = dep === 'all' ? pair : deps(st).find((d) => d.id === dep)?.ids ?? [], two = (pair ?? []).every((k) => dep === 'all' || ids.includes(k)) && pair ? pair : ids.slice(-2);
  if (!two.length) return []; const cash = { mk: ['mcost', 'kpirev'], ns: ['pay', 'plrev'], all: ['revkd', 'mcost', 'pay'] }[dep] ?? two;
  return [...two.map((k) => ['num', [k]]), ['trend', dep === 'mk' || dep === 'ns' ? [two[0]] : two], ['rank', cash], ['donut', cash], ['bars', [two[0]]]].map(([type, list], i) => ({ id: `w${i + 1}`, type, ids: list, name: '' }));
}
const boardOf = (st, dep) => st.x.ops.board[dep] ?? defaults(st, dep), inView = (st) => (deps(st).some((d) => d.id === st.ui.opview) ? st.ui.opview : st.ui.opview === 'all' || !deps(st).length ? 'all' : deps(st)[0].id);
function dashboard(m, st, tab, w) {
  if (!deps(st).length) return emptyAll(st);
  const on = inView(st), ids = on === 'all' ? [...new Set(deps(st).flatMap((d) => d.ids))] : deps(st).find((d) => d.id === on).ids, A = measure(m, st), B = measure(m, st, true), M = A.M, P = operate(m, st), R = operate(m, st, true), off = st.locked, ui = st.ui;
  const bad = gaps(m, st, P, ids).filter((g) => Math.abs(g.d) > LIMIT), G = Object.fromEntries(bad.map((g) => [g.id, g])), board = boardOf(st, on), half = w > 900 ? w / 2 - 28 : w, months = (id) => ALL.filter((i) => R[id].month[i] !== null), hitRate = (id) => (months(id).length ? reach(B.over(id, months(id)), A.over(id, months(id)), !M[id].low) : null);
  const paint = (q) => {
    const list = q.ids.filter((id) => M[id]), r = M[list[0]]; if (!r) return '<p class="fine">Chỉ số của biểu đồ này không còn. Bấm ⚙️ để chọn lại.</p>';
    if (q.type === 'num') return `<div class="op-num"><div>${chip(r)}${G[r.id] ? `<span class="pill warn">▲ ${signed(G[r.id].d * 100)}%</span>` : ''}</div><strong>${show(P[r.id].year, r.d)} <small>${r.unit}</small></strong><p>${r.year || r.how === 'avg' || r.how === 'ratio' ? 'Bình quân' : 'Cộng dồn'} cả năm · Kế hoạch <span>% Đạt ${rate(hitRate(r.id))}</span></p>${P[r.id].n ? spark(P[r.id].month, '#4f46e5', `${esc(r.name)}: 12 tháng`) : ''}</div>`;
    if (!list.some((id) => P[id].n)) return '<p class="fine">Chưa có số kế hoạch để vẽ.</p>';
    const axis = (v) => (isCash(r.unit) ? (v ? cash(v * base(r.unit)) : '0') : fmt(v, Math.abs(v) < 10 && v % 1 ? 1 : 0));
    if (q.type === 'trend') { const same = list.filter((id) => M[id].unit === r.unit); return `${combo(half, { labels: MONTHS, h: 250, axis, fit: [0], unit: r.unit, d: 1, label: 'Xu hướng 12 tháng', lines: same.map((id, i) => [esc(M[id].name), TINT[i], P[id].month]) })}${legend(same.map((id, i) => [TINT[i], esc(M[id].name)]))}${same.length < list.length ? `<p class="fine">Chỉ vẽ chung các chỉ số cùng đơn vị ${r.unit}.</p>` : ''}`; }
    if (q.type === 'rank') { const top = Math.max(...list.map((id) => Math.abs((P[id].year ?? 0) * base(M[id].unit))), 1e-9); return `<ul class="op-rank">${[...list].sort((a, b) => (P[b].year ?? 0) * base(M[b].unit) - (P[a].year ?? 0) * base(M[a].unit)).map((id) => `<li><span>${esc(M[id].name)}</span><div><i style="width:${(Math.abs((P[id].year ?? 0) * base(M[id].unit)) / top) * 100}%;background:${TINT[list.indexOf(id)]}"></i></div><b>${show(P[id].year, M[id].d)} <small>${M[id].unit}</small></b></li>`).join('')}</ul>`; }
    if (q.type === 'donut') { const cash = list.filter((id) => isCash(M[id].unit) && P[id].year > 0); return cash.length ? donut(cash.map((id) => [esc(M[id].name), P[id].year * base(M[id].unit), TINT[list.indexOf(id)]]), 'Cơ cấu tiền cả năm') : '<p class="fine">Biểu đồ này chỉ nhận chỉ số tính bằng tiền và lớn hơn 0.</p>'; }
    return `${combo(half, { labels: MONTHS, h: 250, axis, unit: r.unit, d: 1, label: `${esc(r.name)}: kế hoạch và thực đạt`, bars: [['Kế hoạch', '#c7d2fe', P[r.id].month], ['Thực đạt', '#4338ca', R[r.id].month]] })}${legend([['#c7d2fe', 'Kế hoạch'], ['#4338ca', 'Thực đạt']])}`;
  };
  const head = (q) => q.name || (q.type === 'num' || q.type === 'bars' ? `${q.type === 'bars' ? 'Kế hoạch và Thực đạt: ' : ''}${M[q.ids[0]]?.name ?? 'Chỉ số đã xóa'}` : TYPES[q.type][1]);
  const box = (name, value, icon, c) => `<section class="card tile op-tile" style="--c:${c}"><div><h3 class="label">${name}</h3><strong>${value}</strong></div><i aria-hidden="true">${icon}</i></section>`;
  return `<div class="op-bar"><div class="op-seg" role="group" aria-label="Phòng ban trên dashboard">${[...deps(st).map((d) => [d.id, `<i class="sc-dot" style="background:${d.color}"></i>${esc(d.name)}`]), ['all', '▦ Tất cả']].map(([v, t]) => `<button type="button" data-k="ui.opview.${v}" aria-pressed="${v === on}">${t}</button>`).join('')}</div><div class="op-right"><small>💾 Bố cục tự lưu</small>${btn('do.opclear', ui.del === 'opclear' ? 'Xóa hết biểu đồ?' : '🗑 Xóa tất cả biểu đồ', 'red-line', off || !board.length)}${btn('do.opboard', ui.del === 'opboard' ? 'Về bố cục mặc định?' : '↺ Mặc định', '', off || !st.x.ops.board[on])}${btn('dlg.opw', '＋ Thêm biểu đồ', 'main', off || board.length >= 12)}</div></div>
    <div class="tiles op-tiles">${box('Chỉ số trong khung nhìn', ids.length, '📊', '#4f46e5')}${box('Cảnh báo lệch', bad.length, '⚠', bad.length ? '#dc2626' : '#047857')}${box('Nguồn kéo 🔒', ids.filter((id) => M[id].kind === 'pl').length, '∑', '#2563eb')}${box('Biểu đồ trên bảng', board.length, '🧩', '#7c3aed')}</div>
    ${bad.length ? `<section class="card op-warn"><h3>⚠ ${bad.length} chỉ số đang lệch quá ngưỡng đối soát ${pct(LIMIT, 0)}</h3>${bad.map((g) => `<p><b>${esc(M[g.id].name)}</b><span class="pill warn">▲ ${signed(g.d * 100)}% so với ${RECON[g.id].to}</span></p>`).join('')}</section>` : ''}
    ${board.length ? `<div class="op-board">${board.map((q) => `<section class="card slab w-${q.type}" data-drop="opmove:${q.id}"><header ${off ? '' : `draggable="true" data-drag="opmove:${q.id}"`}><h3><span aria-hidden="true">⠿</span> ${TYPES[q.type][0]} ${esc(head(q))}</h3><div class="tools"><button type="button" class="btn tiny" data-k="dlg.opw.${q.id}" aria-label="Cài đặt biểu đồ ${esc(head(q))}" ${off ? 'disabled' : ''}>⚙️</button><button type="button" class="btn tiny" data-k="do.opwdel.${q.id}" aria-label="Bỏ biểu đồ ${esc(head(q))}" ${off ? 'disabled' : ''}>${ui.del === `w${q.id}` ? 'Bỏ?' : '✕'}</button></div></header><div class="op-in">${paint(q)}</div></section>`).join('')}</div>` : `<section class="card op-empty"><h3>Bảng đang trống</h3><p>Thêm biểu đồ, hoặc lấy lại bố cục mặc định.</p><div>${btn('dlg.opw', '＋ Thêm biểu đồ', 'main', off)}${btn('do.opboard', '↺ Mặc định', '', off || !st.x.ops.board[on])}</div></section>`}
    ${ids.length ? compare(w, st, { key: 'opcmp', list: ids.map((id) => [id, esc(M[id].name), !M[id].low]), plan: A.over, act: B.over, has: st.a.has, show: (id, v) => say(M[id], v) }) : ''}`;
}

// ---------- Dialogs ----------
const UNITS = ['người', 'khách', 'lead', 'lần', 'đơn', 'cái', 'giờ', 'ngày', '%', 'đồng', 'nghìn', 'triệu', 'tỷ'], COLORS = [['#4f46e5', 'Tím'], ['#0d9488', 'Xanh ngọc'], ['#be123c', 'Đỏ'], ['#b45309', 'Cam'], ['#2563eb', 'Xanh dương'], ['#7c3aed', 'Tím đậm'], ['#15803d', 'Xanh lá'], ['#475569', 'Xám']];
const foot = (key, text) => `${btn('dlg.close', 'Hủy')}${btn(key, text, 'main')}`, clean = (t, n = 60) => String(t ?? '').trim().slice(0, n);
export const OPEN = {
  opdep: (x, id) => { const d = x.ops.deps.find((v) => v.id === id); return d ? { id, name: d.name, color: d.color } : { id: '', name: '', color: COLORS[3][0] }; },
  opm: (x, id) => { const r = x.ops.own.find((v) => v.id === id), p = r?.parts ?? []; return { id: r ? id : '', name: r?.name ?? '', unit: r?.unit ?? 'người', type: r ? (isKpi(r) ? 'kpi' : r.kind) : 'hand', how: r?.how ?? 'sum', low: r?.low ? 'low' : 'high', desc: r?.desc ?? '', a: p[0] ?? 'revkd', op: p[1] ?? '/', b: p[2] ?? 'cust', op2: p[3] ?? '', c: p[4] ?? 'lead', pl: r?.src?.[0] !== 'k' && r?.src ? r.src : 't.rev', kp: r?.src?.[0] === 'k' ? r.src : 'k.rev' }; },
  opw: (x, id, ui) => { const st = { x, ui }, on = inView(st), list = boardOf(st, on), q = list.find((v) => v.id === id); return { id: q ? id : '', dep: on, type: q?.type ?? 'num', name: q?.name ?? '', a: q?.ids[0] ?? (x.ops.deps.find((d) => d.id === on)?.ids[0] ?? 'revkd'), b: q?.ids[1] ?? '', c: q?.ids[2] ?? '', e: q?.ids[3] ?? '', at: String(q ? list.indexOf(q) : list.length) }; },
  oplib: () => ({ on: {} }), opallot: (x, id) => ({ id, by: RECON[id].by[0] }),
};
export const DIALOGS = {
  oplib: (d, m, st) => { const dep = current(st), n = Object.values(d.on).filter(Boolean).length, groups = [...CORE.map(([, name, , rows]) => [short(name), rows]), ['Tự tạo', st.x.ops.own]].map(([name, rows]) => [name, rows.filter((r) => !dep?.ids.includes(r.id))]).filter(([, rows]) => rows.length); return { wide: true, h: `📒 Thêm chỉ số vào ${esc(dep?.name ?? '')}`, body: groups.length ? `<p class="fine">Chỉ hiện các chỉ số phòng này chưa dùng.</p>${groups.map(([name, rows]) => `<fieldset class="ticks op-pick"><legend>${name}</legend>${rows.map((r) => `<label><input type="checkbox" data-k="f.on.${r.id}" ${d.on[r.id] ? 'checked' : ''}> <span><b>${esc(r.name)}</b> <small>${esc(r.unit)}${r.desc ? ` · ${esc(r.desc)}` : ''}</small></span></label>`).join('')}</fieldset>`).join('')}` : '<p>Phòng này đã dùng mọi chỉ số trong thư viện.</p>', foot: `${btn('dlg.close', 'Hủy')}<a class="btn" href="#/6/4">Mở thư viện</a>${btn('do.opinmany', `＋ Thêm ${n || ''} chỉ số`, 'main', !n)}` }; },
  opdep: (d) => ({ h: d.id ? '✎ Sửa phòng ban' : '＋ Phòng ban', body: `${line('Tên phòng ban', input('f.name', d.name, 'Tên phòng ban', 40, 'Ví dụ: Kế hoạch kho vận'))}${line('Màu', drop('f.color', COLORS, d.color, 'Màu của phòng ban'))}`, foot: foot('do.opdepsave', 'Lưu') }),
  opm: (d, m, st) => {
    const M = metrics(st), opts = Object.values(M).filter((r) => r.id !== d.id).map((r) => [r.id, `${r.name} (${r.unit})`]), signs = Object.entries(SIGN);
    return { h: d.id ? '✎ Sửa chỉ số' : '＋ Tạo chỉ số mới', body: `${line('Tên chỉ số', input('f.name', d.name, 'Tên chỉ số', 60, 'Ví dụ: Doanh thu / khách'))}<div class="two">${line('Nguồn số', drop('f.type', [['hand', '✎ Nhập tay'], ['calc', 'ƒ Công thức'], ['pl', '∑ Kéo từ P&L'], ['kpi', '◎ Kéo từ KPI']], d.type, 'Nguồn số'))}${d.type === 'hand' || d.type === 'calc' ? line('Đơn vị', drop('f.unit', UNITS.map((u) => [u, u]), d.unit, 'Đơn vị')) : ''}</div>
      ${d.type === 'calc' ? `<div class="op-formula">${drop('f.a', opts, d.a, 'Chỉ số thứ nhất')}${drop('f.op', signs, d.op, 'Phép tính thứ nhất')}${drop('f.b', opts, d.b, 'Chỉ số thứ hai')}${drop('f.op2', [['', 'hết'], ...signs], d.op2, 'Phép tính thứ hai')}${d.op2 ? drop('f.c', opts, d.c, 'Chỉ số thứ ba') : ''}</div><p class="fine">Tính lần lượt từ trái sang phải. App tự quy đổi %, nghìn, triệu và tỷ.</p>` : d.type === 'pl' ? line('Dòng P&L', drop('f.pl', [...Object.entries(PL), ...LINES.map((l) => [`r.${l.id}`, plName(`r.${l.id}`)])], d.pl, 'Dòng P&L'), 'Chỉ đọc, luôn theo số mới nhất của P&L') : d.type === 'kpi' ? line('KPI tài chính', drop('f.kp', Object.entries(KPI), d.kp, 'KPI tài chính'), 'Chỉ đọc, luôn theo số mới nhất') : ''}
      <div class="two">${line('Cộng cả năm', drop('f.how', [['sum', 'Cộng dồn 12 tháng'], ['avg', 'Bình quân các tháng'], ...(d.type === 'calc' && d.op === '/' && !d.op2 ? [['ratio', 'Tổng ÷ tổng']] : [])], d.how, 'Cách tính cả năm'))}${line('Chiều tốt', drop('f.low', [['high', 'Càng cao càng tốt'], ['low', 'Càng thấp càng tốt']], d.low, 'Chiều tốt'))}</div>${line('Mô tả', input('f.desc', d.desc, 'Mô tả', 160, 'Chỉ số này đo điều gì?'))}`, foot: foot('do.opmsave', d.id ? 'Lưu' : 'Tạo chỉ số') };
  },
  opw: (d, m, st) => { const M = metrics(st), opts = Object.values(M).map((r) => [r.id, `${r.name} (${r.unit})`]), many = !['num', 'bars'].includes(d.type), n = boardOf(st, d.dep).length + (d.id ? 0 : 1); return { h: d.id ? '⚙️ Cài đặt biểu đồ' : '＋ Thêm biểu đồ', body: `${line('Loại biểu đồ', drop('f.type', Object.entries(TYPES).map(([k, [i, t]]) => [k, `${i} ${t}`]), d.type, 'Loại biểu đồ'), TYPES[d.type][2])}${line('Chỉ số', drop('f.a', opts, d.a, 'Chỉ số thứ nhất'))}${many ? ['b', 'c', 'e'].map((k, i) => line(`Chỉ số ${i + 2}`, drop(`f.${k}`, [['', 'Không dùng'], ...opts], d[k], `Chỉ số thứ ${i + 2}`))).join('') : ''}<div class="two">${line('Tên riêng', input('f.name', d.name, 'Tên riêng của biểu đồ', 60, 'Để trống: dùng tên mặc định'))}${line('Vị trí', drop('f.at', Array.from({ length: n }, (_, i) => [String(i), `Thứ ${i + 1}`]), d.at, 'Vị trí trên bảng'))}</div>`, foot: foot('do.opwsave', 'Lưu') }; },
  opallot: (d, m, st) => {
    const M = metrics(st), R = RECON[d.id], P = operate(m, st), next = allot(m, st, d.id, d.by), after = operate(m, { ...st, x: { ...st.x, ops: { ...st.x.ops, plan: { ...st.x.ops.plan, [d.by]: next } } } }), goal = goalOf(m, d.id), r = M[d.by], ready = P[d.id].n > 0;
    return { h: '⇣ Phân bổ từ P&L xuống phòng ban', wide: true, body: `<p>Đưa <b>${M[d.id].name}</b> về ${PEOPLE.includes(r.unit) ? 'sát' : 'đúng'} <b>${R.to}</b> từng tháng${PEOPLE.includes(r.unit) ? ' (số người luôn là số nguyên)' : ''}, bằng cách đổi:</p>${line('Chỉ số được đổi', drop('f.by', R.by.map((k) => [k, M[k].name]), d.by, 'Chỉ số được đổi'))}${ready ? grid(['', ...MONTHS, 'Cả năm'], [[`${r.name}, trước`, ...st.x.ops.plan[d.by].map((v) => show(v, r.d)), show(P[d.by].year, r.d)], { cls: 'now', cells: [`${r.name}, sau`, ...next.map((v) => show(v, r.d)), show(after[d.by].year, r.d)] }, [`${M[d.id].name}, trước`, ...P[d.id].month.map((v) => show(v, 0)), show(P[d.id].year, 0)], { cls: 'now', cells: [`${M[d.id].name}, sau`, ...after[d.id].month.map((v) => show(v, 0)), show(after[d.id].year, 0)] }, ['Kế hoạch tài chính', ...goal.map((v) => show(v, 0)), show(sum(goal), 0)]], 'lg-months') : '<p class="alert warn">Phòng này chưa có số để phân bổ.</p>'}<p class="fine">Chỉ số của phòng đổi theo P&L. Số P&L giữ nguyên. Có thể hoàn tác.</p>`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.opallot', 'Áp dụng cho phòng', 'main', !ready)}` };
  },
};

// ---------- Actions ----------
const fail = (ui, text) => { ui.dlg.err = text; }, nextNo = (p, list) => `${p}${1 + Math.max(0, ...list.map((v) => Number(v.id.replace(/\D/g, '')) || 0))}`, NONE = () => Array(12).fill(null);
const leans = (M, id, target, seen = new Set()) => id === target || (!seen.has(id) && !!seen.add(id) && (M[id]?.parts ?? []).some((p, i) => i % 2 === 0 && leans(M, p, target, seen)));
const editBoard = (x, st, dep) => (x.ops.board[dep] ??= defaults(st, dep));
export const ACTIONS = {
  opfold: (x, id, { ui }) => { ui.opfold[id] = !ui.opfold[id]; },
  opsample: (x) => { x.ops = sampleOps(); return 'Đã lấy lại bộ mẫu 3 phòng, 18 chỉ số.'; },
  opdepsave: (x, _, { ui }) => { const { id, name, color } = ui.dlg, t = clean(name, 40); if (!t) return fail(ui, 'Hãy nhập tên phòng ban.'); if (x.ops.deps.some((d) => d.id !== id && d.name.toLowerCase() === t.toLowerCase())) return fail(ui, 'Tên này đã có.'); const d = x.ops.deps.find((v) => v.id === id); if (d) Object.assign(d, { name: t, color }); else { const n = nextNo('d', x.ops.deps); x.ops.deps.push({ id: n, name: t, color, ids: [] }); ui.dep = n; } ui.dlg = null; return d ? 'Đã lưu phòng ban.' : `Đã thêm “${t}”. Lấy chỉ số từ Thư viện hoặc tạo mới.`; },
  opdrop: (x, id, { ui, sure }) => { if (!sure(`dep${id}`)) return; const d = x.ops.deps.find((v) => v.id === id); x.ops.deps = x.ops.deps.filter((v) => v !== d); delete x.ops.board[id]; ui.dep = x.ops.deps[0]?.id ?? ''; return `Đã xóa “${d.name}”. Chỉ số và số liệu vẫn còn trong Thư viện.`; },
  opnone: (x, _, { sure }) => { if (!sure('opnone')) return; x.ops.deps = []; x.ops.board = {}; return 'Đã xóa mọi phòng ban. Có thể lấy lại bộ mẫu.'; },
  opwipe: (x, what, { ui, st, sure }) => { if (!sure(what === 'all' ? 'opall' : 'opdep')) return; const M = metrics(st), ids = what === 'all' ? Object.keys(M) : current(st).ids; for (const side of what === 'all' ? ['plan', 'real'] : [ui.opsv === 'real' ? 'real' : 'plan']) for (const id of ids) if (M[id].kind === 'hand') x.ops[side][id] = NONE(); if (what === 'all' || ui.opsv !== 'real') x.ops.undo = null; return 'Đã xóa số nhập tay. Chỉ số và công thức còn nguyên.'; },
  opinmany: (x, _, { ui, st }) => { const d = current(st), M = metrics(st), ids = Object.keys(ui.dlg.on).filter((id) => ui.dlg.on[id] && M[id] && !d?.ids.includes(id)); if (!d || !ids.length) return fail(ui, 'Hãy tick ít nhất một chỉ số.'); d.ids.push(...ids); ui.dlg = null; return `Đã thêm ${ids.length} chỉ số vào ${d.name}.`; },
  opin: (x, id, { st }) => { const d = x.ops.deps.find((v) => v.id === current(st)?.id); if (!d || d.ids.includes(id)) return; d.ids.push(id); return `Đã thêm “${metrics(st)[id].name}” vào ${d.name}.`; },
  opout: (x, _, { ui, st, sure }) => { if (!sure('opout')) return; const d = x.ops.deps.find((v) => v.id === current(st).id), n = d.ids.length; d.ids = d.ids.filter((id) => !ui.pick.op?.[id]); ui.pick.op = {}; return `Đã gỡ ${n - d.ids.length} chỉ số khỏi ${d.name}.`; },
  opmsave: (x, _, { ui, st }) => {
    const d = ui.dlg, name = clean(d.name), M = metrics(st), calc = d.type === 'calc', id = d.id || nextNo('m', x.ops.own); if (!name) return fail(ui, 'Hãy nhập tên chỉ số.');
    if (Object.values(M).some((r) => r.id !== d.id && r.name.toLowerCase() === name.toLowerCase())) return fail(ui, 'Tên này đã có trong Thư viện.'); if (!d.id && x.ops.own.length >= 40) return fail(ui, 'Đã có 40 chỉ số tự tạo. Hãy xóa bớt.');
    const parts = calc ? [d.a, d.op, d.b, ...(d.op2 ? [d.op2, d.c] : [])] : null; if (d.id && calc && parts.some((p, i) => i % 2 === 0 && leans(M, p, d.id))) return fail(ui, 'Công thức này quay vòng về chính nó.');
    const src = d.type === 'kpi' ? d.kp : d.type === 'pl' ? d.pl : null, unit = src ? (/^k\.[gn]m$/.test(src) ? '%' : 'đồng') : d.unit, r = { id, name, unit, kind: src ? 'pl' : d.type, d: unit === '%' ? 2 : ['triệu', 'nghìn', 'tỷ'].includes(unit) ? 1 : 0, how: d.how === 'ratio' && !(calc && d.op === '/' && !d.op2) ? 'sum' : d.how, low: d.low === 'low', desc: clean(d.desc, 160), ...(calc ? { parts } : {}), ...(src ? { src } : {}) };
    if (d.id) x.ops.own[x.ops.own.findIndex((v) => v.id === id)] = r; else { x.ops.own.push(r); x.ops.deps.find((v) => v.id === current(st)?.id)?.ids.push(id); }
    if (r.kind === 'hand') for (const s of ['plan', 'real']) x.ops[s][id] ??= NONE(); ui.dlg = null; return d.id ? 'Đã lưu chỉ số.' : `Đã tạo “${name}”.`;
  },
  opkill: (x, id, { st, sure }) => { const by = x.ops.own.find((r) => r.id !== id && r.parts?.includes(id)); if (by) return `Không xóa được: “${by.name}” đang dùng chỉ số này trong công thức.`; if (!sure(id)) return; const name = metrics(st)[id].name; x.ops.own = x.ops.own.filter((r) => r.id !== id); for (const s of ['plan', 'real']) delete x.ops[s][id]; for (const d of x.ops.deps) d.ids = d.ids.filter((k) => k !== id); return `Đã xóa “${name}” khỏi Thư viện.`; },
  opallot: (x, _, { ui, m, st }) => { const { id, by } = ui.dlg, now = allot(m, st, id, by); x.ops.undo = { id, by, was: [...x.ops.plan[by]] }; x.ops.plan[by] = now; ui.dlg = null; return `Đã phân bổ: ${SHARED[id].name} khớp với kế hoạch tài chính.`; },
  opundo: (x) => { const u = x.ops.undo; if (!u) return; x.ops.plan[u.by] = u.was; x.ops.undo = null; return `Đã đưa ${SHARED[u.by].name} về số trước khi phân bổ.`; },
  opclear: (x, _, { st, sure }) => { if (!sure('opclear')) return; x.ops.board[inView(st)] = []; return 'Đã xóa mọi biểu đồ của khung nhìn này.'; },
  opboard: (x, _, { st, sure }) => { if (x.ops.board[inView(st)]?.length && !sure('opboard')) return; delete x.ops.board[inView(st)]; return 'Đã lấy lại bố cục mặc định.'; },
  opwdel: (x, id, { st, sure }) => { if (!sure(`w${id}`)) return; const dep = inView(st); x.ops.board[dep] = editBoard(x, st, dep).filter((q) => q.id !== id); return 'Đã bỏ biểu đồ.'; },
  opwsave: (x, _, { ui, st }) => { const d = ui.dlg, list = editBoard(x, st, d.dep), many = !['num', 'bars'].includes(d.type), old = list.find((q) => q.id === d.id), q = { id: old?.id ?? nextNo('w', list), type: d.type, ids: [...new Set([d.a, ...(many ? [d.b, d.c, d.e] : [])].filter(Boolean))], name: clean(d.name) }; const rest = list.filter((v) => v !== old); rest.splice(Number(d.at), 0, q); x.ops.board[d.dep] = rest.slice(0, 12); ui.dlg = null; return old ? 'Đã lưu biểu đồ.' : 'Đã thêm biểu đồ.'; },
  opmove: (x, move, { st }) => { const [from, to] = move.split('>'), dep = inView(st), list = editBoard(x, st, dep), a = list.findIndex((q) => q.id === from), b = list.findIndex((q) => q.id === to); if (a < 0 || b < 0 || a === b) return; list.splice(b, 0, ...list.splice(a, 1)); },
};

// ---------- Excel ----------
const HEAD = ['Chỉ số', 'Đơn vị', ...MONTHS], same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
export const EXPORTS = { ops: (x, ui, blank, { m, st }) => { const dep = current(st), { M } = measure(m, st), side = ui.opsv === 'real' ? 'real' : 'plan', O = operate(m, st, side === 'real'), ids = (dep?.ids ?? []).filter((id) => !blank || M[id].kind === 'hand'); return { file: blank ? 'mau-ke-hoach-phong-ban' : `${side === 'real' ? 'thuc-dat' : 'ke-hoach'}-phong-ban-2027`, tables: [{ name: 'Kế hoạch phòng ban', head: blank ? HEAD : [...HEAD, 'Cả năm'], rows: ids.map((id, k) => [M[id].name, M[id].unit, ...(blank && k ? NONE() : [...O[id].month, ...(blank ? [] : [O[id].year])])]) }] }; } };
export const IMPORTS = { ops: {
  read: (sheet, x, { st }) => {
    const dep = current(st), M = metrics(st), rows = [], bad = [], seen = new Set(); if (!dep || !sheet.length || !same(sheet[0][0], HEAD[0]) || !same(sheet[0][2], 'T1')) throw Object.assign(new Error(), { friendly: 'Tệp này không đúng mẫu. Dòng đầu phải là: Chỉ số, Đơn vị, T1, T2… Hãy tải Excel mẫu.' });
    sheet.slice(1, 500).forEach((r, i) => {
      if (!r.some((c) => c !== '' && c !== null && c !== undefined)) return; const id = dep.ids.find((k) => same(M[k].name, r[0])), where = `Dòng ${i + 2}`; if (!id) return bad.push(`${where}: phòng này không có chỉ số “${r[0]}”`); if (M[id].kind !== 'hand') return bad.push(`${where}: “${M[id].name}” tự tính, không nhập được`); if (seen.has(id)) return bad.push(`${where}: “${M[id].name}” bị lặp`);
      const v = ALL.map((k) => { const c = r[k + 2]; return c === '' || c === null || c === undefined ? null : typeof c === 'number' ? c : parseNum(String(c)) ?? NaN; }); if (v.some((c) => c !== null && !(c >= 0 && c <= (M[id].unit === '%' ? 100 : 1e13)))) return bad.push(`${where}: có ô không phải số hợp lệ`);
      seen.add(id); rows.push({ show: HEAD.map((_, j) => String(r[j] ?? '')), data: { id, v, side: st.ui.opsv === 'real' ? 'real' : 'plan' } });
    }); return { head: HEAD, rows, bad };
  },
  apply: (rows, x) => { for (const { data: { id, v, side } } of rows) x.ops[side][id] = v; if (rows.some((r) => r.data.side === 'plan')) x.ops.undo = null; return `Đã nhập ${rows.length} chỉ số vào ${rows[0]?.data.side === 'real' ? 'Thực đạt' : 'Kế hoạch'}.`; },
} };

// ---------- Saved data ----------
export const RANGE = { ops: ([, , id]) => (id === 'conv' || id === 'mar' ? [0, 100] : [0, 1e13]) }, EMPTY = { ops: () => true };
const text = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : ''), good = (v, id) => typeof v === 'number' && v >= 0 && v <= RANGE.ops([0, 0, id])[1];
// Saves from before đồng was the unit: money typed in triệu and nghìn is converted; a sample nobody edited is replaced by the new one.
const OLD = { ticket: 1e6, wage: 1e6, cpl: 1e3 }, grow = (id, l) => (OLD[id] && Array.isArray(l) ? l.map((v) => (typeof v === 'number' ? Math.round(v * OLD[id]) : v)) : l);
const older = (o) => {
  const p = o.plan, same = Array.isArray(p?.lead) && Array.isArray(p.ticket) && p.lead.every((v, i) => v === 7000 + 200 * i) && p.ticket[0] === 3.4 && p.ticket[11] === 3.9, conv = (side) => Object.fromEntries(Object.entries(side ?? {}).filter(([id]) => !same || !['lead', 'ticket'].includes(id)).map(([id, l]) => [id, grow(id, l)]));
  return { ...o, plan: conv(o.plan), real: conv(o.real), undo: same || !o.undo ? null : { ...o.undo, was: grow(o.undo.by, o.undo.was) } };
};
export const READ = { ops: (o) => {
  if (o && o.u !== 'đồng') o = older(o); const s = sampleOps(), own = [], has = (id) => SHARED[id] || own.some((r) => r.id === id);
  for (const r of Array.isArray(o?.own) ? o.own.slice(0, 40) : []) {
    if (!r || !/^m\d{1,4}$/.test(r.id) || has(r.id) || !text(r.name, 60) || !UNITS.includes(r.unit)) continue;
    const b = { id: r.id, name: text(r.name, 60), unit: r.unit, kind: r.kind, d: [0, 1, 2].includes(r.d) ? r.d : 0, how: ['sum', 'avg', 'ratio'].includes(r.how) ? r.how : 'sum', low: r.low === true, desc: text(r.desc, 160) };
    if (r.kind === 'hand') own.push(b); else if (r.kind === 'pl' && (plName(r.src) || Object.hasOwn(KPI, r.src))) own.push({ ...b, src: r.src }); else if (r.kind === 'calc' && Array.isArray(r.parts) && [3, 5].includes(r.parts.length) && r.parts.every((p, i) => (i % 2 ? Object.hasOwn(OPS, p) : typeof p === 'string' && /^\w{1,12}$/.test(p)))) own.push({ ...b, how: b.how === 'ratio' && (r.parts[1] !== '/' || r.parts.length > 3) ? 'sum' : b.how, parts: [...r.parts] });
  }
  // A formula can name an indicator listed after it, so missing names are dropped only once all are read.
  for (let n = -1; n !== own.length;) { n = own.length; own.splice(0, n, ...own.filter((r) => !r.parts || r.parts.every((p, i) => i % 2 || has(p)))); }
  const hands = [...HANDS, ...own.filter((r) => r.kind === 'hand').map((r) => r.id)], side = (k) => Object.fromEntries(hands.map((id) => { const v = o?.[k]?.[id], base = s[k][id] ?? NONE(); return [id, !Array.isArray(v) || (v.length !== 12 && k === 'plan') ? base : base.map((x, i) => (v[i] === null || good(v[i], id) ? v[i] : x))]; }));
  const ids = new Set(), list = !Array.isArray(o?.deps) ? s.deps : o.deps.filter((d) => d && /^(kd|mk|ns|d\d{1,4})$/.test(d.id) && text(d.name, 40) && !ids.has(d.id) && ids.add(d.id)).slice(0, 12).map((d) => ({ id: d.id, name: text(d.name, 40), color: COLORS.some(([c]) => c === d.color) ? d.color : COLORS[0][0], ids: [...new Set(Array.isArray(d.ids) ? d.ids : [])].filter(has) }));
  const board = Object.fromEntries(Object.entries(o?.board ?? {}).filter(([k, v]) => (k === 'all' || list.some((d) => d.id === k)) && Array.isArray(v)).map(([k, v]) => { const w = new Set(); return [k, v.filter((q) => q && /^w\d{1,4}$/.test(q.id) && !w.has(q.id) && w.add(q.id) && Object.hasOwn(TYPES, q.type) && Array.isArray(q.ids)).slice(0, 12).map((q) => ({ id: q.id, type: q.type, ids: q.ids.filter((id) => typeof id === 'string' && /^\w{1,12}$/.test(id)).slice(0, 4), name: text(q.name, 60) }))]; }));
  const u = o?.undo, undo = u && RECON[u.id]?.by.includes(u.by) && Array.isArray(u.was) && u.was.length === 12 && u.was.every((v) => v === null || good(v, u.by)) ? { id: u.id, by: u.by, was: [...u.was] } : null;
  return { plan: side('plan'), real: side('real'), deps: list, own, board, undo, u: 'đồng' };
} };
export const UI = { opsrc: 'all', optree: '', opq: '', opfold: {}, opview: 'kd', opcmp: 'revkd' };
const page = { h1: 'Kế hoạch tổng thể', about: 'Lập kế hoạch vận hành theo <b>phòng ban</b>: mỗi phòng một bảng chỉ số 12 tháng. Số có thể nhập tay, <b>KÉO</b> từ Dự báo P&L / KPI (một chiều, khóa 🔒) hoặc tính bằng công thức, và <b>đối soát</b> chống lẫn số. Không đẩy ngược P&L.', sub: '' };
export const EXTRA = { '6/3': { ...page, view: planPage, count: (st) => deps(st).length }, '6/4': { ...page, view: library, count: (st) => Object.keys(metrics(st)).length }, '6/5': { ...page, view: dashboard, count: (st) => boardOf(st, inView(st)).length } };
