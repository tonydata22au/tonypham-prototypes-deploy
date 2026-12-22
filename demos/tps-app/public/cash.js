// Cash management report, plan against actual, and working capital by month-end snapshot.
import { PLAN, CASH, compute, flows, parseNum } from './model.js';
import { fmt, MONTHS, combo, donut, runway, bridge, goalLine } from './charts.js';
import { ALL, on, dong, planOf, compare } from './common.js';
import { pct, sum, list, card, title, legend, tile, alertBox, bar, seg, esc, btn, drop, upload, field, input, line, grid, head, edge } from './ui.js';

/** Money in tỷ as the product writes it: one decimal, or whole triệu. */
export const money = (x) => (Math.abs(x) < 5e-7 ? '0' : Math.abs(x) >= 0.9995 ? `${fmt(x)} tỷ` : `${fmt(x * 1000, 0)} tr`);
const YEAR = 2027, half = (w) => (w > 760 ? w / 2 - 34 : w - 30);

// ---------- Cash report ----------
const UNITS = { d: ['đồng', 1e9, '₫', 0], k: ['nghìn', 1e6, 'nghìn ₫', 0], tr: ['triệu', 1e3, 'triệu ₫', 0], ty: ['tỷ', 1, 'tỷ ₫', 2] };
/** Months, balances, revenue and P&L rows of the forecast on screen. "roll" keeps actual balances where they are known and forecasts the rest from the last one. */
function source(m, st) {
  if (st.ui.mode === 'act') return { cash: st.act.cash, rev: st.a.t.rev, net: st.a.t.net, rows: st.a.rows, tax: st.a.t.tax, ok: ALL.map((i) => st.a.has[i]) };
  const saved = !['now', 'roll'].includes(st.ui.cf) && planOf(st, st.ui.cf), p = saved ? compute(saved) : m, all = ALL.map(() => true);
  if (st.ui.cf !== 'roll') return { cash: p.cash, rev: p.t.rev, net: p.t.net, rows: p.rows, tax: p.t.tax, ok: all };
  const n = Math.max(0, ALL.findIndex((i) => st.act.cash[i] === null || !st.a.has[i])) || (st.act.cash[0] !== null && st.a.has[0] ? 12 : 0), mix = (a, b) => ALL.map((i) => (i < n ? a[i] : b[i])), move = flows(m.cash, m.t.rev).net, cash = [];
  ALL.forEach((i) => cash.push(i < n ? st.act.cash[i] : (i ? cash[i - 1] : CASH.open) + move[i]));
  return { cash, rev: mix(st.a.t.rev, m.t.rev), net: mix(st.a.t.net, m.t.net), tax: mix(st.a.t.tax, m.t.tax), rows: Object.fromEntries(Object.keys(m.rows).map((id) => [id, mix(st.a.rows[id] ?? Array(12).fill(0), m.rows[id])])), ok: all, seen: n };
}
/** Money in and out by kind, for the chosen months. Payments to suppliers are what is left, so both lists add up to the totals. */
export function cashParts(s, f, idx) {
  const r = (...ids) => sum(ids.map((id) => on(s.rows[id] ?? [], idx))), plus = (v) => on(v.map((x) => Math.max(0, x)), idx), minus = (v) => on(v.map((x) => Math.max(0, -x)), idx), all = on(f.in, idx), out = on(f.out, idx);
  const come = [['Thu bán lẻ Điện máy', r('r1'), '#059669'], ['Thu bán buôn / đại lý', r('r3'), '#10b981'], ['Thu kênh online (TMĐT)', r('r4'), '#34d399'], ['Thu bán lẻ Gia dụng', r('r2'), '#6ee7b7'], ['Thu xuất khẩu', r('r5'), '#a7f3d0']];
  const go = [['Lương & bảo hiểm', r('c2', 'o2', 'o3'), '#ef4444'], ['Mua sắm tài sản / đầu tư (CAPEX)', minus(CASH.invest), '#f87171'], ['Chi phí marketing', r('o1'), '#fb923c'], ['Thuế nộp NSNN', Math.max(0, on(s.tax, idx)), '#fbbf24'], ['Thuê, vận chuyển, lãi vay, trả nợ, khác', r('o4', 'o5', 'o7', 'o8', 'o9', 'f1', 'f2') + minus(CASH.finance), '#d97706']];
  return { in: [...come, ['Khác', Math.max(0, all - sum(come.map((x) => x[1]))), '#0f8f80']], out: [['Trả nhà cung cấp / mua hàng', Math.max(0, out - sum(go.map((x) => x[1]))), '#dc2626'], ...go], borrowed: plus(CASH.finance) };
}
const cashBar = (st) => card(`<span aria-hidden="true">💵</span><b>Bản dự báo đang xem</b>${drop('ui.cf', [['now', '⭐ Dự báo cơ sở'], ['roll', '🔄 Cuốn chiếu (thực đạt + dự báo)'], ...st.plans.map((p) => [p.id, `🗂️ ${p.name}`])], st.ui.cf, 'Bản dự báo')}<span class="pill base">${st.ui.cf === 'now' ? '⭐ Bản cơ sở' : st.ui.cf === 'roll' ? '🔄 Cuốn chiếu' : '🗂️ Bản đã lưu'}</span><i class="sep"></i><span>Số dư đầu năm <b>${dong(CASH.open)}</b> · Ngưỡng tồn quỹ <b>${dong(PLAN.threshold)}</b></span>`, 'cash-src');
function cashReport(m, st, tab, w) {
  const real = st.ui.mode === 'act', s = source(m, st), f = flows(s.cash, s.rev), idx = ALL.filter((i) => f.net[i] !== null && s.ok[i]), [uname, k, sign, d] = UNITS[st.ui.cu] ?? UNITS.tr, n = (v) => fmt(v * k, d), plus = (v) => (v > 0 ? '+' : '') + n(v), whole = idx.length === 12 ? 'Cả năm' : idx.length ? `T${idx[0] + 1}–T${idx.at(-1) + 1}` : '';
  const top = `${cashBar(st)}<p class="hint">Báo cáo quản trị dòng tiền: cảnh báo âm quỹ, burn rate & đường băng tiền mặt, đối soát Lãi ↔ Tiền.${s.seen !== undefined ? ` Bản cuốn chiếu lấy số dư thật ${s.seen ? `T1–T${s.seen}` : '(chưa có)'}, các tháng sau cộng tiếp dòng tiền dự báo.` : ''}</p>
    ${card(`<b>Chế độ:</b>${seg('mode', [['plan', 'Kế hoạch'], ['act', 'Thực đạt']], real ? 'act' : 'plan')}<i class="sep"></i><b>Đơn vị hiển thị:</b>${seg('cu', Object.entries(UNITS).map(([id, u]) => [id, u[0]]), st.ui.cu)}<span class="end">Số theo <b>${real ? 'Thực đạt' : 'Kế hoạch'}</b> · đơn vị <b>${sign}</b></span>`, 'cash-mode')}`;
  if (!idx.length) return `${top}<p class="note">Chưa có tháng nào đủ cả số dư tiền và thực đạt. Nhập số dư ở tab <a href="#/2/2">Thực đạt</a>, nhập doanh thu và chi phí ở <a href="#/thuc-dat">Thực đạt & Đóng sổ</a>.</p>`;
  const low = idx.reduce((x, i) => (s.cash[i] < s.cash[x] ? i : x), idx[0]), need = idx.filter((i) => s.cash[i] < PLAN.threshold), below = idx.filter((i) => s.cash[i] < 0), net = on(f.net, idx), last = idx.at(-1), all = on(f.in, idx), out = on(f.out, idx);
  const profit = on(s.net, idx), inv = on(CASH.invest, idx), fin = on(CASH.finance, idx), rest = net - profit - inv - fin, gap = net - profit, parts = cashParts(s, f, idx), burn = out / idx.length, lost = idx.filter((i) => f.net[i] < 0);
  const cell = (v) => (Math.abs(v) < 5e-7 ? '<span class="good">0</span>' : `<span class="${v < 0 ? 'bad' : 'good'}">${st.ui.cu === 'tr' ? money(v) : n(v)}</span>`), row = (name, v, cls = '') => ({ cls, cells: [`<b>${name}</b>`, ...idx.map((i) => cell(v[i])), `<b>${cell(on(v, idx))}</b>`] });
  return `${top}
    ${below.length ? alertBox(`⚠ <b>Cảnh báo âm quỹ:</b> số dư cuối kỳ &lt; 0 ở tháng ${list(below)}. Cần huy động tiền hoặc giãn chi trước các tháng này.`) : need.length ? alertBox(`⚠ <b>Dưới ngưỡng tồn quỹ:</b> số dư cuối kỳ &lt; ${fmt(PLAN.threshold, 0)} tỷ ở tháng ${list(need)}. Nên chuẩn bị nguồn vốn trước các tháng này.`, 'warn') : alertBox('✓ Không tháng nào dưới ngưỡng tồn quỹ.', 'ok')}
    <div class="tiles">${tile('Tổng thu', n(all), `${whole} · ${sign}`, '#059669')}${tile('Tổng chi', n(out), `${whole} · ${sign}`, '#dc2626')}${tile('Dòng tiền thuần', plus(net), `Thu − Chi ${whole.toLowerCase()} · ${sign}`, net < 0 ? '#dc2626' : '#059669')}${tile(last === 11 ? 'Số dư cuối năm' : 'Số dư cuối kỳ', n(s.cash[last]), `Cuối kỳ ${MONTHS[last]} · ${sign}`, '#4f46e5')}${tile('Tháng thiếu hụt', need.length, below.length ? `Âm quỹ: ${list(below)}` : need.length ? `Dưới ngưỡng: ${list(need)}` : 'Không có', need.length ? '#dc2626' : '#059669')}${tile('Tồn quỹ thấp nhất', n(s.cash[low]), `Vào Tháng ${low + 1} · ${sign}`, s.cash[low] < PLAN.threshold ? '#dc2626' : '#059669')}</div>
    <div class="g2">${card(title('Dòng thu vs Dòng chi theo tháng', 'Thu/chi từng tháng & dòng tiền thuần') + legend([['#6ee7b7', 'Dòng thu'], ['#fca5a5', 'Dòng chi'], ['#4f46e5', 'Dòng tiền thuần']]) + combo(half(w), { labels: idx.map((i) => MONTHS[i]), h: 236, axis: money, low: '#dc2626', label: 'Thu và chi theo tháng', bars: [['Dòng thu', '#6ee7b7', idx.map((i) => f.in[i])], ['Dòng chi', '#fca5a5', idx.map((i) => f.out[i])]], lines: [['Dòng tiền thuần', '#4f46e5', idx.map((i) => f.net[i])]] }))}
    ${card(title('💧 Đường băng tiền mặt — Số dư cuối kỳ tích lũy', `Số dư quỹ qua ${idx.length} tháng · đoạn <b class="bad">dưới 0 = âm quỹ</b> · đường cam = ngưỡng tồn quỹ tối thiểu`) + runway(half(w), idx.length > 1 ? idx.map((i) => MONTHS[i]) : [MONTHS[idx[0]], ''], idx.map((i) => s.cash[i]), { limit: PLAN.threshold, limitName: 'Ngưỡng tồn quỹ', zeroName: 'Âm quỹ (0)', label: 'Số dư quỹ cuối tháng', show: money }))}</div>
    <div class="edges three">${edge('🔥 Burn rate · chi bình quân', `${n(burn)} <small>${sign}/tháng</small>`, `Tổng chi ${whole.toLowerCase()} ÷ ${idx.length} tháng`, '#ea580c')}${edge('Tháng chi nhiều hơn thu', lost.length ? `${lost.length} tháng` : 'Không có', lost.length ? `${list(lost)} · hụt bình quân ${money(-on(f.net, lost) / lost.length)}/tháng` : 'Tháng nào cũng thu đủ bù chi', lost.length ? '#dc2626' : '#0f9f75')}${edge('Quỹ đủ chi được', `${fmt(Math.max(0, s.cash[last]) / burn)} tháng`, `Số dư cuối ${MONTHS[last]} ÷ chi bình quân, nếu không thu thêm đồng nào`, '#4f46e5')}</div>
    ${card(`${head('🔀 Lưu chuyển tiền tệ theo 3 hoạt động')}${grid(['Lưu chuyển tiền thuần', ...idx.map((i) => MONTHS[i]), whole], [row('Kinh doanh (KD)', f.operate), row('Đầu tư (ĐT)', CASH.invest), row('Tài chính (TC)', CASH.finance), row('Tổng lưu chuyển thuần', f.net, 'sumline')], 'flow3', [0])}`, 'flush bar-card')}
    <div class="g-why">${card(`${head('⚖️ Đối soát Lãi ↔ Tiền — vì sao lãi không bằng tiền?')}<p class="why"><span class="pill ${gap < 0 ? 'bad' : 'ok'}">${gap < 0 ? '▼ Tiền THẤP hơn lãi' : '▲ Tiền CAO hơn lãi'} ${n(Math.abs(gap))} ${sign}</span> Lãi trên sổ <b>${n(profit)}</b> ${gap < 0 ? 'nhưng tiền thực về chỉ' : 'còn tiền thực về'} <b>${n(net)} ${sign}</b><br>— ${gap < 0 ? 'chênh lệch bị giữ ở công nợ phải thu / tồn kho, hoặc đã chi mua tài sản, trả nợ gốc.' : 'phần hơn đến từ khấu hao (không tốn tiền), vay thêm hoặc trả nhà cung cấp chậm hơn.'}</p><div class="pad">${legend([['#4f46e5', 'Lợi nhuận (điểm đầu)'], ['#10b981', 'Cộng tiền'], ['#ef4444', 'Trừ tiền'], ['#0891b2', 'Dòng tiền thuần (điểm cuối)']])}${bridge(w > 760 ? w * 0.57 - 40 : w - 30, [['Lợi nhuận ròng', profit, real ? 'Thực đạt' : 'Kế hoạch'], ['Đầu tư', inv, 'mua/thanh lý tài sản'], ['Tài chính', fin, 'vay / trả nợ / góp vốn'], ['Vốn lưu động', rest, 'công nợ, tồn, khấu hao'], ['Dòng tiền thuần', net, `Thu − Chi`]], { label: 'Từ lợi nhuận ròng tới dòng tiền thuần', show: n, axis: money })}</div>`, 'flush bar-card')}
    <div class="col">${card(title('⬇️ Cơ cấu DÒNG THU') + donut(parts.in, 'Cơ cấu dòng thu'), 'mid')}${card(title('⬆️ Cơ cấu DÒNG CHI') + donut(parts.out, 'Cơ cấu dòng chi'), 'mid')}</div></div>
    ${need.length ? card(`${head(`🩹 Thiếu hụt tiền (cash gap) — ${need.length} tháng cần xử lý`)}<div class="gaps">${need.map((i) => `<div class="${s.cash[i] < 0 ? 'neg' : ''}"><p><span class="pill ${s.cash[i] < 0 ? 'bad' : 'warn'}">${s.cash[i] < 0 ? 'Âm quỹ' : 'Dưới ngưỡng'}</span><b>Tháng ${i + 1}</b><strong>${dong(s.cash[i])}</strong></p><small>Gợi ý huy động ~ <b>${dong(PLAN.threshold - s.cash[i])}</b></small></div>`).join('')}</div>`, 'flush bar-card') : ''}
    ${cashPanel(m, st, w)}`;
}
const FLOWS = [['in', 'Dòng tiền THU (vào)', true], ['out', 'Dòng tiền CHI (ra)', false], ['net', 'Dòng tiền thuần', true], ['cash', 'Số dư tiền cuối kỳ', true], ['operate', 'LC thuần từ Kinh doanh', true], ['invest', 'LC thuần từ Đầu tư', true], ['finance', 'LC thuần từ Tài chính', true]];
function cashPanel(m, st, w) {
  const p = flows(m.cash, m.t.rev), a = flows(st.act.cash, st.a.t.rev), has = ALL.map((i) => a.net[i] !== null && st.a.has[i]), get = (f, cash) => (id, idx) => (id === 'cash' ? cash[idx.at(-1)] : on(id === 'invest' ? CASH.invest : id === 'finance' ? CASH.finance : f[id], idx));
  return compare(w, st, { key: 'fm', list: FLOWS, plan: get(p, m.cash), act: get(a, st.act.cash), has, show: (id, v) => money(v), note: 'Dòng tiền đầu tư và tài chính là số mẫu, giống nhau ở kế hoạch và thực đạt. Tháng chưa có số dư tiền thực đạt thì để trống.' });
}
function cashCompare(m, st, tab, w) {
  const got = st.act.cash, seen = ALL.filter((i) => got[i] !== null), p = flows(m.cash, m.t.rev), a = flows(got, st.a.t.rev), n = (v) => fmt(v * 1000, 0), diff = (v) => `<b class="${v < 0 ? 'bad' : 'good'}">${v > 0 ? '+' : ''}${n(v)}</b>`;
  if (!seen.length) return `${cashBar({ ...st, ui: { ...st.ui, cf: 'now' } })}<p class="note">Chưa có số dư tiền thực đạt. Nhập ở tab <a href="#/2/2">Thực đạt</a>.</p>`;
  const last = seen.at(-1), gap = got[last] - m.cash[last], off = seen.filter((i) => got[i] < PLAN.threshold);
  return `<div class="tiles">${tile(`Kế hoạch cuối ${MONTHS[last]}`, money(m.cash[last]), 'Số dư dự báo', '#4f46e5')}${tile(`Thực đạt cuối ${MONTHS[last]}`, money(got[last]), 'Số dư đã nhập', '#0f766e')}${tile('Chênh lệch', `${gap > 0 ? '+' : ''}${money(gap)}`, gap < 0 ? 'Ít tiền hơn kế hoạch' : 'Không thấp hơn kế hoạch', gap < 0 ? '#dc2626' : '#059669')}${tile('Tháng dưới ngưỡng', off.length, off.length ? list(off) : 'Không có', off.length ? '#dc2626' : '#059669')}</div>
    ${cashPanel(m, st, w)}
    ${card(`${head('📋 Từng tháng', 'triệu đồng')}${grid(['Tháng', 'Thuần KH', 'Thuần TĐ', 'Số dư KH', 'Số dư TĐ', 'Chênh số dư'], ALL.map((i) => [`<b>${MONTHS[i]}</b>`, n(p.net[i]), a.net[i] === null ? '—' : n(a.net[i]), n(m.cash[i]), got[i] === null ? '—' : n(got[i]), got[i] === null ? '—' : diff(got[i] - m.cash[i])]), 'flow3', [0])}`, 'flush bar-card')}`;
}

