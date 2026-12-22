// Financial position: twelve projected balance sheets, five warnings with the user's own limits, and yearly ratios.
import { PLAN, CASH, flows } from './model.js';
import { fmt, MONTHS, combo } from './charts.js';
import { ALL, on, dong } from './common.js';
import { pct, sum, card, title, legend, tile, alertBox, money, field, grid, drop, table, list, head } from './ui.js';
import { capital } from './cash.js';
import { supplyFlow } from './supply.js';

const YEAR = 2027, DAYS = 365 / 12;
// Opening figures at 31/12/2026. Fixed assets and loans are sample data; the rest of the 2026 totals is "other".
const OPEN26 = { fixed: 100, loan: 58, payable: 0.9 }, WHAT = { ar: 'Phải thu khách hàng', inv: 'Hàng tồn kho', ap: 'Phải trả nhà cung cấp' };
const HOW = { ar: [['real', 'Số đã nhập ở Vốn lưu động'], ['days', 'Theo số ngày thu tiền'], ['pct', 'Theo % doanh thu tháng'], ['flat', 'Giữ nguyên số đầu kỳ']], inv: [['real', 'Số đã nhập ở Vốn lưu động'], ['days', 'Theo số ngày tồn kho'], ['pct', 'Theo % giá vốn tháng'], ['plan', 'Theo kế hoạch mua hàng']], ap: [['real', 'Số đã nhập ở Vốn lưu động'], ['days', 'Theo số ngày trả tiền'], ['pct', 'Theo % giá vốn tháng'], ['plan', 'Theo kế hoạch mua hàng']] };
export const sampleBs = () => ({ how: { ar: 'real', inv: 'real', ap: 'real' }, day: { ar: 2, inv: 7, ap: 2 }, pct: { ar: 6, inv: 24, ap: 7 }, lim: { quick: 0.5, now: 1, lev: 1, pay: 3, live: 0.5 } });

