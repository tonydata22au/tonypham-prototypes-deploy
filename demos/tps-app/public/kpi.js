// Financial KPIs: each one is a figure of the P&L, the cash flow or the operating plan, or a formula over them. Money is in đồng here.
import { TOTALS, LINES, homeOf, flows, totals, parseMoney, parseNum, INCOME } from './model.js';
import { fmt, MONTHS, combo, spark } from './charts.js';
import { ALL, LABEL_COLOR, range, dong, reach, rate, basis, onlyLabel, contextCard, scope, compare, cash, unitBar } from './common.js';
import { pct, sum, esc, btn, drop, seg, check, line, input, legend, search } from './ui.js';
import { DEPTS, operate } from './plans.js';

// ---------- Figures a KPI can read ----------
const CODE = { rev: 'revenue_total', cogs: 'cogs_total', gross: 'gross_profit', opex: 'opex_total', fi: 'fin_income', fc: 'fin_cost', ebit: 'ebit', ebt: 'ebt', oi: 'oth_income', oe: 'oth_cost', oth: 'oth_profit', tax: 'tax', net: 'net_profit' };
const NAME = { rev: 'Tổng Doanh Thu', gross: 'Lợi Nhuận Gộp', ebit: 'LN Hoạt động (EBIT)', ebt: 'LN Trước Thuế (EBT)', cogs: 'Tổng Giá Vốn (COGS)', opex: 'Tổng Chi Phí HĐ', net: 'Lợi Nhuận Ròng (EAT)' };
const CASHF = [['cash_in', 'Tiền thu', 'in'], ['cash_out', 'Tiền chi', 'out'], ['cash_net', 'Dòng tiền thuần', 'net'], ['cash_end', 'Số dư cuối kỳ', 'end'], ['cash_operate', 'Tiền từ kinh doanh', 'operate'], ['cash_invest', 'Tiền đầu tư', 'invest'], ['cash_finance', 'Tiền tài chính', 'finance']];
const UNIT = { triệu: 1e6, nghìn: 1e3 };
const lineNow = (id) => LINES.find((l) => l.id === homeOf(id)), kindOf = (g) => (g === 'rev' ? 'rev' : INCOME.includes(g) ? 'fin' : 'cost');
/** A P&L line as a figure. Its name follows the owner's list; a line merged into another one answers with that line. */
const lineFig = (id, g) => ({ line: true, get name() { return lineNow(id)?.name ?? 'Dòng đã xóa'; }, get from() { return kindOf(lineNow(id)?.group ?? g); }, id, unit: 'đồng', how: 'sum' });
/** Whether a code is a figure. The owner's own lines get theirs the first time they are asked for. */
const known = (code) => { if (/^u\d{1,6}$/.test(code) && !Object.hasOwn(FIGS, code)) FIGS[code] = lineFig(code, 'opex'); return Object.hasOwn(FIGS, code); };
/** code -> { name, from, id, unit, how }. how: a longer period adds up, takes the average or takes the last month. */
export const FIGS = Object.fromEntries([
  ...Object.entries(TOTALS).map(([id, n]) => [CODE[id], { name: NAME[id] ?? n, from: 'sum', id, unit: 'đồng', how: 'sum' }]),
  ['cost_total', { name: 'Tổng chi phí', from: 'sum', id: 'spend', unit: 'đồng', how: 'sum' }],
  ...LINES.map((l) => [l.id, lineFig(l.id, l.group)]),
  ...CASHF.map(([code, name, id]) => [code, { name, from: 'cash', id, unit: 'đồng', how: id === 'end' ? 'last' : 'sum' }]),
  ...DEPTS.flatMap((d) => d[3].filter((r) => r[3] !== 'pl').map((r) => [`ops_${r[0]}`, { name: r[1], from: 'ops', id: r[0], unit: UNIT[r[2]] ? 'đồng' : r[2], k: UNIT[r[2]] ?? 1, how: r[2] === '%' || ['tx', 'ticket', 'cpl', 'staff', 'wage', 'perhead'].includes(r[0]) ? 'avg' : 'sum' }])),
]);
const FROM = [['sum', '∑ Chỉ số tổng hợp'], ['rev', '📈 Danh mục doanh thu'], ['cost', '📉 Danh mục chi phí'], ['cash', '💵 Dòng tiền'], ['ops', '📐 Vận hành']];
const figList = () => { LINES.forEach((l) => known(l.id)); return Object.entries(FIGS).filter(([c, f]) => !f.line || LINES.some((l) => l.id === c)); }, inGroup = (g) => figList().filter(([, f]) => f.from === g);
const COSTLY = (code) => { const f = FIGS[code]; return f?.from === 'cost' || ['cogs', 'opex', 'fc', 'oe', 'spend', 'tax', 'out', 'cpl', 'mcost', 'mkshare', 'wage', 'pay'].includes(f?.id); };

// ---------- Formulas: numbers, {{codes}}, + - * / and brackets. Read by hand, never run as code. ----------
export function parseFormula(text) {
  const parts = String(text).match(/\{\{\s*\w+\s*\}\}|\d+(?:[.,]\d+)?|[-+*/()×÷]|\S/g) ?? []; let at = 0;
  const fail = (msg) => { throw new Error(msg); };
  const atom = () => {
    const t = parts[at++];
    if (t === undefined) fail('Công thức còn thiếu phần sau.');
    if (t === '-') { const a = atom(); return (g) => { const x = a(g); return x === null ? null : -x; }; }
    if (t === '(') { const a = add(); if (parts[at++] !== ')') fail('Thiếu dấu đóng ngoặc.'); return a; }
    if (t.startsWith('{{')) { const code = t.slice(2, -2).trim(); if (!known(code)) fail(`Không có thẻ “${code}”.`); used.add(code); return (g) => g(code); }
    if (/^\d/.test(t)) { const x = Number(t.replace(',', '.')); return () => x; }
    return fail(`Không hiểu “${t}”.`);
  };
  const chain = (next, ops) => () => { let a = next(); while (ops[parts[at]]) { const f = ops[parts[at++]], l = a, r = next(); a = (g) => { const x = l(g), y = r(g); return x === null || y === null ? null : f(x, y); }; } return a; };
  const over = (a, b) => (b ? a / b : null), times = (a, b) => a * b;
  const mul = chain(atom, { '*': times, '×': times, '/': over, '÷': over }), add = chain(mul, { '+': (a, b) => a + b, '-': (a, b) => a - b });
  const used = new Set();
  try { const run = add(); if (at < parts.length) fail(`Thừa “${parts[at]}”.`); return { run, used: [...used] }; } catch (e) { return { err: e.message, used: [] }; }
}
const cache = new Map();
const parsed = (k) => { const f = k.f || `{{${k.src}}}`; if (!cache.has(f)) cache.set(f, parseFormula(f)); return cache.get(f); };