// ---------- Working capital: one snapshot of debts and stock per month end, in triệu ----------
export const AGES = [['Hiện hành', '#0f8f80'], ['1–30 ngày', '#3b82f6'], ['31–60 ngày', '#d49a2c'], ['61–90 ngày', '#e8743b'], ['>90 ngày', '#d94a5a']];
const GROUPS = ['#4f46e5', '#059669', '#dc2626', '#d97706', '#0891b2', '#7c3aed', '#64748b'], DAYS = 365 / 12;
// name, not due, 1–30, 31–60, 61–90, over 90 days late
const AR = [['Đối tác Xuất khẩu Mekong', 249.6, 57.6, 0, 28.8, 0], ['Đại lý An Phát', 172.8, 86.4, 48, 0, 0], ['Chuỗi bán lẻ Hòa Bình (ĐN)', 201.6, 33.6, 0, 0, 0], ['Đại lý Phương Nam', 124.8, 38.4, 0, 0, 0], ['Siêu thị Minh Long (HN)', 139.2, 0, 0, 0, 0], ['Siêu thị Tây Đô (Cần Thơ)', 72, 24, 0, 0, 0], ['Cửa hàng Đức Thành (HCM)', 19.2, 15.36, 19.2, 0, 38.4], ['Sàn TMĐT (Shopee/Lazada)', 86.4, 0, 0, 0, 0]];
const AP = [['Nhà máy Điện lạnh Miền Bắc', 336, 48, 0, 0, 0], ['Công ty Gia dụng Sài Gòn', 192, 38.4, 0, 0, 0], ['Tổng kho Điện tử Á Châu', 163.2, 0, 24, 0, 0], ['Vận tải Bắc Nam', 76.8, 19.2, 0, 0, 0], ['Xưởng Phụ kiện Đông Anh', 52.8, 0, 0, 0, 0]];
// code, name, group, units, triệu, lowest and highest units wanted, days since the last sale
const INV = [['DM-TL300', 'Tủ lạnh Inverter 300L', 'Điện máy', 131, 746.7, 60, 200, 12], ['DM-MG090', 'Máy giặt cửa trước 9kg', 'Điện máy', 96, 624, 50, 150, 18], ['DM-TV055', 'Smart Tivi 55 inch', 'Điện máy', 38, 452.2, 45, 120, 9], ['DM-DH120', 'Điều hòa 12000 BTU', 'Điện máy', 24, 220, 20, 90, 104], ['GD-NC018', 'Nồi cơm điện 1,8L', 'Gia dụng', 290, 408, 300, 900, 15], ['GD-BN005', 'Bộ nồi inox 5 món', 'Gia dụng', 350, 395.015, 200, 600, 205], ['XK-GD001', 'Hàng gia dụng xuất khẩu', 'Xuất khẩu', 820, 491, 500, 1500, 33], ['PK-LD010', 'Bộ phụ kiện lắp đặt', 'Phụ kiện', 1900, 88, 900, 3000, 41], ['PK-LL002', 'Lõi lọc thay thế', 'Phụ kiện', 720, 56, 300, 1200, 26]];
const round = (v) => Math.round(v * 1000) / 1000, times = (rows, k, from = 1, to = 99) => rows.map((r) => r.map((v, j) => (typeof v === 'number' && j >= from && j <= to ? round(v * k) : v)));
const shot = (ar, ap, inv) => ({ own: false, ar: times(AR, ar), ap: times(AP, ap), inv: times(INV, inv, 4, 4) });
export const sampleWc = () => ({ per: { 9: shot(0.92, 0.9, 0.83), 10: shot(0.96, 0.95, 0.91), 11: shot(1, 1, 1) }, lim: { near: 85, slow: 90, dead: 180, bad: 0 } });
const KEEP = sampleWc(), filled = (per) => ALL.filter((i) => per?.[i]);
/** Figures of one month end; without a month, the latest one that has data. Sample snapshots grow with the revenue target; ones the user has taken over do not. */
export function capital(m, st, month) {
  const wc = st?.x?.wc ?? KEEP, at = month ?? filled(wc.per).at(-1) ?? 11, s = wc.per[at] ?? { own: true, ar: [], ap: [], inv: [] }, k = (s.own ? 1 : m.rev / PLAN.rev) / 1000, up = (rows, a, b) => times(rows, 1, 99).map((r) => r.map((v, j) => (typeof v === 'number' && j >= a && j <= b ? v * k : v)));
  const ar = up(s.ar, 1, 5), ap = up(s.ap, 1, 5), inv = up(s.inv, 4, 4), all = (rows) => sum(rows.map((r) => sum(r.slice(1)))), receivable = all(ar), payable = all(ap), stock = sum(inv.map((r) => r[4])), revenue = m.t.rev[at], goods = m.t.cogs[at];
  const days = (x, flow) => (flow > 0 ? (x / flow) * DAYS : 0), dso = days(receivable, revenue), dio = days(stock, goods), dpo = days(payable, goods), late = receivable ? 1 - sum(ar.map((r) => r[1])) / receivable : 0;
  return { at, own: s.own, has: !!wc.per[at], ar, ap, inv, receivable, payable, stock, dso, dio, dpo, ccc: dio + dso - dpo, net: stock + receivable - payable, overdue: late, bad: sum(ar.map((r) => r[5])), turn: stock ? sum(m.t.cogs) / stock : 0 };
}
/** 1 = goal met. down: lower is better. */
const met = (v, g, down) => (g === null ? null : down ? (v <= g ? 1 : g / v) : g ? v / g : 1);
function goalRow(st, key, name, v, show, unit, down, why, wide) {
  const g = st.goal[key], r = met(v, g, down), near = st.x.wc.lim.near / 100, kind = r === null ? '' : r >= 1 ? 'ok' : r >= near ? 'warn' : 'bad', color = { ok: '#059669', warn: '#d97706', bad: '#dc2626', '': '#94a3b8' }[kind];
  const box = wide ? `<input class="cell wide" type="text" data-k="goal.${key}" value="${g === null ? '' : fmt(g * 1e9, 0)}" placeholder="chưa đặt" aria-label="Mục tiêu ${name}, đồng" ${st.locked ? 'disabled' : ''}>` : field(`goal.${key}`, g, `Mục tiêu ${name}, ${unit}`, st.locked, 0);
  return `<li><span><i>${down ? '↓' : '↑'}</i> <b>${name}</b> <button type="button" class="tip" title="${why}" aria-label="${name}: ${why}">ⓘ</button></span>${bar(r === null ? 0 : r, color)}<b>${show}</b><label><small>MT</small>${box}<small>${unit}</small></label><span class="pill ${kind}">${{ ok: 'Đạt', warn: 'Cần chú ý', bad: 'Chưa đạt', '': 'Chưa đặt' }[kind]}</span></li>`;
}
const goals = (rows) => card(title('🎯 Mục tiêu & tỷ lệ đạt', `Đặt <b>ngưỡng mong muốn</b> cho từng chỉ số — ô <b>MT</b> (Mục tiêu). Hệ thống so <b>số thực tế</b> của kỳ với mục tiêu để chấm <b>Đạt / Cần chú ý / Chưa đạt</b>. Tự lưu theo năm ${YEAR} · bỏ trống ô nếu chưa đặt.<br>↓ thấp hơn là tốt · ↑ cao hơn là tốt · <b>MT</b> = ô nhập mục tiêu`) + `<ul class="goals two">${rows.join('')}</ul>`);
const share = (rows, all) => { const top = Math.max(...rows.map((r) => r[1]), 1e-9); return `<div class="stack slim">${rows.map(([, v, c]) => `<i style="flex:${v};background:${c}"></i>`).join('')}</div><ul class="ages">${rows.map(([n, v, c]) => `<li><i style="background:${c}"></i><span>${n}</span>${bar(v / top, c)}<b>${money(v)}</b><small>${pct(all ? v / all : 0, 0)}</small></li>`).join('')}</ul>`; };
const trendCard = (m, st, w, key, h, note, goal, unit) => { const at = filled(st.x.wc.per); return card(title(`📈 ${h}`, note) + goalLine(half(w), at.map((i) => MONTHS[i]), at.map((i) => capital(m, st, i)[key]), { goal, unit, label: h })); };
const dot = (v) => (Math.abs(v) < 5e-7 ? '·' : fmt(v * 1e9, 0)), wm = (st) => Number(st.ui.wm);