/** One estimated line for twelve months, with where each number comes from. */
function guess(m, st, k) {
  const B = st.x.bs, key = { ar: 'receivable', inv: 'stock', ap: 'payable' }[k], flow = k === 'ar' ? m.t.rev : m.t.cogs, per = st.x.wc.per, how = B.how[k], done = ALL.filter((i) => per[i]);
  if (how === 'plan') { const f = supplyFlow(st)[key]; return { v: f, src: ALL.map(() => 'KH mua') }; }
  if (how === 'days') return { v: flow.map((x) => (x / DAYS) * B.day[k]), src: ALL.map(() => `${fmt(B.day[k], 0)} ngày`) };
  if (how === 'pct') return { v: flow.map((x) => (x * B.pct[k]) / 100), src: ALL.map(() => `${fmt(B.pct[k], 0)}%`) };
  if (!done.length) return { v: Array(12).fill(0), src: ALL.map(() => 'chưa có số') };
  if (how === 'flat') { const v = capital(m, st, done[0])[key]; return { v: Array(12).fill(v), src: ALL.map(() => 'giữ nguyên') }; }
  // A month without a snapshot takes the ratio of the nearest month that has one, so it moves with sales.
  const near = (i) => done.reduce((a, b) => (Math.abs(b - i) < Math.abs(a - i) ? b : a)), got = Object.fromEntries(done.map((i) => [i, capital(m, st, i)[key]]));
  return { v: ALL.map((i) => (per[i] ? got[i] : flow[near(i)] > 0 ? (got[near(i)] * flow[i]) / flow[near(i)] : got[near(i)])), src: ALL.map((i) => (per[i] ? 'đã nhập' : `ước theo ${MONTHS[near(i)]}`)) };
}
/** Twelve month-end balance sheets in tỷ. Both sides always match: what is left on one side becomes other assets, or money still to be raised. */
export function position(m, st) {
  const ar = guess(m, st, 'ar'), inv = guess(m, st, 'inv'), ap = guess(m, st, 'ap'), wear = ALL.map((i) => m.rows.c4[i] + m.rows.o6[i]), build = (from, step) => { let x = from; return ALL.map((i) => (x += step(i))); };
  const fixed = build(OPEN26.fixed, (i) => -CASH.invest[i] - wear[i]), loan = build(OPEN26.loan, (i) => CASH.finance[i]), out = (PLAN.equity2026 + PLAN.profit - PLAN.equity) / 12; // paid out of equity, spread over the year
  const equity = build(PLAN.equity2026, (i) => m.t.net[i] - out), base = PLAN.debt2026 - OPEN26.loan - OPEN26.payable, end = PLAN.debt - (OPEN26.loan + sum(CASH.finance)) - ap.v[11], other = ALL.map((i) => base + ((end - base) * (i + 1)) / 12);
  const gap = ALL.map((i) => ap.v[i] + other[i] + loan[i] + equity[i] - m.cash[i] - ar.v[i] - inv.v[i] - fixed[i]), rest = gap.map((v) => Math.max(0, v)), raise = gap.map((v) => Math.max(0, -v));
  const cashNow = m.cash.map((v) => Math.max(0, v)), over = m.cash.map((v) => Math.max(0, -v)); // a cash balance below zero is a debt to the bank
  const assets = ALL.map((i) => cashNow[i] + ar.v[i] + inv.v[i] + fixed[i] + rest[i]), debt = ALL.map((i) => ap.v[i] + other[i] + loan[i] + over[i] + raise[i]);
  return { cash: cashNow, ar, inv, ap, wear, fixed, loan, equity, other, rest, raise, over, assets, debt, short: ALL.map((i) => ap.v[i] + other[i] + over[i] + raise[i]), total: ALL.map((i) => debt[i] + equity[i]) };
}
/** Five safety figures per month; each has its own limit. */
export function warnings(m, st, p = position(m, st)) {
  const L = st.x.bs.lim, f = flows(m.cash, m.t.rev), burn = sum(f.out) / 12, div = (a, b) => (b > 0 ? a / b : null), x = (v) => `${fmt(v, 2)} lần`;
  return [
    ['now', 'Thanh toán hiện hành', ALL.map((i) => div(p.cash[i] + p.ar.v[i] + p.inv.v[i], p.short[i])), L.now, true, x, 'Tiền, phải thu và hàng tồn so với nợ phải trả sớm', 'Có thể thiếu tiền trả nợ đến hạn: thu nợ nhanh hơn hoặc xin giãn nợ.'],
    ['quick', 'Thanh toán nhanh', ALL.map((i) => div(p.cash[i] + p.ar.v[i], p.short[i])), L.quick, true, x, 'Như trên nhưng không tính hàng tồn', 'Đang trông vào việc bán hàng tồn để trả nợ: nên giữ thêm tiền mặt.'],
    ['lev', 'Nợ / Vốn chủ', ALL.map((i) => (p.equity[i] > 0 ? p.debt[i] / p.equity[i] : null)), L.lev, false, x, 'Đi vay nhiều hơn hay ít hơn vốn của mình', 'Nợ lớn hơn mức bạn đặt: hạn chế vay thêm, giữ lại lợi nhuận.'],
    ['pay', 'Khả năng trả lãi vay', ALL.map((i) => div(m.t.ebit[i] + m.t.fi[i], m.t.fc[i])), L.pay, true, x, 'Lợi nhuận trước lãi vay gấp mấy lần tiền lãi', 'Lợi nhuận tháng này chưa đủ dày để gánh lãi vay.'],
    ['live', 'Tiền đủ chi', ALL.map((i) => div(p.cash[i], burn)), L.live, true, (v) => `${fmt(v, 2)} tháng`, 'Số dư quỹ chia cho chi bình quân mỗi tháng', 'Quỹ mỏng: chuẩn bị hạn mức vay hoặc dời khoản chi lớn.'],
  ].map(([id, name, v, lim, up, show, why, tip]) => { const off = ALL.filter((i) => v[i] === null || (up ? v[i] < lim : v[i] > lim)), worst = ALL.reduce((a, b) => (v[b] === null ? b : v[a] === null ? a : (up ? v[b] < v[a] : v[b] > v[a]) ? b : a), 0); return { id, name, v, lim, up, show, why, tip, off, worst }; });
}

