// Cards that several modules share, drawn like the reference product.
import { LINES, start, compute, totals } from './model.js';
import { fmt, MONTHS, combo } from './charts.js';
import { pct, sum, btn, esc, drop, seg, legend, edge, grid } from './ui.js';

export const ALL = MONTHS.map((_, i) => i);
export const LABEL_COLOR = { 'Chung (Global)': '#94a3b8', 'Chi nhánh Hà Nội': '#4f46e5', 'Chi nhánh TP.HCM': '#059669', 'Kênh Online': '#d97706', 'Chi nhánh Đà Nẵng': '#0891b2', 'Chi nhánh Cần Thơ': '#7c3aed', 'Bán buôn / Đại lý': '#db2777', 'Xuất khẩu': '#ca8a04', 'Nhóm Điện máy': '#dc2626', 'Nhóm Gia dụng': '#16a34a', 'Nhóm Phụ kiện & Dịch vụ': '#2563eb' };
export const on = (list, idx) => sum(idx.map((i) => list[i] ?? 0));
export const range = (idx) => (!idx.length ? 'chưa có tháng nào' : idx.length > 1 && idx.at(-1) - idx[0] === idx.length - 1 ? `T${idx[0] + 1}–T${idx.at(-1) + 1}` : idx.map((i) => MONTHS[i]).join(' · '));
/** Full đồng, from tỷ. */
export const dong = (x) => `${fmt(Math.round(x * 1e6) * 1e3, 0)} đ`;
/** One unit for the overview, dashboards, KPIs, break-even and reports (ui.du). Typing is always in full đồng. */
export const cash = (st, x, tail = true) => (st.ui.du === 'ty' ? `${fmt(x, Math.abs(x) >= 100 ? 1 : 2)}${tail ? ' tỷ' : ''}` : st.ui.du === 'trieu' ? `${fmt(x * 1000, 1)}${tail ? ' tr' : ''}` : tail ? dong(x) : dong(x).slice(0, -2));
export const unitBar = (st) => `<div class="unit-bar"><span>Đơn vị hiển thị:</span>${seg('du', [['dong', 'Đồng'], ['trieu', 'Triệu'], ['ty', 'Tỷ']], st.ui.du)}<small>${st.ui.du === 'dong' ? 'Đang xem theo <b>đồng</b> — số đầy đủ ở mọi khối, chỉ trục biểu đồ rút gọn (tr/tỷ) cho vừa chỗ' : `Đang xem theo ${st.ui.du === 'ty' ? 'tỷ' : 'triệu'} đồng, số đã làm tròn`} · màn NHẬP số luôn là đồng đầy đủ</small></div>`;
/** Actual against plan, 1 = on target; null when it cannot be compared. For costs, less is better. */
export const reach = (act, plan, up = true) => (act === null || plan === null ? null : plan > 0 && act > 0 ? (up ? act / plan : plan / act) : null);
/** Percent pill: green from 100%, amber from 85%, red below. */
export const rate = (r) => (r === null ? '<span class="pill">—</span>' : r > 9.99 ? '<span class="pill ok">&gt;999%</span>' : `<span class="pill ${r >= 1 ? 'ok' : r >= 0.85 ? 'warn' : 'bad'}">${pct(r >= 0.995 && r < 1 ? Math.floor(r * 1000) / 1000 : r, r >= 0.995 && r < 1 ? 1 : 0)}</span>`);