const debtTable = (rows, who) => grid([who, 'Số dư', 'Hiện hành', '1–30', '31–60', '61–90', '>90'], [...rows.map((r) => [esc(r[0]), `<b>${dot(sum(r.slice(1)))}</b>`, ...r.slice(1).map(dot)]), { cls: 'sumline', cells: ['Cộng', dot(sum(rows.map((r) => sum(r.slice(1))))), ...[1, 2, 3, 4, 5].map((j) => dot(sum(rows.map((r) => r[j]))))] }], 'soft', [0]);
function debts(m, st, w, c) {
  const near = [...c.ar].sort((a, b) => sum(b.slice(1)) - sum(a.slice(1))), top = near.length ? sum(near[0].slice(1)) || 1 : 1, bad = c.receivable ? c.bad / c.receivable : 0;
  return `${c.bad > 0 && bad * 100 >= st.x.wc.lim.bad ? alertBox(`⚠ <b>Nợ xấu (&gt;90 ngày):</b> ${dong(c.bad)} — chiếm ${pct(bad, 0)} phải thu. Cần thúc thu/hạch toán dự phòng.`) : ''}
    <div class="tiles n7">${tile('Tổng phải thu', money(c.receivable), 'Khách còn nợ', '#4f46e5')}${tile('Tổng phải trả', money(c.payable), 'Nợ nhà cung cấp', '#d97706')}${tile('Nợ ròng', money(c.receivable - c.payable), 'Phải thu − Phải trả', '#059669')}${tile('DSO', `${fmt(c.dso, 0)} ngày`, `Kỳ thu tiền BQ · ${MONTHS[c.at]}`, '#4f46e5')}${tile('DPO', `${fmt(c.dpo, 0)} ngày`, `Kỳ trả tiền BQ · ${MONTHS[c.at]}`, '#d97706')}${tile('% Quá hạn', pct(c.overdue, 0), 'Trên tổng phải thu', '#ca8a04')}${tile('Nợ xấu (>90 ngày)', money(c.bad), `${pct(bad, 0)} phải thu`, '#dc2626')}</div>
    ${goals([goalRow(st, 'dso', 'DSO', c.dso, `${fmt(c.dso)} ngày`, 'ngày', true, 'Bán xong bao nhiêu ngày thì thu được tiền'), goalRow(st, 'dpo', 'DPO', c.dpo, `${fmt(c.dpo)} ngày`, 'ngày', false, 'Mua hàng bao nhiêu ngày thì phải trả tiền'), goalRow(st, 'over', '% Quá hạn', c.overdue * 100, pct(c.overdue), '%', true, 'Phần nợ đã trễ hẹn trên tổng phải thu'), goalRow(st, 'recv', 'Phải thu (trần)', c.receivable, money(c.receivable), '₫', true, 'Mức khách nợ cao nhất chấp nhận được', true)])}
    <div class="g2">${card(title('📊 Phân tuổi phải thu', 'Cơ cấu số dư phải thu theo nhóm tuổi nợ') + share(AGES.map(([n, color], j) => [n, sum(c.ar.map((r) => r[j + 1])), color]), c.receivable))}${trendCard(m, st, w, 'dso', 'Xu hướng DSO qua các kỳ', 'Kỳ thu tiền bình quân (ngày) — thấp hơn là tốt', st.goal.dso, 'ngày')}</div>
    ${card(title('🏆 Top đối tượng phải thu', 'Nợ lớn nhất kỳ này · thanh cam = phần quá hạn') + `<ul class="tops">${near.slice(0, 10).map((r) => { const all = sum(r.slice(1)), late = all - r[1]; return `<li><span title="${esc(r[0])}">${esc(r[0])}</span><span class="bar-line late"><i style="width:${(late / top) * 100}%;background:#c8761a"></i><i style="width:${(r[1] / top) * 100}%;background:#2563eb"></i></span><b>${money(all)}</b></li>`; }).join('')}</ul>`)}
    ${card(title('📋 Chi tiết phải thu theo phân tuổi') + debtTable(c.ar, 'Đối tượng'))}${card(title('📋 Chi tiết phải trả theo phân tuổi') + debtTable(c.ap, 'Nhà cung cấp'))}`;
}
function stock(m, st, w, c) {
  const { slow, dead } = st.x.wc.lim, low = c.inv.filter((r) => r[3] < r[5]), over = c.inv.filter((r) => r[6] && r[3] > r[6]), S = c.inv.filter((r) => r[7] >= slow), D = S.filter((r) => r[7] >= dead), val = (l) => sum(l.map((r) => r[4])), names = [...new Set(c.inv.map((r) => r[2]))], parts = names.map((g, i) => [g, val(c.inv.filter((r) => r[2] === g)), GROUPS[i % GROUPS.length]]);
  const state = (r) => (r[3] < r[5] ? ['bad', 'Dưới định mức'] : r[7] >= dead ? ['bad', 'Hàng chết'] : r[7] >= slow ? ['warn', 'Chậm bán'] : r[6] && r[3] > r[6] ? ['warn', 'Vượt định mức'] : ['ok', 'Bình thường']);
  return `${low.length ? alertBox(`⚠ <b>${low.length} mặt hàng dưới định mức tối thiểu</b> — nguy cơ hết hàng, cần bổ sung.`) : ''}
    <div class="tiles">${tile('Tổng giá trị tồn', money(c.stock), `${c.inv.length} mặt hàng`, '#4f46e5')}${tile('Vòng quay', `${fmt(c.turn)} lần`, 'Giá vốn năm / tồn', '#059669')}${tile('DIO', `${fmt(c.dio, 0)} ngày`, 'Số ngày tồn kho BQ', '#d97706')}${tile('Hàng chậm/chết', money(val(S)), `≥${slow} ngày · chết ${money(val(D))}`, '#ca8a04')}${tile('Dưới định mức', low.length, 'Mặt hàng dưới min (nguy cơ hết)', low.length ? '#dc2626' : '#059669')}${tile('Vượt định mức', over.length, 'Mặt hàng vượt max (đọng vốn)', over.length ? '#dc2626' : '#059669')}</div>
    ${goals([goalRow(st, 'dio', 'DIO', c.dio, `${fmt(c.dio)} ngày`, 'ngày', true, 'Hàng nằm kho bao nhiêu ngày trước khi bán'), goalRow(st, 'turn', 'Vòng quay', c.turn, `${fmt(c.turn)} lần`, 'lần', false, 'Một năm bán hết và nhập lại kho bao nhiêu lần'), goalRow(st, 'inv', 'Giá trị tồn (trần)', c.stock, money(c.stock), '₫', true, 'Số tiền cao nhất chấp nhận để nằm trong kho', true)])}
    <div class="g2">${card(title('🍩 Cơ cấu tồn theo nhóm', 'Phân bổ giá trị tồn kho theo nhóm hàng') + bigRing(parts, money(c.stock)))}${trendCard(m, st, w, 'turn', 'Xu hướng vòng quay tồn kho', 'Số vòng/năm — cao hơn là tốt', st.goal.turn, 'lần')}</div>
    ${card(title('📋 Chi tiết tồn kho (top 30 theo giá trị)') + grid(['Mã / Tên', 'Nhóm', 'SL', 'Giá trị', 'Min', 'Max', 'Chưa bán', 'Trạng thái'], [...c.inv].sort((a, b) => b[4] - a[4]).slice(0, 30).map((r) => { const [k, t] = state(r); return [`${esc(r[0])} · ${esc(r[1])}`, esc(r[2]), fmt(r[3], 0), dot(r[4]), fmt(r[5], 0), r[6] ? fmt(r[6], 0) : '—', `${fmt(r[7], 0)} ngày`, `<span class="pill ${k}">${t}</span>`]; }), 'soft', [0, 1]))}`;
}
function bigRing(parts, total) {
  const all = sum(parts.map((p) => p[1])) || 1, len = 2 * Math.PI * 68; let at = 0;
  const arcs = parts.filter((p) => p[1] > 0).map(([n, v, c]) => { const x = (v / all) * len, s = `<circle cx="90" cy="90" r="68" fill="none" stroke="${c}" stroke-width="35" stroke-dasharray="${x} ${len - x}" stroke-dashoffset="${-at}" transform="rotate(-90 90 90)"><title>${esc(n)}: ${money(v)}</title></circle>`; at += x; return s; }).join('');
  return `<div class="big-ring"><svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label="Cơ cấu tồn theo nhóm, tổng ${total}">${arcs}<text x="90" y="86" class="ax mid">Tổng tồn</text><text x="90" y="106" class="big mid">${total}</text></svg><ul>${parts.map(([n, v, c]) => `<li><i style="background:${c}"></i>${esc(n)} <b>${money(v)}</b> <small>${pct(v / all, 0)}</small></li>`).join('')}</ul></div>`;
}
const WM = [['receivable', 'Phải thu (số dư)', false], ['payable', 'Phải trả (số dư)', true], ['debt', 'Nợ ròng (Thu − Trả)', false], ['stock', 'Giá trị tồn kho', false], ['dso', 'DSO — Kỳ thu tiền BQ', false], ['dpo', 'DPO — Kỳ trả tiền BQ', true], ['dio', 'DIO — Số ngày tồn kho', false], ['ccc', 'CCC — Chu kỳ tiền mặt', false], ['turn', 'Vòng quay tồn (năm hóa)', true], ['overdue', '% Quá hạn (trên phải thu)', false]];
function overview(m, st, w, c) {
  const days = [['Tồn kho (DIO)', c.dio, '#d97706', ''], ['Phải thu (DSO)', c.dso, '#2563eb', ''], ['Phải trả (DPO)', c.dpo, '#0f8f80', '−']], most = Math.max(...days.map((d) => d[1]), 1e-9), g = st.goal, aim = { receivable: g.recv, dso: g.dso, dpo: g.dpo, dio: g.dio, stock: g.inv, turn: g.turn, overdue: g.over === null ? null : g.over / 100, ccc: [g.dio, g.dso, g.dpo].includes(null) ? null : g.dio + g.dso - g.dpo }, get = (id, idx) => { const v = capital(m, st, idx.filter((i) => st.x.wc.per[i]).at(-1)); return id === 'debt' ? v.receivable - v.payable : v[id]; };
  return `${card(`<div><h3>🔄 Chu kỳ chuyển đổi tiền mặt (CCC)</h3><strong>${fmt(c.ccc, 0)} ngày</strong><p>DIO ${fmt(c.dio, 0)} + DSO ${fmt(c.dso, 0)} − DPO ${fmt(c.dpo, 0)}</p><small>Số ngày tiền bị “giam” trong vốn lưu động từ khi trả NCC đến khi thu tiền khách. Càng ngắn càng tốt.</small></div><ul>${days.map(([n, v, color, s]) => `<li><span>${n}</span>${bar(v / most, color)}<b>${s}${fmt(v, 0)} ngày</b></li>`).join('')}</ul>`, 'ccc-card')}
    <div class="tiles n4">${tile('Vốn lưu động', money(c.net), 'Tồn + Phải thu − Phải trả', '#4f46e5')}${tile('Giá trị tồn (DIO)', money(c.stock), `${fmt(c.dio, 0)} ngày`, '#d97706')}${tile('Phải thu (DSO)', money(c.receivable), `${fmt(c.dso, 0)} ngày`, '#2563eb')}${tile('Phải trả (DPO)', money(c.payable), `${fmt(c.dpo, 0)} ngày`, '#0f8f80')}</div>
    <div class="g2">${card(title('🧱 Cơ cấu vốn lưu động', 'Tài sản lưu động chiếm vốn (Tồn + Phải thu); Phải trả bù trừ.') + share([['Tồn kho', c.stock, '#d97706'], ['Phải thu', c.receivable, '#2563eb']], c.stock + c.receivable) + `<p class="wc-minus"><i></i><span>− Phải trả (NCC tài trợ)</span><b>−${dong(c.payable)}</b></p><p class="wc-net"><b>= Vốn lưu động ròng</b><strong>${dong(c.net)}</strong></p>`)}${trendCard(m, st, w, 'ccc', 'Xu hướng CCC qua các kỳ', 'Chu kỳ tiền mặt (ngày) — thấp hơn là tốt', null, 'ngày')}</div>
    ${compare(w, st, { key: 'wk', list: WM, plan: (id) => aim[id] ?? null, act: get, has: ALL.map((i) => !!st.x.wc.per[i]), show: (id, v) => (['dso', 'dpo', 'dio', 'ccc'].includes(id) ? `${fmt(v)} ngày` : id === 'turn' ? `${fmt(v)}×` : id === 'overdue' ? pct(v) : money(v)), note: 'Mỗi kỳ lấy số của tháng cuối có dữ liệu trong kỳ. Cột kế hoạch là ô MT bạn đặt ở tab Công nợ và Tồn kho; chỉ số chưa có mục tiêu thì để “—”.' })}`;
}