function sheet(m, st, tab, w) {
  const p = position(m, st), B = st.x.bs, off = st.locked, half = w > 760 ? w / 2 - 34 : w - 30, n = (v) => fmt(v * 1000, 0), row = (name, v, src, cls = '') => ({ cls, cells: [`${name}${typeof src === 'string' ? `<small>${src}</small>` : ''}`, ...ALL.map((i) => (Array.isArray(src) ? `${n(v[i])}<small>${src[i]}</small>` : n(v[i])))] }), show = (l) => l.some((v) => v > 5e-7);
  const same = ALL.every((i) => Math.abs(p.assets[i] - p.total[i]) < 1e-6), how = (k) => `<li><b>${WHAT[k]}</b>${drop(`do.bshow.${k}`, HOW[k], B.how[k], `Cách ước tính ${WHAT[k]}`, off)}${B.how[k] === 'days' ? `<label>${field(`x.bs-day-${k}`, B.day[k], `Số ngày ${WHAT[k]}`, off, 0)} ngày</label>` : B.how[k] === 'pct' ? `<label>${field(`x.bs-pct-${k}`, B.pct[k], `Phần trăm ${WHAT[k]}`, off, 0)} %</label>` : `<small>${B.how[k] === 'real' ? 'Tháng chưa nhập được ước theo tháng gần nhất' : B.how[k] === 'plan' ? 'Từ Bán & Cung ứng, là số mẫu quy mô riêng' : 'Lấy kỳ đầu tiên có số'}</small>`}</li>`;
  return `<div class="tiles">${tile('Tổng tài sản', money(p.assets[11]), 'Cuối T12/2027', '#0d9488')}${tile('Nợ phải trả', money(p.debt[11]), 'Cuối T12/2027', '#d97706')}${tile('Vốn chủ sở hữu', money(p.equity[11]), 'Sau lợi nhuận dự báo', '#059669')}${tile('Khấu hao cả năm', money(sum(p.wear)), 'Tự tính từ bảng P&L', '#64748b')}${tile('Kiểm tra hai vế', same ? 'Cân bằng ✓' : 'Lệch', same ? 'Tài sản = Nợ + Vốn chủ ở cả 12 tháng' : 'Cần kiểm tra lại', same ? '#059669' : '#dc2626')}</div>
    ${show(p.raise) ? alertBox(`⚠ <b>Thiếu nguồn vốn</b> ở ${list(ALL.filter((i) => p.raise[i] > 5e-7))}: tài sản lớn hơn nợ và vốn chủ, phần thiếu ghi ở dòng “Vốn cần huy động thêm”.`) : ''}
    ${card(title('⚙️ Cách ước tính công nợ và tồn kho', 'Mỗi khoản có bốn cách, chọn theo dữ liệu bạn có. Bảng bên dưới ghi rõ nguồn của từng con số.') + `<ul class="how-bs">${['ar', 'inv', 'ap'].map(how).join('')}</ul>`)}
    <div class="g2">${card(title('Tài sản theo tháng', 'tỷ đồng') + legend([['#0284c7', 'Tiền', 'line'], ['#0d9488', 'Tài sản cố định', 'line'], ['#4f46e5', 'Tổng tài sản', 'line']]) + combo(half, { labels: MONTHS, h: 220, label: 'Tài sản theo tháng', fit: [0], lines: [['Tổng tài sản', '#4f46e5', p.assets], ['Tài sản cố định', '#0d9488', p.fixed], ['Tiền', '#0284c7', p.cash]] }))}${card(title('Nợ và vốn chủ theo tháng', 'tỷ đồng') + legend([['#f59e0b', 'Nợ phải trả'], ['#10b981', 'Vốn chủ']]) + combo(half, { labels: MONTHS, h: 220, label: 'Nợ và vốn chủ theo tháng', bars: [['Nợ phải trả', '#f59e0b', p.debt], ['Vốn chủ', '#10b981', p.equity]] }))}</div>
    ${card(`${head('📅 Bảng cân đối dự phóng 12 tháng', 'triệu đồng · dòng chữ nhỏ là nguồn của con số')}${grid(['Khoản mục', ...MONTHS], [{ span: 'TÀI SẢN', cls: 'band' }, row('Tiền', p.cash, 'từ Dòng tiền'), row(WHAT.ar, p.ar.v, p.ar.src), row(WHAT.inv, p.inv.v, p.inv.src), row('Tài sản cố định', p.fixed, 'đầu kỳ + đầu tư − khấu hao'), row('↳ Khấu hao trong tháng', p.wear, 'từ bảng P&L', 'soft-row'), row('Tài sản khác', p.rest, 'phần còn lại để cân hai vế'), row('Tổng tài sản', p.assets, '', 'sumline'), { span: 'NGUỒN VỐN', cls: 'band' }, row(WHAT.ap, p.ap.v, p.ap.src), row('Nợ ngắn hạn khác', p.other, 'số mẫu, đi đều từ 2026 đến 2027'), row('Vay', p.loan, 'đầu kỳ + vay thêm − trả gốc'), ...(show(p.over) ? [row('Thấu chi ngân hàng', p.over, 'phần quỹ bị âm')] : []), ...(show(p.raise) ? [row('Vốn cần huy động thêm', p.raise, 'phần còn thiếu để cân hai vế')] : []), row('Vốn chủ sở hữu', p.equity, 'đầu kỳ + lãi ròng − phần chia'), row('Tổng nguồn vốn', p.total, '', 'sumline')], 'bs', [0])}`, 'flush bar-card')}
    <p class="sample">Tài sản cố định đầu kỳ 100 tỷ, vay đầu kỳ 58 tỷ và nợ ngắn hạn khác là số mẫu. Phần chia từ vốn chủ (${money(PLAN.equity2026 + PLAN.profit - PLAN.equity)} cả năm) được trải đều để cuối năm khớp với tab Cân đối.</p>`;
}