/** Where the figures come from: plan and act both give code -> 12 numbers, null where there is none. */
export function kpiData(m, st, b = { rows: m.rows, t: m.t, cash: m.cash }, label = 'all') {
  const side = (rows, t, cash, has, real) => {
    const all = label === 'all'; let F, O;
    return (code) => {
      const f = FIGS[code], blank = Array(12).fill(null);
      if (f.from === 'cash') { if (!all) return blank; F ??= flows(cash, t.rev); return ALL.map((i) => { const v = f.id === 'end' ? cash[i] : f.id === 'invest' || f.id === 'finance' ? (F.net[i] === null ? null : F.net[i] - F.operate[i]) : F[f.id][i]; return v === null || (real && f.id !== 'end' && !has[i]) ? null : v * 1e9; }); }
      if (f.from === 'ops') { if (!all) return blank; O ??= operate({ ...m, rows, t }, st, real); return O[f.id].month.map((v) => (v === null ? null : v * f.k)); }
      if (f.id === 'spend') return ALL.map((i) => (has[i] ? sum(['cogs', 'opex', 'fc', 'oe'].map((k) => t[k][i] ?? 0)) * 1e9 : null)); // before tax
      return (t[f.id] ?? rows[f.id] ?? blank).map((v, i) => (has[i] && v !== null ? v * 1e9 : null));
    };
  };
  const rows = onlyLabel(st.a.rows, label);
  return { plan: side(b.rows, b.t, b.cash, Array(12).fill(true)), act: side(rows, label === 'all' ? st.a.t : totals(rows), st.act.cash, st.a.has, true) };
}
/** One KPI over some months. get: the plan or act side of kpiData. */
export function kpiValue(k, get, idx) {
  const { run, used } = parsed(k); if (!run || !idx.length) return null;
  const month = (i) => run((c) => get(c)[i]);
  if (k.agg === 'last') return month(idx.at(-1));
  if (k.agg === 'avg') { const v = idx.map(month).filter((x) => x !== null); return v.length ? sum(v) / v.length : null; }
  const whole = Object.fromEntries(used.map((c) => { const v = idx.map((i) => get(c)[i]); return [c, v.includes(null) ? null : FIGS[c].how === 'last' ? v.at(-1) : FIGS[c].how === 'avg' ? sum(v) / v.length : sum(v)]; }));
  return run((c) => whole[c]);
}
export const isMoney = (k) => k.unit === 'đồng';
/** Target over some months: the plan, or the hand-set yearly target. Amounts are spread over the year the way the plan is. */
export function kpiGoal(k, get, idx) {
  const plan = kpiValue(k, get, idx);
  if (k.goal === null || !idx.length) return plan;
  if (k.agg !== 'sum' || k.unit === '%' || k.unit === 'lần' || k.f.includes('/')) return k.goal;
  const year = kpiValue(k, get, ALL); return year && plan !== null ? (k.goal * plan) / year : (k.goal * idx.length) / 12;
}
/** Units are printed beside numbers everywhere, so they never hold HTML signs. */
const plain = (s) => s.replace(/[<>&"']/g, '');
export const kpiShow = (k, v, st) => (v === null || v === undefined ? '—' : isMoney(k) ? (st && st.ui.du !== 'dong' ? cash(st, v / 1e9, false) : fmt(Math.abs(v) >= 1e6 ? Math.round(v / 1e3) * 1e3 : v, 0)) : k.unit === '%' ? `${fmt(v)}%` : `${fmt(v, Math.abs(v) >= 100 ? 0 : 2)} ${k.unit}`);
const showIn = (st) => (k, v) => kpiShow(k, v, st);
const readable = (f) => String(f).replace(/\{\{\s*(\w+)\s*\}\}/g, (_, c) => FIGS[c]?.name ?? c).replace(/\*/g, '×').replace(/\//g, '÷');
const source = (k) => (k.f ? `Công thức: ${k.f.replace(/\{\{|\}\}/g, '')}` : FIGS[k.src].name);
/** 'ok', 'warn' or 'bad' against the KPI's own limits. */
export const level = (k, r) => (r === null ? '' : r * 100 >= k.ok ? 'ok' : r * 100 >= k.warn ? 'warn' : 'bad');
const shown = (r) => (r === null ? '—' : r >= 0.995 && r < 1 ? pct(Math.floor(r * 1000) / 1000) : pct(r, 0));
const tag = (k, r) => `<span class="pill ${level(k, r)}">${shown(r)}</span>`;
const STATE = { ok: 'Đạt', warn: 'Cần chú ý', bad: 'Chưa đạt', '': 'Chưa có số' }, TINT = { ok: '#059669', warn: '#d97706', bad: '#dc2626', '': '#64748b' };

// ---------- Saved list ----------
const UNITS = ['đồng', '%', 'lần', 'khách hàng', 'lead', 'nhân sự', 'cuộc gọi', 'giờ'];
const make = (id, o) => ({ id, name: '', desc: '', src: '', f: '', unit: 'đồng', up: true, agg: 'sum', goal: null, on: true, vs: '', tol: 1, ok: 100, warn: 85, ...o });
const R = (a, b = 'revenue_total') => `{{${a}}} / {{${b}}} * 100`;
export const sampleKpis = () => [
  ['Tổng Doanh Thu', 'Tổng doanh thu thuần ghi nhận trong kỳ, lấy thẳng từ dòng Tổng Doanh Thu của P&L.', 'revenue_total'], ['Lợi Nhuận Gộp', 'Doanh thu còn lại sau khi trừ giá vốn hàng bán.', 'gross_profit'], ['Biên Lợi Nhuận Gộp', 'Mỗi 100 đồng doanh thu còn lại bao nhiêu đồng sau giá vốn.', R('gross_profit')], ['Lợi Nhuận Ròng', 'Lãi cuối cùng sau mọi chi phí và thuế.', 'net_profit'], ['Biên Lợi Nhuận Ròng', 'Mỗi 100 đồng doanh thu còn lại bao nhiêu đồng lãi ròng.', R('net_profit')],
  ['Tỷ lệ OPEX / Doanh thu', 'Chi phí hoạt động chiếm bao nhiêu phần doanh thu.', R('opex_total'), false], ['Giá Vốn Hàng Bán (COGS)', 'Tổng giá vốn của hàng đã bán trong kỳ.', 'cogs_total', false], ['Tỷ lệ Giá Vốn / Doanh thu', 'Giá vốn chiếm bao nhiêu phần doanh thu.', R('cogs_total'), false], ['Chi Phí Hoạt Động (OPEX)', 'Tổng chi phí bán hàng và quản lý trong kỳ.', 'opex_total', false], ['Lợi Nhuận Hoạt Động (EBIT)', 'Lãi trước lãi vay và thuế.', 'ebit'],
].map(([name, desc, s, up = true], i) => make(`k${i}`, { name, desc, up, ...(s.includes('{') ? { f: s, unit: '%' } : { src: s }) }));
const text = (v, n) => String(v ?? '').slice(0, n), num = (v, lo, hi, d) => (Number.isFinite(v) && v >= lo && v <= hi ? v : d);
export function readKpis(list) {
  if (!Array.isArray(list)) return sampleKpis();
  const ids = new Set();
  const out = list.slice(0, 60).map((k) => {
    if (!k || !/^k\d{1,6}$/.test(k.id) || ids.has(k.id)) return null; ids.add(k.id);
    if (k.a !== undefined) { // a save from before formulas could be typed
      const code = (c) => CODE[c] ?? c, op = { '/': '/', '+': '+', '-': '-' }[k.op];
      const old = op ? { f: `{{${code(k.a)}}} ${op} {{${code(k.b)}}}${op === '/' ? ' * 100' : ''}`, unit: op === '/' ? '%' : 'đồng' } : { src: code(k.a) };
      k = make(k.id, { name: k.name, ...old, up: k.up, on: k.on, goal: Number.isFinite(k.goal) ? k.goal * (op === '/' ? 1 : 1e9) : null });
    }
    const v = make(k.id, { name: text(k.name, 80), desc: text(k.desc, 240), src: text(k.src, 40), f: text(k.f, 300), unit: plain(text(k.unit, 16)) || 'đồng', up: k.up !== false, agg: ['sum', 'avg', 'last'].includes(k.agg) ? k.agg : 'sum', goal: num(k.goal, -1e15, 1e15, null), on: k.on !== false, vs: text(k.vs, 8), tol: num(k.tol, 0, 100, 1), ok: num(k.ok, 1, 200, 100), warn: num(k.warn, 0, 200, 85) });
    return (v.f ? parseFormula(v.f).run : known(v.src)) && v.name ? v : null;
  }).filter(Boolean);
  return out.map((k) => ({ ...k, vs: out.some((q) => q.id === k.vs && q !== k) ? k.vs : '' }));
}

// ---------- Pages ----------
/** Everything a page needs about the KPIs, for the plan and the label chosen on it. */
export function board(m, st) {
  const b = basis(m, st), { picked, same } = scope(st), d = kpiData(m, st, b, st.ui.label);
  const has = (k) => ALL.map((i) => kpiValue(k, d.act, [i]) !== null);
  const at = (k, idx) => { const seen = idx.filter((i) => kpiValue(k, d.act, [i]) !== null), v = kpiValue(k, d.act, seen), g = kpiGoal(k, d.plan, seen.length ? seen : idx); return { v, g, r: seen.length ? reach(v, g, k.up) : null }; };
  return { b, picked, same, d, at, has };
}
const monthPick = (st) => `<div class="kbar" role="group" aria-label="Chọn tháng để cộng dồn"><b>Tháng:</b>${MONTHS.map((t, i) => `<button type="button" data-k="mon.${i}" aria-pressed="${st.ui.months[i]}">${t}</button>`).join('')}</div>`;
const chosen = (st, set) => st.kpis.filter((k) => st.ui.pick[set]?.[k.id]);
/** Is this KPI within its allowed distance of the one it is checked against? */
function against(k, st, B) {
  const o = st.kpis.find((q) => q.id === k.vs); if (!o) return '';
  const a = B.at(k, B.picked).v, c = B.at(o, B.picked).v; if (a === null || !c) return '<span class="pill">⇄ chưa có số</span>';
  const off = Math.abs(a / c - 1) * 100; return `<span class="pill ${off <= k.tol ? 'ok' : 'bad'}" title="So với ${esc(o.name)}, dung sai ${fmt(k.tol)}%">⇄ ${off <= k.tol ? 'khớp' : `lệch ${fmt(off)}%`}</span>`;
}
const noData = (st, B) => (st.ui.label !== 'all' ? '<p class="sample">Đang xem một nhãn: chỉ số Dòng tiền và Vận hành không tách được theo nhãn nên để trống.</p>' : B.same.length ? '' : '<p class="note">Chưa có tháng nào đủ số thực đạt trong kỳ đã chọn. Nhập ở <a href="#/thuc-dat">Thực đạt & Đóng sổ</a>.</p>');
const since = (B) => (B.same.length && B.same.length < B.picked.length ? `<p class="fine">Mục tiêu và thực tế so trên ${range(B.same)}, các tháng đã đủ số thực đạt.</p>` : '');
const moneyBar = (st) => unitBar(st).replace('</small>', ' · Chỉ KPI đơn vị <b>tiền</b> đổi theo; KPI %, lần, ngày… giữ nguyên.</small>');
function setup(m, st) {
  const B = board(m, st), off = st.locked, mat = st.ui.kmat === '1', sel = chosen(st, 'kpi');
  const name = (k, full) => `<b>${esc(k.name)}</b>${k.up ? '' : ' <i class="down" title="Càng thấp càng tốt">▼</i>'}${full ? ` <span class="tip" tabindex="0" title="${esc(k.desc || readable(k.f) || source(k))}" aria-label="${esc(k.desc || source(k))}">ⓘ</span>` : ''}`;
  const src = (k) => `<span class="src ${k.f ? 'f' : ''}" title="${esc(k.f ? readable(k.f) : source(k))}">${k.f ? 'ƒ' : '∑'} ${esc(source(k))}</span>`;
  const box = (k) => check(`pick.kpi.${k.id}`, st.ui.pick.kpi?.[k.id], `Chọn ${k.name}`);
  const list = `<div class="scroll plain klist" tabindex="0" role="region" aria-label="Danh sách KPI"><table><thead><tr><th></th><th class="l">Tên KPI</th><th class="l">Nguồn số</th><th>Mục tiêu (KH)</th><th>Thực tế (TĐ)</th><th>% đạt</th><th>Thao tác</th></tr></thead><tbody>${st.kpis.map((k) => { const x = B.at(k, B.picked); return `<tr><td>${box(k)}</td><td class="l">${name(k, true)}<small>Đơn vị: ${esc(k.unit)}${k.goal === null ? '' : ' · mục tiêu riêng'}</small></td><td class="l">${src(k)} ${against(k, st, B)}</td><td><b>${showIn(st)(k, x.g)}</b></td><td><b>${showIn(st)(k, x.v)}</b></td><td>${tag(k, x.r)}</td><td>${btn(`dlg.kpiv.${k.id}`, '⚙️ Cấu hình', '', off)} ${btn(`do.kdel.${k.id}`, st.ui.del === k.id ? 'Bấm lần nữa' : 'Xóa', 'danger', off)}</td></tr>`; }).join('')}</tbody></table></div>`;
  const matrix = () => `<div class="scroll plain kmat" tabindex="0" role="region" aria-label="Ma trận KPI 12 tháng"><table><thead><tr><th></th><th class="l">Tên KPI</th><th class="l">Phân loại</th>${MONTHS.map((t) => `<th>${t}</th>`).join('')}<th>Cả kỳ</th></tr></thead>${st.kpis.map((k) => `<tbody><tr><td rowspan="2">${box(k)}</td><td rowspan="2" class="l">${name(k)}<small>${esc(source(k))}</small></td><td class="l"><small>Mục tiêu</small></td>${ALL.map((i) => `<td>${showIn(st)(k, kpiGoal(k, B.d.plan, [i]))}</td>`).join('')}<td><b>${showIn(st)(k, kpiGoal(k, B.d.plan, B.picked))}</b></td></tr><tr><td class="l"><small>Thực tế</small></td>${ALL.map((i) => { const x = B.at(k, [i]); return `<td class="${level(k, x.r)}">${showIn(st)(k, x.v)}</td>`; }).join('')}<td><b>${showIn(st)(k, B.at(k, B.picked).v)}</b></td></tr></tbody>`).join('')}</table></div>`;
  return `<div class="krow">${monthPick(st)}<button type="button" class="btn ${mat ? 'main' : ''}" data-k="ui.kmat.${mat ? '' : '1'}" aria-pressed="${mat}">▦ Ma trận 12T</button>${btn('dlg.kadd', '＋ Thêm KPI', 'main', off)}${sel.length ? btn('do.kdelsel', st.ui.del === 'kpis' ? `Bấm lần nữa để xóa ${sel.length} KPI` : `Xóa đã chọn (${sel.length})`, 'danger', off) : ''}</div>
    ${contextCard(m, st, B.b)}${moneyBar(st)}${noData(st, B)}${st.kpis.length ? `<section class="card flush">${mat ? matrix() : list}</section>${since(B)}` : '<p class="note">Chưa có KPI nào. Bấm “Thêm KPI”.</p>'}`;
}
function dashboard(m, st, tab, w) {
  const B = board(m, st), off = st.locked, all = st.kpis.filter((k) => k.on), q = (st.ui.kq ?? '').trim().toLowerCase(), ks = all.filter((k) => k.name.toLowerCase().includes(q)), sel = chosen(st, 'kshow').filter((k) => k.on);
  const X = Object.fromEntries(st.kpis.map((k) => [k.id, B.at(k, B.picked)])), got = all.map((k) => [k, X[k.id].r]).filter((x) => x[1] !== null), count = (l) => got.filter(([k, r]) => level(k, r) === l).length;
  const bar = `<div class="krow">${monthPick(st)}${seg('kview', [['grid', '▦ Lưới'], ['list', '☰ Danh sách']], st.ui.kview)}${search('kq', st.ui.kq, '🔎 Tìm KPI')}${sel.length ? `${btn('do.koff', `Ngắt kết nối (${sel.length})`, 'danger', off)}${btn('do.knone', 'Bỏ chọn')}` : btn('do.kall', 'Chọn nhanh ngắt kết nối', '', off || !ks.length)}${btn('dlg.kjoin', '＋ Kết nối KPI', 'main', off)}</div>${contextCard(m, st, B.b)}${moneyBar(st)}${noData(st, B)}`;
  if (!all.length) return `${bar}<p class="note">Chưa có KPI nào trên dashboard. Bấm “Kết nối KPI”.</p>`;
  const top = (name, v, color, icon) => `<section class="card ktile" style="--c:${color}"><div><h3>${name}</h3><strong>${v}</strong></div><i aria-hidden="true">${icon}</i></section>`;
  const now = all.find((k) => k.id === st.ui.kpi) ?? all[0], few = st.ui.kmore !== '1' && ks.length > 8 ? ks.slice(0, 8) : ks, half = w > 980 ? w / 2 - 26 : w;
  const grip = (k) => `${check(`pick.kshow.${k.id}`, st.ui.pick.kshow?.[k.id], `Chọn ${k.name}`)}<span class="grip" aria-hidden="true" ${off ? '' : `draggable="true" data-drag="kmove:${k.id}"`}>⠿</span>`;
  const eye = (k) => `<button type="button" class="eye" data-k="ui.kpi.${k.id}" aria-pressed="${st.ui.kpi === k.id}" aria-label="Xem chi tiết ${esc(k.name)}" title="Xem chi tiết 12 tháng">👁</button>`;
  const card = (k) => { const x = X[k.id], l = level(k, x.r), run = ALL.map((i) => B.at(k, [i]).v).filter((v) => v !== null); return `<section class="card kcard" data-drop="kmove:${k.id}" style="--c:${TINT[l]}"><p>${grip(k)}<span class="pill ${l}">${STATE[l]}</span></p><div class="kname"><h3>${esc(k.name)}</h3>${eye(k)}</div><small>${esc(source(k))}</small><div class="knum"><strong>${shown(x.r)}</strong><span>TT: <b>${showIn(st)(k, x.v)}</b><br>MT: <b>${showIn(st)(k, x.g)}</b></span></div><span class="bar-line"><i style="width:${Math.min(100, (x.r ?? 0) * 100)}%;background:var(--c)"></i></span><div class="ktrend"><span>Xu hướng ${run.length || 12} tháng</span>${run.length > 1 ? spark(run, '#4f46e5', `Xu hướng ${esc(k.name)}`) : ''}</div></section>`; };
  const rows = `<section class="card flush"><div class="scroll plain klist" tabindex="0" role="region" aria-label="Danh sách KPI"><table><thead><tr><th></th><th class="l">KPI</th><th>Mục tiêu</th><th>Thực tế</th><th>% đạt</th><th>Trạng thái</th><th>Thứ tự</th></tr></thead><tbody>${few.map((k) => { const x = X[k.id], l = level(k, x.r); return `<tr><td>${check(`pick.kshow.${k.id}`, st.ui.pick.kshow?.[k.id], `Chọn ${k.name}`)}</td><td class="l"><b>${esc(k.name)}</b> ${eye(k)}<small>${esc(source(k))}</small></td><td><b>${showIn(st)(k, x.g)}</b></td><td><b>${showIn(st)(k, x.v)}</b></td><td>${tag(k, x.r)}</td><td><span class="pill ${l}">${STATE[l]}</span></td><td>${btn(`do.kup.${k.id}`, '<span aria-label="Đưa lên">▲</span>', 'tiny', off || k === all[0])} ${btn(`do.kdown.${k.id}`, '<span aria-label="Đưa xuống">▼</span>', 'tiny', off || k === all.at(-1))}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  const R12 = ALL.map((i) => B.at(now, [i])), axis = (k) => (v) => (isMoney(k) ? (Math.abs(v) >= 1e9 || !v ? `${fmt(v / 1e9, v % 1e9 ? 1 : 0)}${v ? ' tỷ' : ''}` : `${fmt(v / 1e6, 0)} tr`) : k.unit === '%' ? `${fmt(v, 0)}%` : fmt(v, v % 1 ? 1 : 0));
  return `${bar}<div class="ktiles">${top('KPI hiển thị', all.length, '#4f46e5', '☰')}${top('Tỷ lệ đạt trung bình', got.length ? pct(sum(got.map((x) => x[1])) / got.length) : '—', '#7c3aed', '◎')}${top('Đạt mục tiêu', count('ok'), '#059669', '✓')}${top('Cần chú ý (&lt;85%)', count('bad'), '#dc2626', '⚠')}</div>
    ${ks.length ? (st.ui.kview === 'list' ? rows : `<div class="kcards">${few.map(card).join('')}</div>`) : `<p class="note">Không có KPI nào tên “${esc(st.ui.kq)}”.</p>`}${ks.length > 8 ? `<p class="more">${btn(`ui.kmore.${st.ui.kmore === '1' ? '' : '1'}`, st.ui.kmore === '1' ? 'Thu gọn' : `Xem thêm (${ks.length - 8})`)}</p>` : ''}
    <div class="g2 khalf"><section class="card"><div class="card-head"><div><h3>📊 Phân tích chi tiết 12 tháng</h3><p>${esc(now.name)}</p></div><span class="pill">Đơn vị: ${esc(now.unit)}</span></div>${legend([['#a5b4fc', 'Kế hoạch'], ['#6ee7b7', 'Thực tế'], ['#f59e0b', 'Tỷ lệ đạt']])}${combo(half, { labels: MONTHS, h: 300, soft: true, axis: axis(now), label: `${esc(now.name)} theo tháng`, bars: [['Kế hoạch', '#818cf8', ALL.map((i) => kpiGoal(now, B.d.plan, [i]))], ['Thực tế', '#34d399', R12.map((x) => x.v)]], right: ['Tỷ lệ đạt', '#f59e0b', R12.map((x) => (x.r === null ? null : Math.min(200, x.r * 100)))] })}</section>
    <section class="card flush"><div class="card-head"><div><h3>🗓 Ma trận hiệu suất 12 tháng</h3><p>Tỷ lệ hoàn thành KPI theo từng tháng</p></div></div><div class="scroll plain kheat" tabindex="0" role="region" aria-label="Ma trận hiệu suất"><table><thead><tr><th class="l">KPI</th>${MONTHS.map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${all.map((k) => `<tr><td class="l"><b>${esc(k.name)}</b></td>${ALL.map((i) => `<td>${tag(k, B.at(k, [i]).r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section></div>
    ${compare(w, st, { key: 'kcmp', list: all.map((k) => [k.id, esc(k.name), k.up]), has: ALL.map((i) => st.a.has[i]), plan: (id, idx) => kpiGoal(st.kpis.find((k) => k.id === id), B.d.plan, idx), act: (id, idx) => kpiValue(st.kpis.find((k) => k.id === id), B.d.act, idx), show: (id, v) => showIn(st)(st.kpis.find((k) => k.id === id), v), axis: (id, v) => axis(st.kpis.find((k) => k.id === id))(v) })}
    ${units(m, st, now, B)}${since(B)}`;
}
/** The chosen KPI for every label, so the unit that pulls it down is visible. */
function units(m, st, k, B) {
  const { used } = parsed(k), wide = used.some((c) => ['cash', 'ops'].includes(FIGS[c].from));
  const head = `<div class="card-head"><div><h3>🏢 Phân rã theo đơn vị</h3><p>${esc(k.name)}${B.same.length ? ` · ${range(B.same)}` : ''}</p></div></div>`;
  if (wide || !B.same.length) return `<section class="card">${head}<p class="note">${wide ? 'KPI này dùng số Dòng tiền hoặc Vận hành, vốn chỉ có ở mức toàn công ty.' : 'Chưa có số thực đạt trong kỳ đã chọn.'}</p></section>`;
  const src = basis(m, { ...st, ui: { ...st.ui, label: 'all' } });
  const rows = Object.keys(LABEL_COLOR).map((l) => { const r = onlyLabel(src.rows, l), d = kpiData(m, st, { rows: r, t: totals(r), cash: m.cash }, l), g = kpiValue(k, d.plan, B.same), v = kpiValue(k, d.act, B.same); return [l, g, v, reach(v, g, k.up)]; }).filter((x) => x[1] !== null && (x[1] || x[2]));
  const bad = (x) => (k.up ? x[1] - x[2] : x[2] - x[1]), worst = rows.filter((x) => bad(x) > 0).sort((a, b) => bad(b) - bad(a))[0], most = Math.max(...rows.map((x) => Math.abs(x[2])), 1e-9);
  return `<section class="card">${head}${worst ? `<p class="alert warn">⚠ <b>${worst[0]}</b> đang kéo chỉ số xuống nhiều nhất: ${showIn(st)(k, worst[2])}, kế hoạch cùng kỳ ${showIn(st)(k, worst[1])}.</p>` : '<p class="alert ok">✓ Không đơn vị nào kém kế hoạch.</p>'}<div class="scroll plain" tabindex="0" role="region" aria-label="KPI theo đơn vị"><table><thead><tr><th class="l">Đơn vị</th><th>Kế hoạch</th><th>Thực tế</th><th>Chênh lệch</th><th>% đạt</th><th class="l">Độ lớn</th></tr></thead><tbody>${rows.map((x) => `<tr><td class="l"><i class="dot" style="background:${LABEL_COLOR[x[0]]}"></i> ${x[0]}</td><td>${showIn(st)(k, x[1])}</td><td><b>${showIn(st)(k, x[2])}</b></td><td class="${bad(x) > 0 ? 'bad' : 'good'}">${showIn(st)(k, x[2] - x[1])}</td><td>${tag(k, x[3])}</td><td class="l kwide"><span class="bar-line"><i style="width:${(Math.abs(x[2]) / most) * 100}%;background:${LABEL_COLOR[x[0]]}"></i></span></td></tr>`).join('')}</tbody></table></div><p class="fine">Mỗi dòng P&L thuộc đúng một nhãn. Chi nhánh mang chi phí, nhóm hàng và kênh mang doanh thu, nên một số chỉ số chỉ có ở vài nhãn.</p></section>`;
}

// ---------- Dialogs ----------
const area = (key, value, label, max, hint = '') => `<textarea data-k="${key}" maxlength="${max}" rows="2" placeholder="${hint}" aria-label="${label}">${esc(value)}</textarea>`;
const unitBox = (d, label) => `<div>${line(label, input('f.unit', d.unit, 'Đơn vị', 16))}<p class="uchips">${UNITS.map((u) => btn(`do.kset.unit:${u}`, u, 'tiny')).join('')}</p></div>`;
const way = (d) => line('Chiều đánh giá % Đạt', drop('f.up', [['1', '▲ Càng cao càng tốt'], ['0', '▼ Càng thấp càng tốt']], d.up, 'Chiều đánh giá'));
const agg = (d, label) => line(label, drop('f.agg', [['sum', '＋ Cộng dồn (Tích lũy)'], ['avg', '➗ Trung bình các tháng'], ['last', '⏱ Lấy tháng cuối']], d.agg, 'Phương thức gộp kỳ'));
function formula(d, ui) {
  const p = d.f.trim() ? parseFormula(d.f) : null, q = (ui.ktok ?? '').trim().toLowerCase();
  return `<div><b class="lb">Công thức tính toán *</b><p class="kops">${['+', '-', '*', '/', '(', ')'].map((o) => btn(`do.ktok.${o}`, { '*': '×', '/': '÷' }[o] ?? o)).join('')}</p>${area('f.f', d.f, 'Công thức tính toán', 300, '{{ebit}} / {{revenue_total}} * 100')}<p class="${p?.run ? 'good' : 'bad'} ksyn" role="status">${!p ? '' : p.run ? `✓ Cú pháp hợp lệ. <span>${esc(readable(d.f))}</span>` : `✕ ${esc(p.err)}`}</p></div>
    ${search('ktok', ui.ktok, '🔎 Tìm thẻ dữ liệu…')}<div class="ktoks">${FROM.map(([g, name], i) => { const list = inGroup(g).concat(g === 'cost' ? inGroup('fin') : []).filter(([c, f]) => !q || `${f.name} ${c}`.toLowerCase().includes(q)); return `<details ${i === 0 || q ? 'open' : ''}><summary>${name}<span>${list.length}</span></summary><p>${list.map(([c, f]) => btn(`do.ktok.${c}`, f.name, 'tiny')).join('')}</p></details>`; }).join('')}</div>`;
}
const SUGGEST = () => [['sum', 'Các Chỉ Số Tổng Hợp', [...inGroup('sum').map(([c, f]) => [c, f.name]), ['m_net', 'Biên Lợi Nhuận Ròng (%)']]], ['rev', 'Hạng Mục Doanh Thu', inGroup('rev').map(([c, f]) => [c, f.name])], ['cost', 'Hạng Mục Chi Phí', inGroup('cost').filter(([c]) => !c.startsWith('f')).map(([c, f]) => [c, f.name])]];
const have = (kpis, c) => kpis.some((k) => (c === 'm_net' ? k.f.replace(/\s/g, '') === R('net_profit').replace(/\s/g, '') : !k.f && k.src === c));
const ticked = (d) => Object.keys(d.sel).filter((c) => d.sel[c]);
const goalText = (k) => (k.goal === null ? '' : isMoney(k) ? fmt(k.goal, 0) : fmt(k.goal, 2));
export const OPEN = {
  kpiv: (x, id) => ({ id }),
  kadd: () => ({ way: 'auto', grp: 'sum', sel: {}, name: '', desc: '', unit: '%', up: '1', agg: 'sum', f: '' }),
  kjoin: () => ({ sel: {} }),
};
/** The drawer starts from the saved KPI and keeps what is typed until it is saved. */
const draft = (d, k) => ({ name: k.name, desc: k.desc, unit: k.unit, up: k.up ? '1' : '0', src: k.f ? 'f' : k.src, f: k.f || `{{${k.src}}}`, agg: k.agg, goal: goalText(k), vs: k.vs, tol: fmt(k.tol, k.tol % 1 ? 1 : 0), ok: fmt(k.ok, 0), warn: fmt(k.warn, 0), ...d });
export const DIALOGS = {
  kpiv(d, m, st) {
    const k = st.kpis.find((q) => q.id === d.id), v = draft(d, k), srcs = [...figList().filter(([, f]) => f.from !== 'cash' && f.from !== 'ops').map(([c, f]) => [c, f.name]), ...inGroup('cash').map(([c, f]) => [c, `💵 ${f.name}`]), ...inGroup('ops').map(([c, f]) => [c, `📐 ${f.name}`]), ['f', 'ƒ Công thức tự viết']];
    return { side: true, name: 'Cấu hình KPI', h: '◎ Cấu hình KPI', body: `${line('Mã liên kết', `<input type="text" value="KPI_${k.id.toUpperCase()}" disabled aria-label="Mã liên kết">`)}${line('Tên KPI', input('f.name', v.name, 'Tên KPI', 80))}<label class="line">Mô tả KPI *${area('f.desc', v.desc, 'Mô tả KPI', 240)}</label><div class="two">${unitBox(v, 'Đơn vị')}${way(v)}</div>${line('Nguồn số liệu (P&L · 💵 Dòng tiền · 📐 Vận hành)', drop('f.src', srcs, v.src, 'Nguồn số liệu'))}${v.src === 'f' ? formula(v, st.ui) : ''}${agg(v, 'Phương thức gộp kỳ')}${line(`Mục tiêu riêng cả năm (${esc(v.unit)})`, input('f.goal', v.goal, 'Mục tiêu riêng cả năm', 24, 'Để trống: lấy theo kế hoạch'))}<div class="two">${line('Đạt từ (%)', input('f.ok', v.ok, 'Đạt từ bao nhiêu phần trăm', 5))}${line('Cần chú ý từ (%)', input('f.warn', v.warn, 'Cần chú ý từ bao nhiêu phần trăm', 5))}</div><div class="two">${line('Đối soát với KPI khác <i>(tùy chọn)</i>', drop('f.vs', [['', '— Không đối soát —'], ...st.kpis.filter((q) => q !== k).map((q) => [q.id, q.name])], v.vs, 'Đối soát với KPI khác'))}${line('Dung sai đối soát (%)', input('f.tol', v.tol, 'Dung sai đối soát', 5))}</div>`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.ksave', '💾 Lưu cấu hình', 'main', st.locked)}` };
  },
  kadd(d, m, st) {
    const tabs = `<div class="ktabs" role="group"><button type="button" data-k="do.kset.way:auto" aria-pressed="${d.way === 'auto'}">✨ Đề xuất tự động</button><button type="button" data-k="do.kset.way:hand" aria-pressed="${d.way === 'hand'}">🛠️ Tạo mới thủ công</button></div>`, base = { wide: true, h: '◎ Khởi Tạo KPI Tài Chính', name: 'Khởi tạo KPI tài chính' };
    if (d.way === 'hand') return { ...base, body: `${tabs}<div class="two">${line('Tên KPI *', input('f.name', d.name, 'Tên KPI', 80, 'Biên EBIT / Doanh thu'))}${unitBox(d, 'Đơn vị đo lường')}</div><label class="line">Mô tả KPI *${area('f.desc', d.desc, 'Mô tả KPI', 240, 'KPI này đo điều gì')}</label><div class="two">${agg(d, 'Tính gộp kỳ (Cả năm)')}${way(d)}</div>${formula(d, st.ui)}`, foot: `${btn('dlg.close', 'Hủy bỏ')}${btn('do.kmake', '＋ Tạo & Liên kết', 'main')}` };
    const groups = SUGGEST(), [, , list] = groups.find((g) => g[0] === d.grp), q = (st.ui.kfind ?? '').trim().toLowerCase(), see = list.filter(([, n]) => n.toLowerCase().includes(q)), free = see.filter(([c]) => !have(st.kpis, c)).map((x) => x[0]), full = free.length && free.every((c) => d.sel[c]);
    return { ...base, body: `${tabs}<div class="ksug"><div>${groups.map(([g, name, l]) => `<button type="button" data-k="do.kset.grp:${g}" aria-pressed="${d.grp === g}">${name}<span>${l.length}</span></button>`).join('')}</div><div><p class="kfind">${search('kfind', st.ui.kfind, '🔎 Tìm chỉ số trong nhóm…')}${btn(`do.kpickall.${free.join(',')}`, full ? '☐ Bỏ chọn nhóm' : '☑ Chọn tất cả trong nhóm', '', !free.length)}</p><ul>${see.map(([c, n]) => `<li><label>${check(`f.sel.${c}`, d.sel[c], n, have(st.kpis, c))}<span>${esc(n)}</span>${have(st.kpis, c) ? '<small>đã có</small>' : ''}</label></li>`).join('') || '<li><label><span>Không tìm thấy</span></label></li>'}</ul></div></div>`, foot: `<p>Đã chọn: <b>${ticked(d).length}</b> chỉ số gợi ý</p>${btn('dlg.close', 'Hủy bỏ')}${btn('do.klink', '🔗 Liên kết ngay', 'main', !ticked(d).length)}` };
  },
  kjoin: (d, m, st) => { const rest = st.kpis.filter((k) => !k.on); return { h: '＋ Kết nối KPI vào Dashboard', name: 'Kết nối KPI', body: rest.length ? `<ul class="kjoin">${rest.map((k) => `<li><label>${check(`f.sel.${k.id}`, d.sel[k.id], k.name)}<span>${esc(k.name)}</span></label></li>`).join('')}</ul>` : '<p>Mọi KPI đã có trên dashboard. Muốn thêm chỉ số mới, bấm “Tạo KPI mới”.</p>', foot: `${btn('dlg.kadd', 'Tạo KPI mới')}${btn('do.kon', '🔗 Kết nối', 'main', !ticked(d).length)}` }; },
};

// ---------- Buttons ----------
const NEXT = (kpis) => { let n = Math.max(-1, ...kpis.map((k) => Number(k.id.slice(1)))); return () => `k${(n += 1)}`; };
/** Checks shared by both forms; returns the KPI's fields, or null with d.err set. */
function checked(d, v) {
  const bad = (msg) => { d.err = msg; return null; }, useF = v.src === undefined || v.src === 'f';
  if (!v.name.trim()) return bad('Hãy đặt tên cho KPI.');
  if (!v.desc.trim()) return bad('Hãy ghi mô tả để người khác hiểu KPI này đo gì.');
  if (!v.unit.trim()) return bad('Hãy ghi đơn vị.');
  if (useF) { if (!v.f.trim()) return bad('Hãy viết công thức.'); const p = parseFormula(v.f); if (!p.run) return bad(p.err); if (!p.used.length) return bad('Công thức cần ít nhất một thẻ dữ liệu.'); }
  return { name: v.name.trim(), desc: v.desc.trim(), unit: plain(v.unit.trim()), up: v.up === '1', agg: v.agg, src: useF ? '' : v.src, f: useF ? v.f.trim() : '' };
}
export const ACTIONS = {
  kset(x, arg, { ui }) { const at = arg.indexOf(':'); ui.dlg[arg.slice(0, at)] = arg.slice(at + 1); ui.dlg.err = ''; },
  ktok(x, t, { ui, state }) { const d = ui.dlg, now = d.f ?? draft(d, state.kpis.find((k) => k.id === d.id)).f; d.f = `${now.trimEnd()} ${FIGS[t] ? `{{${t}}}` : t}`.trimStart().slice(0, 300); d.err = ''; },
  kpickall(x, ids, { ui }) { const l = ids.split(','), on = !l.every((c) => ui.dlg.sel[c]); for (const c of l) ui.dlg.sel[c] = on; },
  klink(x, _, { ui, state }) {
    const id = NEXT(state.kpis), add = ticked(ui.dlg).filter((c) => !have(state.kpis, c)).map((c) => make(id(), c === 'm_net' ? { name: 'Biên Lợi Nhuận Ròng', desc: 'Lãi ròng trên mỗi 100 đồng doanh thu.', f: R('net_profit'), unit: '%' } : { name: FIGS[c].name, desc: `Lấy thẳng từ dòng ${FIGS[c].name} của P&L.`, src: c, up: !COSTLY(c) }));
    if (state.kpis.length + add.length > 60) { ui.dlg.err = 'Tối đa 60 KPI.'; return; }
    state.kpis.push(...add); ui.dlg = null; return `Đã thêm ${add.length} KPI.`;
  },
  kmake(x, _, { ui, state }) { const d = ui.dlg, v = checked(d, d); if (!v) return; if (state.kpis.length >= 60) { d.err = 'Tối đa 60 KPI.'; return; } state.kpis.push(make(NEXT(state.kpis)(), v)); ui.dlg = null; return `Đã thêm KPI “${v.name}”.`; },
  ksave(x, _, { ui, state }) {
    const d = ui.dlg, k = state.kpis.find((q) => q.id === d.id), v = draft(d, k), next = checked(d, v); if (!next) return;
    const raw = String(v.goal).trim(), goal = raw === '' ? null : next.unit === 'đồng' ? (parseMoney(raw) ?? NaN) * 1e9 : parseNum(raw.replace('%', '')) ?? NaN, [ok, warn, tol] = [v.ok, v.warn, v.tol].map(parseNum);
    if (Number.isNaN(goal)) { d.err = next.unit === 'đồng' ? 'Mục tiêu riêng: nhập đủ số đồng, hoặc gõ tắt 350 tr, 3,5 tỷ.' : 'Mục tiêu riêng phải là một số.'; return; }
    if (ok === null || warn === null || ok <= 0 || ok > 200 || warn < 0 || warn >= ok) { d.err = 'Ngưỡng “Cần chú ý” phải thấp hơn ngưỡng “Đạt”, và “Đạt” không quá 200%.'; return; }
    if (tol === null || tol < 0 || tol > 100) { d.err = 'Dung sai từ 0 đến 100%.'; return; }
    Object.assign(k, next, { goal, ok, warn, tol, vs: v.vs }); ui.dlg = null; return `Đã lưu KPI “${k.name}”.`;
  },
  kdel(x, id, { state, sure }) { if (!sure(id)) return; const k = state.kpis.find((q) => q.id === id); state.kpis = state.kpis.filter((q) => q !== k); for (const q of state.kpis) if (q.vs === id) q.vs = ''; return `Đã xóa KPI “${k.name}”.`; },
  kdelsel(x, _, { state, ui, sure }) { if (!sure('kpis')) return; const gone = new Set(state.kpis.filter((k) => ui.pick.kpi?.[k.id]).map((k) => k.id)); state.kpis = state.kpis.filter((k) => !gone.has(k.id)); for (const q of state.kpis) if (gone.has(q.vs)) q.vs = ''; ui.pick.kpi = {}; return `Đã xóa ${gone.size} KPI.`; },
  kall(x, _, { state, ui }) { const q = (ui.kq ?? '').trim().toLowerCase(); ui.pick.kshow = Object.fromEntries(state.kpis.filter((k) => k.on && k.name.toLowerCase().includes(q)).map((k) => [k.id, true])); },
  knone(x, _, { ui }) { ui.pick.kshow = {}; },
  koff(x, _, { state, ui }) { const l = state.kpis.filter((k) => k.on && ui.pick.kshow?.[k.id]); for (const k of l) k.on = false; ui.pick.kshow = {}; return `Đã ngắt ${l.length} KPI khỏi dashboard. KPI vẫn còn ở tab Thiết lập.`; },
  kon(x, _, { state, ui }) { const l = state.kpis.filter((k) => ui.dlg.sel[k.id]); for (const k of l) k.on = true; ui.dlg = null; return `Đã kết nối ${l.length} KPI.`; },
  kmove(x, arg, { state }) { const [from, to] = arg.split('>'), l = state.kpis, a = l.findIndex((k) => k.id === from), b = l.findIndex((k) => k.id === to); if (a < 0 || b < 0 || a === b) return; l.splice(b, 0, l.splice(a, 1)[0]); },
  kup: (x, id, { state }) => shift(state.kpis, id, -1), kdown: (x, id, { state }) => shift(state.kpis, id, 1),
};
/** Swap with the next KPI that is also on the dashboard. */
function shift(l, id, by) { const a = l.findIndex((k) => k.id === id); let b = a + by; while (l[b] && !l[b].on) b += by; if (l[b]) [l[a], l[b]] = [l[b], l[a]]; }
export const UI = { kpi: '', kmat: '', kview: 'grid', kq: '', kmore: '', kcmp: '', ktok: '', kfind: '' };
export const MODULES = {
  kpi: { menu: 'KPI Tài chính', icon: '📌', color: '#4f46e5', labels: true, tabs: ['📌 Thiết lập KPI', '🧭 Dashboard KPI'], eyebrow: 'Phân tích', h1: 'KPI Tài chính', h: 'KPI Tài chính', sub: '', about: 'Đo lường bằng chỉ số KPI: tab <b>Thiết lập KPI</b> để ánh xạ chỉ số → nguồn P&L (tổng hợp / danh mục / công thức), tab <b>Dashboard KPI</b> để xem tỷ lệ đạt, xu hướng 12 tháng & cảnh báo. Mục tiêu lấy từ Kế hoạch, Thực tế từ Thực đạt · lũy kế theo tháng.', view: (m, st, tab, w) => (tab ? dashboard : setup)(m, st, tab, w) },
};