// ---------- Approved budget: each approved plan counts from its own month until a later one takes over ----------
export const planOf = (st, id) => (id === 'goc' ? { id: 'goc', name: 'Kế hoạch mẫu 2027', ...start(), ...(st.x?.pl?.goc && { feed: { prj: st.x.pl.goc } }) } : st.plans.find((p) => p.id === id));
/** Approve a plan from a month (null = withdraw it). One plan per start month; returns null when January would be left without a budget. */
export function approve(list, id, from, at = '') {
  const next = [...list.filter((a) => a.id !== id), ...(from === null ? [] : [{ id, from, at }])].sort((a, b) => a.from - b.from);
  return next[0]?.from === 0 ? next : null;
}
/** [{ plan, from, to }] in month order, months counted from 0. */
export function budgetParts(st) {
  const ok = (st.approved ?? []).map((a) => ({ plan: planOf(st, a.id), from: a.from })).filter((a) => a.plan), own = ALL.map((i) => ok.findLastIndex((a) => a.from <= i)), out = [];
  own.forEach((k, i) => { if (k < 0) return; if (out.at(-1)?.k === k) out.at(-1).to = i; else out.push({ k, plan: ok[k].plan, from: i, to: i }); });
  return out;
}
/** The approved budget as month rows and totals, put together from the approved plans. */
export function budget(st) {
  const parts = budgetParts(st).map((p) => ({ ...p, ...(({ rows, cash }) => ({ rows, cash }))(compute(p.plan)) })), ids = Object.keys(compute(start()).rows);
  const rows = Object.fromEntries(ids.map((id) => [id, ALL.map((i) => parts.find((p) => i >= p.from && i <= p.to)?.rows[id][i] ?? 0)]));
  return { parts, rows, t: totals(rows), cash: ALL.map((i) => parts.find((p) => i >= p.from && i <= p.to)?.cash[i] ?? 0), name: parts.map((p) => p.plan.name).join(' + ') || 'Chưa duyệt kế hoạch nào' };
}
/** Is the plan on screen the same as the approved budget? */
export const isBudget = (m, b) => ALL.every((i) => Math.abs(m.t.rev[i] - b.t.rev[i]) < 5e-7 && Math.abs(m.t.net[i] - b.t.net[i]) < 5e-7);
/** Rows of one label only; every other line counts as zero. */
export const onlyLabel = (rows, label) => (label === 'all' ? rows : Object.fromEntries(Object.entries(rows).map(([id, v]) => [id, LINES.find((l) => l.id === id)?.label === label || (!LINES.some((l) => l.id === id) && label === 'Chung (Global)') ? v : v.map((x) => (x === null ? null : 0))])));
/** The plan a page compares with, picked in the "Ngữ cảnh" card and cut to the label chosen in the top bar. */
export function basis(m, st) {
  const b = budget(st), id = st.ui.ctx, pick = id === 'ok' ? b : id !== 'now' && planOf(st, id) ? compute(planOf(st, id)) : m, rows = onlyLabel(pick.rows, st.ui.label);
  const live = isBudget(m, b);
  return { rows, cash: pick.cash, t: st.ui.label === 'all' ? pick.t : totals(rows), budget: b, live, parts: pick === b || (pick === m && live) ? b.parts.map((p) => [p.plan.name, p.from, p.to]) : [[pick === m ? 'Kế hoạch đang làm' : planOf(st, id).name, 0, 11]] };
}
/** Card that says which plan the page is measured against. */
export function contextCard(m, st, b = basis(m, st)) {
  const opts = [['now', b.live ? '📋 Ngân sách hiện hành' : '✎ Kế hoạch đang làm'], ...(b.live ? [] : [['ok', '📋 Ngân sách hiện hành']]), ...st.plans.map((p) => [p.id, `🗂️ ${p.name}`])];
  return `<section class="card ctx"><div><span class="ctx-ico">📋</span><b>Ngữ cảnh:</b>${drop('ui.ctx', opts, opts.some(([v]) => v === st.ui.ctx) ? st.ui.ctx : 'now', 'Kế hoạch dùng để so sánh')}<span class="ctx-all">cả năm</span></div><div class="ctx-parts">${b.parts.map(([name, from, to]) => `<p style="flex:${to - from + 1}"><b>${esc(name)}</b><span>T${from + 1}–T${to + 1}</span></p>`).join('') || '<p><b>Chưa duyệt kế hoạch nào</b></p>'}</div></section>`;
}
/** Twelve month buttons; every figure on the page adds up the months that are on. */
export const monthBar = (st, note = '') => `<section class="card months-bar"><b>▼ Lũy kế tháng:</b><div role="group" aria-label="Chọn tháng để cộng dồn">${MONTHS.map((t, i) => `<button type="button" data-k="mon.${i}" aria-pressed="${st.ui.months[i]}">${t}</button>`).join('')}${st.ui.months.every(Boolean) ? '' : btn('mon.all', 'Cả năm', 'tiny')}</div><span>${note}${note ? ' · ' : ''}Tổng lũy kế: ${st.ui.months.filter(Boolean).length} tháng</span></section>`;
/** picked: the chosen months; same: those with complete actuals, the only ones plan and actual are compared on. */
export const scope = (st) => { const picked = ALL.filter((i) => st.ui.months[i]); return { picked, same: picked.filter((i) => st.a.has[i]) }; };

/**
 * "So sánh liên kỳ": one figure by quarter or month, plan against actual, and a matrix of several figures.
 * key: name in ui that holds the chosen figure · list: [[id, name, up]] · plan(id, months), act(id, months): value or null · has: which months have actuals
 * show(id, value): text · rows: ids in the matrix (default all) · last: true for balances, where a period is worth its last month
 */