function ratios(m, st) {
  const c = capital(m, st), loan = sum(m.t.fc), r = (x) => (Number.isFinite(x) ? x : null), avg = (a, b) => (a + b) / 2, W = warnings(m, st), hot = W.filter((x) => x.off.length);
  const more = [
    ['Sinh lời', 'Lãi trên vốn chủ (ROE)', m.equity > 0 ? r(m.profit / avg(m.equity, PLAN.equity2026)) : null, pct, (x) => x >= 0.12, 'từ 12%', 'Mỗi 100 đồng vốn chủ làm ra bao nhiêu đồng lãi'],
    ['Sinh lời', 'Lãi trên tài sản (ROA)', r(m.profit / avg(m.assets, PLAN.assets2026)), pct, (x) => x >= 0.06, 'từ 6%', 'Mỗi 100 đồng tài sản làm ra bao nhiêu đồng lãi'],
    ['Sinh lời', 'Biên lợi nhuận ròng', m.margin, pct, (x) => x >= 0.05, 'từ 5%', 'Lãi còn lại trên mỗi đồng doanh thu'],
    ['An toàn', 'Khả năng trả lãi vay cả năm', loan ? r((sum(m.t.ebit) + sum(m.t.fi)) / loan) : null, (x) => `${fmt(x)} lần`, (x) => x >= 3, 'từ 3 lần', 'Lợi nhuận trước lãi vay và thuế gấp mấy lần lãi, phí phải trả'],
    ['Hiệu quả', 'Vòng quay tài sản', r(m.rev / avg(m.assets, PLAN.assets2026)), (x) => `${fmt(x, 2)} lần`, (x) => x >= 1.2, 'từ 1,2 lần', 'Mỗi đồng tài sản tạo ra bao nhiêu đồng doanh thu'],
    ['Hiệu quả', 'Chu kỳ tiền mặt', c.ccc, (x) => `${fmt(x)} ngày`, (x) => x <= 30, 'tối đa 30 ngày', 'Số ngày tiền bị giữ trong hàng tồn và công nợ'],
  ];
  return `${hot.length ? alertBox(`⚠ <b>${hot.length}/5 chỉ số vượt ngưỡng</b> ở ít nhất một tháng: ${hot.map((x) => x.name).join(', ')}.`, 'warn') : alertBox('✓ Cả 5 chỉ số đều trong ngưỡng ở 12 tháng.', 'ok')}
    ${card(`${head('🚨 Năm chỉ số cảnh báo', 'bạn tự đặt ngưỡng')}${grid(['Chỉ số', 'Ngưỡng của bạn', 'Tháng yếu nhất', 'Cuối năm', ...MONTHS, 'Nhận xét'], W.map((x) => [`<b>${x.name}</b><small>${x.why}</small>`, `<span class="nowrap">${x.up ? 'từ' : 'tối đa'} ${field(`x.bs-lim-${x.id}`, x.lim, `Ngưỡng ${x.name}`, st.locked, 1)}</span>`, `<b>${x.v[x.worst] === null ? '—' : x.show(x.v[x.worst])}</b><small>${MONTHS[x.worst]}</small>`, x.v[11] === null ? '—' : x.show(x.v[11]), ...x.v.map((v, i) => `<i class="light ${x.off.includes(i) ? 'bad' : 'ok'}" role="img" aria-label="${MONTHS[i]}: ${v === null ? 'không tính được' : x.show(v)}, ${x.off.includes(i) ? 'vượt ngưỡng' : 'trong ngưỡng'}" title="${MONTHS[i]}: ${v === null ? 'không tính được' : x.show(v)}">${x.off.includes(i) ? '!' : '✓'}</i>`), x.off.length ? `<span class="pill bad">Vượt ngưỡng ${x.off.length} tháng</span><small>${x.tip}</small>` : '<span class="pill ok">Trong ngưỡng</span>']), 'five', [0, 16])}`, 'flush bar-card')}
    ${card(title('📐 Chỉ số cả năm 2027', 'Tính từ kế hoạch đang làm. Ngưỡng là mốc tham khảo chung, không phải chuẩn của ngành.') + table(['Chỉ số', 'Nhóm', 'Giá trị', 'Ngưỡng', 'Đánh giá'], more.map(([g, name, v, show, ok, limit, why]) => [`${name}<small>${why}</small>`, g, `<b>${v === null ? '—' : show(v)}</b>`, limit, v === null ? '<span class="pill bad">Không tính được</span>' : ok(v) ? '<span class="pill ok">Tốt</span>' : '<span class="pill warn">Cần chú ý</span>'])))}`;
}