// ---------- Entry ----------
const SHEETS = { ar: ['Phải thu', 'Khách hàng'], ap: ['Phải trả', 'Nhà cung cấp'], inv: ['Tồn kho', 'Mã'] }, INV_HEAD = ['Mã', 'Tên hàng', 'Nhóm', 'Số lượng', 'Giá trị (triệu)', 'Tối thiểu', 'Tối đa', 'Ngày chưa bán'], heads = (t) => (t === 'inv' ? INV_HEAD : [SHEETS[t][1], ...AGES.map((a) => a[0])]), isText = (t, j) => j < (t === 'inv' ? 3 : 1), MAX = 300;
function entry(m, st, kind) {
  const i = wm(st), s = st.x.wc.per[i], off = st.locked, months = filled(st.x.wc.per), from = months.filter((k) => k < i).at(-1) ?? months.find((k) => k !== i);
  const add = `${from !== undefined ? btn('do.wccopy', `⧉ Chép từ ${MONTHS[from]}`, '', off) : ''}`;
  if (!s) return card(`<h3>Kỳ ${MONTHS[i]}/${YEAR} chưa có số</h3><p class="hint">Mỗi kỳ là số dư công nợ và tồn kho chốt ở cuối tháng.</p><p class="row">${btn('do.wcnew', '＋ Tạo kỳ trống', 'main', off)}${add}</p>`);
  const own = s.own, c = capital(m, st, i);
  const one = (t) => { const rows = own ? s[t] : c[t].map((r) => r.map((v, j) => (typeof v === 'number' && (t !== 'inv' || j === 4) ? round(v * 1000) : v))), [name] = SHEETS[t];
    return card(`${head(`📝 ${name} — ${MONTHS[i]}/${YEAR}`, t === 'inv' ? '' : 'triệu đồng', `<span class="row">${btn(`do.wcrow.${t}`, '＋ Dòng', '', off || !own)}${btn(`dlg.wcpaste.${t}`, '📋 Dán', '', off || !own)}${upload(`wc${t}`, '↑ Nhập Excel', off || !own)}${btn(`xls.wc${t}.blank`, '↓ File mẫu')}${btn(`xls.wc${t}`, '↓ Xuất Excel')}</span>`)}${rows.length ? grid([...heads(t), ...(t === 'inv' ? [] : ['Số dư']), ''], rows.map((r, n) => [...r.map((v, j) => (isText(t, j) ? (own ? `<input type="text" data-k="t.wc-per-${i}-${t}-${n}-${j}" value="${esc(v)}" maxlength="60" aria-label="${heads(t)[j]}, dòng ${n + 1}" ${off ? 'disabled' : ''}>` : esc(v)) : own ? field(`x.wc-per-${i}-${t}-${n}-${j}`, v, `${heads(t)[j]}, ${r[0]}`, off, 0) : fmt(v, v % 1 ? 1 : 0))), ...(t === 'inv' ? [] : [`<b>${fmt(sum(r.slice(1)))}</b>`]), own ? btn(`do.wcdel.${t}:${n}`, '✕', 'tiny', off) : '']), 'soft entry', t === 'inv' ? [0, 1, 2] : [0]) : '<p class="hint pad">Chưa có dòng nào. Bấm “＋ Dòng”, dán từ Excel hoặc nhập tệp.</p>'}`, 'flush bar-card'); };
  return `${own ? '' : `<p class="note">Đây là số mẫu, tăng giảm theo doanh thu đích. ${btn('do.wcown', '✎ Sửa kỳ này', 'main', off)} Khi sửa, số của kỳ này được giữ cố định và không đi theo đích nữa.</p>`}${kind === 'inv' ? one('inv') : one('ar') + one('ap')}<p class="row">${add}${btn('do.wcwipe', st.ui.del === 'wcwipe' ? 'Bấm lần nữa để xóa kỳ' : `Xóa kỳ ${MONTHS[i]}`, 'red', off)}</p>`;
}
function workingCapital(m, st, tab, w) {
  const i = wm(st), kind = tab === 1 ? 'inv' : 'debt', enter = tab < 2 && st.ui.wv === 'in', c = capital(m, st, i);
  const bar1 = card(`<span aria-hidden="true">🗓️</span><b>Kỳ (snapshot cuối tháng)</b>${drop('ui.wm', ALL.map((k) => [k, `${MONTHS[k]}${st.x.wc.per[k] ? ' •' : ''}`]), i, 'Kỳ')}<span>Đơn vị <b>Chính</b> · ${YEAR}</span><span class="end">${btn('dlg.wclim', '⚙️ Ngưỡng')}${tab < 2 ? seg('wv', [['see', '📊 Phân tích'], ['in', '📝 Nhập liệu']], enter ? 'in' : 'see') : ''}</span>`, 'wc-bar') + `<p class="hint">Snapshot <b>Tháng ${i + 1}/${YEAR}</b>${tab === 2 ? ` · doanh thu/giá vốn từ P&L ${YEAR}` : ''}${c.has && !c.own ? ' · số mẫu, đi theo doanh thu đích' : ''}</p>`;
  if (enter) return bar1 + entry(m, st, kind);
  if (!c.has) return `${bar1}<p class="note">Kỳ ${MONTHS[i]} chưa có số công nợ và tồn kho. Chọn kỳ có dấu •, hoặc ${btn('ui.wv.in', '📝 Nhập liệu')} ${tab === 2 ? 'ở tab Công nợ.' : ''}</p>`;
  return bar1 + (tab === 0 ? debts : tab === 1 ? stock : overview)(m, st, w, c);
}