export function compare(w, st, { key, list, plan, act, has, show, axis = show, rows = list.map((x) => x[0]), note = '' }) {
  const byQ = st.ui.gran !== 'm', periods = byQ ? [0, 1, 2, 3].map((q) => ALL.slice(q * 3, q * 3 + 3)) : ALL.map((i) => [i]), names = byQ ? ['Q1', 'Q2', 'Q3', 'Q4'] : MONTHS;
  const [id, name, up = true] = list.find((x) => x[0] === st.ui[key]) ?? list[0], info = Object.fromEntries(list.map((x) => [x[0], x]));
  const seen = periods.map((p) => p.filter((i) => has[i])), every = seen.flat(), P = periods.map((p) => plan(id, p)), A = seen.map((p) => (p.length ? act(id, p) : null));
  const R = seen.map((p, k) => (p.length ? reach(A[k], plan(id, p), up) : null)), whole = every.length ? reach(act(id, every), plan(id, every), up) : null, done = R.filter((r) => r !== null), word = byQ ? 'quý' : 'tháng';
  const cell = (k, p, full = p) => { if (!p.length) { const g = plan(k, full); return g === null ? '—' : `<small>KH ${show(k, g)}</small>`; } const a = act(k, p), g = plan(k, p); return `<b>${a === null ? '—' : show(k, a)}</b> ${rate(reach(a, g, info[k][2] ?? true))}<small>KH ${g === null ? '—' : show(k, g)}</small>`; };
  const half = w > 760 ? w / 2 - 24 : w - 24;
  return `<section class="card cmp-box"><div class="cmp-head"><h3>⇄ So sánh liên kỳ</h3><div><span>CHỈ SỐ</span>${drop(`ui.${key}`, list.map((x) => [x[0], x[1]]), id, 'Chỉ số so sánh')}<span>ĐỘ MỊN</span>${seg('gran', [['m', 'Tháng'], ['q', 'Quý']], byQ ? 'q' : 'm')}</div></div>
    <div class="edges">${edge(`${name} · kế hoạch`, plan(id, ALL) === null ? '—' : show(id, plan(id, ALL)), 'Năm 2027', '#16294d')}${edge(`${name} · thực đạt`, every.length && act(id, every) !== null ? show(id, act(id, every)) : '—', `${done.length}/${periods.length} ${word} có thực đạt`, '#64748b')}${edge('Tỷ lệ đạt chung', whole === null ? '—' : pct(whole, whole >= 0.995 && whole < 1 ? 1 : 0), up ? 'Thực đạt / Kế hoạch, cùng tháng' : 'Kế hoạch / Thực đạt, càng thấp càng tốt', whole !== null && whole >= 1 ? '#0f9f75' : '#d9962f')}${edge(`Số ${word} đạt mục tiêu`, `${done.filter((r) => r >= 1).length}/${periods.length}`, up ? 'TT ≥ KH' : 'TT ≤ KH', done.length && done.every((r) => r >= 1) ? '#0f9f75' : '#d9962f')}</div>
    <div class="cmp-chart"><h4>${name} theo ${word} — Kế hoạch vs Thực đạt</h4>${legend([['#98cfca', 'Kế hoạch'], ['#132a4e', 'Thực đạt'], ['#15846b', 'Tỷ lệ đạt% (nhãn trên nhóm)']])}${combo(half, { labels: names, h: 262, label: `${name} theo ${word}`, axis: (v) => axis(id, v), tag: R.map((r) => (r === null || (!byQ && half < 560) ? '' : [pct(r, 0), r >= 1 ? '#0f9f75' : r >= 0.85 ? '#c98a1d' : '#dc2626'])), bars: [['Kế hoạch', '#98cfca', P], ['Thực đạt', '#132a4e', A]] })}</div>
    <h4>⇄ Ma trận Thực đạt / Kế hoạch theo ${word} (Năm 2027)</h4>${grid(['Chỉ số', ...names, 'Cả kỳ'], rows.map((k) => ({ cls: k === id ? 'now' : '', cells: [info[k][1], ...seen.map((p, i) => cell(k, p, periods[i])), cell(k, every, ALL)] })), 'cmp-table')}<p class="fine">${note || 'Kỳ chưa đủ số thì chỉ so trên các tháng đã có thực đạt.'}</p></section>`;
}