const inside = (v, or, hi = 1000) => (Number.isFinite(v) && v >= 0 && v <= hi ? v : or);
export const ACTIONS = { bshow: (x, a) => { const [k, v] = a.split('='); if (HOW[k]?.some((h) => h[0] === v)) x.bs.how[k] = v; } };
export const SAMPLE = { bs: sampleBs };
export const RANGE = { bs: () => [0, 1000] };
export const READ = { bs: (o) => { const s = sampleBs(), nums = (k) => Object.fromEntries(Object.entries(s[k]).map(([i, v]) => [i, inside(o?.[k]?.[i], v)])); return { how: Object.fromEntries(Object.entries(s.how).map(([k, v]) => [k, HOW[k].some((h) => h[0] === o?.how?.[k]) ? o.how[k] : v])), day: nums('day'), pct: nums('pct'), lim: nums('lim') }; } };
export const EXTRA = {
  '7/3': { eyebrow: 'Dòng tiền & Vốn lưu động', h: 'Chỉ số & cảnh báo tài chính 2027', about: 'Năm chỉ số an toàn được chấm theo <b>ngưỡng bạn tự đặt</b> ở từng tháng, kèm nhận xét dễ hiểu; bên dưới là các chỉ số cả năm.', view: ratios },
  '7/4': { eyebrow: 'Dòng tiền & Vốn lưu động', h: 'Tình hình tài chính 12 tháng 2027', about: 'Từ <b>kế hoạch lãi lỗ</b>, <b>dòng tiền</b> và <b>vốn lưu động</b>, dựng bảng cân đối cho từng tháng. Khấu hao tự tính, hai vế luôn cân bằng, mỗi con số ghi rõ nguồn.', view: sheet },
};