// ---------- Actions, dialogs, Excel ----------
const now = (ctx) => ctx.st.ui.wm, num = (v) => (typeof v === 'number' ? v : String(v ?? '').trim() === '' ? 0 : parseNum(v));
/** Rows of a filled-in sheet; the first row must hold our headings. */
function readRows(t, sheet) {
  const h = heads(t), same = (a, b) => String(a ?? '').trim().toLowerCase() === b.toLowerCase(), rows = [], bad = [];
  if (!sheet.length || !h.slice(0, 3).every((x, j) => same(sheet[0][j], x))) throw Object.assign(new Error(), { friendly: `Dòng đầu phải là: ${h.slice(0, 4).join(', ')}… Hãy tải File mẫu.` });
  sheet.slice(1, MAX + 1).forEach((r, k) => {
    if (!r.some((v) => String(v ?? '').trim() !== '')) return;
    const out = h.map((_, j) => (isText(t, j) ? String(r[j] ?? '').trim().slice(0, 60) : num(r[j]))), wrong = out.findIndex((v, j) => !isText(t, j) && (v === null || !(v >= 0 && v <= 1e6)));
    if (!out[0]) bad.push(`Dòng ${k + 2}: thiếu ${h[0].toLowerCase()}`); else if (wrong >= 0) bad.push(`Dòng ${k + 2}: “${h[wrong]}” phải là số từ 0 đến 1.000.000`); else rows.push({ show: out.map((v) => (typeof v === 'number' ? fmt(v, v % 1 ? 1 : 0) : v)), data: out });
  });
  if (sheet.length > MAX + 1) bad.push(`Chỉ đọc ${fmt(MAX, 0)} dòng đầu; ${fmt(sheet.length - 1 - MAX, 0)} dòng sau bị bỏ qua`);
  return { head: h, rows, bad };
}
const fill = (t, rows, x, ctx) => { const s = x.wc.per[now(ctx)]; if (!s?.own) return 'Hãy bấm “Sửa kỳ này” trước khi nhập.'; s[t] = rows.map((r) => r.data); return `Đã thay bảng ${SHEETS[t][0].toLowerCase()} kỳ ${MONTHS[now(ctx)]} bằng ${rows.length} dòng.`; };
const each = (f) => Object.fromEntries(Object.keys(SHEETS).map((t) => [`wc${t}`, f(t)]));
export const IMPORTS = each((t) => ({ read: (sheet) => readRows(t, sheet), apply: (rows, x, ctx) => fill(t, rows, x, ctx) }));
export const EXPORTS = each((t) => (x, ui, blank, ctx) => ({ file: `${blank ? 'mau-' : ''}${{ ar: 'phai-thu', ap: 'phai-tra', inv: 'ton-kho' }[t]}${blank ? '' : `-t${Number(ui.wm) + 1}`}`, tables: [{ name: SHEETS[t][0], head: heads(t), rows: blank ? [(t === 'inv' ? INV : t === 'ar' ? AR : AP)[0]] : capital(ctx.m, ctx.st, Number(ui.wm))[t].map((r) => r.map((v, j) => (typeof v === 'number' && (t !== 'inv' || j === 4) ? round(v * 1000) : v))) }] }));
const frozen = (ctx, i, at = i) => { const c = capital(ctx.m, ctx.st, at), tr = (rows, a, b) => rows.map((r) => r.map((v, j) => (typeof v === 'number' && j >= a && j <= b ? round(v * 1000) : v))); return { own: true, ar: tr(c.ar, 1, 5), ap: tr(c.ap, 1, 5), inv: tr(c.inv, 4, 4) }; };
export const ACTIONS = {
  wcown: (x, _, ctx) => { const i = now(ctx); x.wc.per[i] = frozen(ctx, i); return `Kỳ ${MONTHS[i]} giờ là số của bạn, không đi theo doanh thu đích nữa.`; },
  wcnew: (x, _, ctx) => { x.wc.per[now(ctx)] = { own: true, ar: [], ap: [], inv: [] }; return `Đã tạo kỳ ${MONTHS[now(ctx)]}.`; },
  wccopy: (x, _, ctx) => { const i = Number(now(ctx)), months = filled(x.wc.per), from = months.filter((k) => k < i).at(-1) ?? months.find((k) => k !== i); if (x.wc.per[i] && !ctx.sure('wccopy')) return `Bấm lần nữa để thay số kỳ ${MONTHS[i]} bằng số kỳ ${MONTHS[from]}.`; x.wc.per[i] = frozen(ctx, i, from); return `Đã chép số kỳ ${MONTHS[from]} sang ${MONTHS[i]}.`; },
  wcwipe: (x, _, ctx) => { if (!ctx.sure('wcwipe')) return; delete x.wc.per[now(ctx)]; return `Đã xóa số kỳ ${MONTHS[now(ctx)]}.`; },
  wcrow: (x, t, ctx) => { const rows = x.wc.per[now(ctx)][t]; if (rows.length >= MAX) return `Mỗi bảng tối đa ${MAX} dòng.`; rows.push(heads(t).map((_, j) => (isText(t, j) ? (j === 0 ? 'Dòng mới' : '') : 0))); },
  wcdel: (x, a, ctx) => { const [t, n] = a.split(':'); x.wc.per[now(ctx)][t].splice(Number(n), 1); },
  wcpaste: (x, t, ctx) => { const text = ctx.ui.dlg.text ?? ''; try { const r = readRows(t, [heads(t), ...text.split(/\r?\n/).map((l) => l.split('\t')).filter((l) => String(l[0]).trim().toLowerCase() !== heads(t)[0].toLowerCase())]); if (r.bad.length || !r.rows.length) { ctx.ui.dlg.err = r.bad[0] ?? 'Chưa có dòng nào để dán.'; return; } ctx.ui.dlg = null; return fill(t, r.rows, x, ctx); } catch (e) { ctx.ui.dlg.err = e.friendly ?? 'Không đọc được phần đã dán.'; } },
};
export const OPEN = { wcpaste: (x, t) => ({ t, text: '' }), wclim: () => ({}) };
export const DIALOGS = {
  wcpaste: (d) => ({ h: `📋 Dán bảng ${SHEETS[d.t][0].toLowerCase()} từ Excel`, body: `<p class="hint">Chọn các ô trong Excel, sao chép rồi dán vào đây. Thứ tự cột: <b>${heads(d.t).join(' · ')}</b>. Bảng hiện tại của kỳ này sẽ được thay.</p><textarea data-k="f.text" rows="9" aria-label="Phần dán từ Excel">${esc(d.text)}</textarea>${d.err ? `<p class="alert bad">${esc(d.err)}</p>` : ''}`, foot: `${btn('dlg.close', 'Hủy')}${btn(`do.wcpaste.${d.t}`, 'Thay bảng', 'main')}` }),
  wclim: (d, m, st) => { const f = (k, name, note) => line(name, field(`x.wc-lim-${k}`, st.x.wc.lim[k], name, st.locked, 0), note); return { h: '⚙️ Ngưỡng vốn lưu động', body: `${f('near', '“Cần chú ý” khi đạt từ (%)', 'Dưới mức này là “Chưa đạt”.')}${f('slow', 'Hàng chậm bán từ (ngày)', 'Số ngày chưa bán được.')}${f('dead', 'Hàng chết từ (ngày)', 'Phải lớn hơn mốc hàng chậm bán.')}${f('bad', 'Báo nợ xấu khi từ (% phải thu)', '0 = báo ngay khi có nợ trễ trên 90 ngày.')}`, foot: btn('dlg.close', 'Xong', 'main') }; },
};
const whole = (v, lo, hi, or) => (Number.isFinite(v) && v >= lo && v <= hi ? v : or);
export const SAMPLE = { wc: sampleWc };
export const RANGE = { wc: ([, part, key]) => (part === 'lim' ? (key === 'slow' || key === 'dead' ? [1, 3650] : [0, 100]) : [0, 1e6]) };
export const READ = {
  wc: (o) => { const s = sampleWc(); if (!o || typeof o !== 'object' || !o.per || typeof o.per !== 'object') return s;
    const rows = (t, list) => (Array.isArray(list) ? list : []).filter(Array.isArray).slice(0, MAX).map((r) => heads(t).map((_, j) => (isText(t, j) ? String(r[j] ?? '').slice(0, 60) : whole(r[j], 0, 1e6, 0))));
    const per = Object.fromEntries(ALL.filter((i) => o.per[i] && typeof o.per[i] === 'object').map((i) => [i, { own: o.per[i].own !== false, ar: rows('ar', o.per[i].ar), ap: rows('ap', o.per[i].ap), inv: rows('inv', o.per[i].inv) }]));
    return { per, lim: Object.fromEntries(Object.entries(s.lim).map(([k, v]) => [k, whole(o.lim?.[k], ...RANGE.wc([0, 'lim', k]), v)])) }; },
};
export const UI = { cf: 'now', cu: 'tr', fm: 'in', wm: '11', wv: 'see', wk: 'ccc' };
const CASH_ABOUT = 'Lập <b>dòng tiền trực tiếp</b> cuốn chiếu 12 tháng — tab <b>Thực đạt</b> để nhập số dư, tab <b>Báo cáo quản trị</b> để đọc cảnh báo âm quỹ & burn rate.', WC_ABOUT = 'Theo dõi <b>Công nợ</b> (phải thu/phải trả), <b>Tồn kho</b> và <b>Chu kỳ tiền mặt</b> (CCC). Nhập tay/dán/nhập Excel theo <b>từng kỳ (tháng)</b>; đặt mục tiêu chỉ số để đo tỷ lệ đạt.';
export const EXTRA = {
  '2/3': { eyebrow: 'Thực hiện & Kiểm soát', h: `Dòng tiền ${YEAR}`, h1: `Dòng tiền ${YEAR}`, about: CASH_ABOUT, view: cashReport },
  '2/4': { eyebrow: 'Thực hiện & Kiểm soát', h: `Dòng tiền ${YEAR}`, h1: `Dòng tiền ${YEAR}`, about: CASH_ABOUT, view: cashCompare },
};
export const MODULES = { 'von-luu-dong': { menu: 'Vốn lưu động', icon: '🔄', color: '#4f46e5', tabs: ['💳 Công nợ', '📦 Tồn kho', '🔄 Tổng quan'], eyebrow: 'Vốn lưu động', h: `Vốn lưu động ${YEAR}`, h1: `Vốn lưu động ${YEAR}`, about: WC_ABOUT, view: workingCapital } };
