// Financial position engine: twelve projected balance sheets, the indirect cash flow, actual balance sheets, five warnings and yearly ratios.
import { PLAN, CASH, TAX, LINES, INCOME, homeOf, isBase, compute, start, actuals, sampleActuals, sampleCash, flows } from './model.js';
import { fmt, MONTHS } from './charts.js';
import { ALL, planOf } from './common.js';
import { pct, sum, card, title, alertBox, field, grid, table, head } from './ui.js';
import { capital, sampleWc } from './cash.js';
import { roll, layered } from './cashplan.js';

const DAYS = 365 / 12;
/** Opening balances at 31/12/2026 in tỷ. They add up to the 2026 totals of the plan: 140,26 of assets, 69,72 of debt. Sample split. */
export const OPEN26 = { cash: CASH.open, ar: 33, inv: 28, oca: 5.26, fixed: 53, ola: 0, ap: 19, sl: 15, tax: 0.8, od: 9.92, ll: 25, cap: 50 };
const PAID = (PLAN.equity2026 + PLAN.profit - PLAN.equity) / 12; // paid out of equity each month, so the year ends on the plan's equity
const none = () => Array(12).fill(null);
/** The P&L lines that hold depreciation, as they are now: a merged line counts once, under the line that took its numbers. */
export const wearIds = (V) => [...new Set(V.wear.ids.map(homeOf))].filter((id) => LINES.some((l) => l.id === id && !INCOME.includes(l.group)));
export const sampleVersion = (name, day = {}) => ({ name, at: '', ok: false, pl: 'now', cf: 'now', from: -1, day: Object.fromEntries(Object.entries({ ar: 45, inv: 60, ap: 40, ...day }).map(([k, v]) => [k, [v, ...none()]])), capex: none(), wear: { how: 'pl', ids: ['c4', 'o6'], pct: 1 }, open: { ...OPEN26 }, oca: none(), ola: none(), od: none() });
const LIMS = { quick: 0.5, now: 1, lev: 1, pay: 3, live: 0.5 };
/** The version other pages read: the approved one, or the first. */
export const mainVersion = (st) => st.x.bs.v.find((v) => v.ok) ?? st.x.bs.v[0];

const build = (from, step) => { let x = from; return ALL.map((i) => (x += step(i))); };
/** Each line before cash and term deposits, for one set of assumptions. */
function parts(m, V) {
  const t = m.t, days = (k, flow) => ALL.map((i) => (flow[i] * (V.day[k][i + 1] ?? V.day[k][0])) / DAYS);
  const ar = days('ar', t.rev), inv = days('inv', t.cogs), ap = days('ap', t.cogs), O = V.open;
  const wear = V.wear.how === 'pct' ? Array(12).fill((O.fixed * V.wear.pct) / 100) : ALL.map((i) => sum(wearIds(V).map((id) => m.rows[id]?.[i] ?? 0))), buy = ALL.map((i) => V.capex[i] ?? Math.max(0, -(m.invest ?? CASH.invest)[i])), sale = ALL.map((i) => Math.max(0, (m.invest ?? CASH.invest)[i]));
  const fixed = build(O.fixed, (i) => buy[i] - sale[i] - wear[i]), sl = build(O.sl, (i) => Math.max(0, (m.finance ?? CASH.finance)[i])), ll = build(O.ll, (i) => Math.min(0, (m.finance ?? CASH.finance)[i]));
  const tax = ALL.map((i) => Math.max(0, sum(t.tax.slice(i - (i % 3), i + 1)))); // paid in the month after each quarter
  const kept = O.cash + O.ar + O.inv + O.oca + O.fixed + O.ola - O.ap - O.sl - O.tax - O.od - O.ll - O.cap, keep = build(kept, (i) => t.net[i] - PAID);
  return { ar, inv, ap, wear, buy, sale, fixed, sl, ll, tax, kept, keep, cap: Array(12).fill(O.cap), ola: ALL.map((i) => V.ola[i] ?? O.ola) };
}
/**
 * Twelve month-end balance sheets in tỷ. Cash is the balancing line. With untouched assumptions, spare money sits in term deposits,
 * so cash equals the cash forecast at any revenue target; every change to an assumption then moves cash.
 */
/** The P&L plan and the cash forecast a version is built on. */
export const planFor = (st, V, m) => { const p = V.pl === 'now' ? null : planOf(st, V.pl), c = st.x.cf?.list.find((q) => q.id === V.cf), base = p ? compute(p) : m; if (!c) return base; const { cash, invest, finance } = roll(layered(c), c.open); return { ...base, cash, invest, finance }; };
export function position(m, st, V) {
  if (!V) { V = mainVersion(st); m = planFor(st, V, m); }
  const D = parts(m, sampleVersion('')), P = parts(m, V), left = PLAN.debt - D.ap[11] - D.sl[11] - D.ll[11] - D.tax[11];
  const odD = ALL.map((i) => Math.max(0, OPEN26.od + ((left - OPEN26.od) * (i + 1)) / 12)), od = ALL.map((i) => V.od[i] ?? odD[i]);
  const spare = ALL.map((i) => D.ap[i] + D.sl[i] + D.tax[i] + odD[i] + D.ll[i] + D.cap[i] + D.keep[i] - m.cash[i] - D.ar[i] - D.inv[i] - D.fixed[i] - D.ola[i]);
  const oca = ALL.map((i) => V.oca[i] ?? Math.max(0, spare[i])), raise = ALL.map((i) => (V.oca[i] === null ? Math.max(0, -spare[i]) : 0));
  const bal = ALL.map((i) => P.ap[i] + P.sl[i] + P.tax[i] + od[i] + P.ll[i] + P.cap[i] + P.keep[i] + raise[i] - P.ar[i] - P.inv[i] - P.fixed[i] - P.ola[i] - oca[i]);
  const cash = bal.map((v) => Math.max(0, v)), over = bal.map((v) => Math.max(0, -v)); // cash below zero is a debt to the bank
  const equity = ALL.map((i) => P.cap[i] + P.keep[i]), short = ALL.map((i) => P.ap[i] + P.sl[i] + P.tax[i] + od[i] + over[i] + raise[i]), debt = ALL.map((i) => short[i] + P.ll[i]), now = ALL.map((i) => cash[i] + P.ar[i] + P.inv[i] + oca[i]), far = ALL.map((i) => P.fixed[i] + P.ola[i]), assets = ALL.map((i) => now[i] + far[i]);
  return { ...P, V, bal, cash, over, raise, oca, od, equity, short, debt, now, far, assets, total: ALL.map((i) => debt[i] + equity[i]), typed: V.day,
    ar: { v: P.ar }, inv: { v: P.inv }, ap: { v: P.ap }, loan: ALL.map((i) => P.sl[i] + P.ll[i]), rest: ALL.map((i) => oca[i] + P.ola[i]), other: ALL.map((i) => od[i] + P.tax[i]) };
}
/** Indirect cash flow per month: every line is the change of a balance sheet line, so it always ends on the cash of the balance sheet. */
export function indirect(m, p) {
  const O = p.V.open, step = (list, open) => list.map((v, i) => v - (i ? list[i - 1] : open)), neg = (l) => l.map((v) => -v), add = (...ls) => ALL.map((i) => sum(ls.map((l) => l[i])));
  const f = { net: m.t.net, wear: p.wear, ar: neg(step(p.ar.v, O.ar)), inv: neg(step(p.inv.v, O.inv)), ap: step(p.ap.v, O.ap), tax: step(p.tax, O.tax), od: step(p.od, O.od), buy: neg(p.buy), sale: p.sale, oca: neg(step(p.oca, O.oca)), ola: neg(step(p.ola, O.ola)), sl: add(step(p.sl, O.sl), step(p.over, 0), step(p.raise, 0)), ll: step(p.ll, O.ll), paid: Array(12).fill(-PAID) };
  f.cfo = add(f.net, f.wear, f.ar, f.inv, f.ap, f.tax, f.od); f.cfi = add(f.buy, f.sale, f.oca, f.ola); f.cff = add(f.sl, f.ll, f.paid); f.flow = add(f.cfo, f.cfi, f.cff);
  f.start = ALL.map((i) => (i ? p.cash[i - 1] : O.cash)); f.end = add(f.start, f.flow);
  return f;
}
/** Actual balance sheets do not move with the revenue target, so the sample debts and stock are read at their own size. Cash, debts and stock come from their own modules, the rest is typed here. Null in a month with no closing cash. */
export function actualSheet(m, st) {
  const R = st.x.bs.real, has = ALL.map((i) => Number.isFinite(st.act.cash[i])), wc = ALL.map((i) => (has[i] && st.x.wc.per[i] ? capital({ ...m, rev: PLAN.rev }, st, i) : null)), pick = (f) => ALL.map((i) => (has[i] ? f(i) : null)), num = (l) => pick((i) => l[i] ?? 0);
  const a = { cash: pick((i) => st.act.cash[i]), ar: pick((i) => wc[i]?.receivable ?? 0), inv: pick((i) => wc[i]?.stock ?? 0), ap: pick((i) => wc[i]?.payable ?? 0), ...Object.fromEntries(TYPED.map((k) => [k, num(R[k])])) };
  const kept = parts(m, mainVersion(st)).kept; let run = kept; a.keep = pick((i) => (run += (st.a.t.net[i] ?? 0) - PAID));
  let owed = 0; a.prj = pick((i) => (owed += ((st.a.rows?.x1?.[i] ?? 0) - (st.a.rows?.x2?.[i] ?? 0)) * (1 - TAX))); // project profit in the P&L has no cash or debt on the other pages, so it stands as money owed by projects
  const add = (...ks) => pick((i) => sum(ks.map((k) => a[k][i])));
  a.now = add('cash', 'ar', 'inv', 'oca', 'prj'); a.far = add('fixed', 'ola'); a.assets = add('now', 'far'); a.short = add('ap', 'sl', 'tax', 'od'); a.equity = add('cap', 'keep'); a.debt = add('short', 'll'); a.total = add('debt', 'equity'); a.gap = pick((i) => a.assets[i] - a.total[i]);
  return { ...a, has };
}
export const TYPED = ['oca', 'fixed', 'ola', 'sl', 'tax', 'od', 'll', 'cap'];
/** Sample lines for the typed part of the actual balance sheet, fitted to these results: other current assets take what is left. */
export function fitActual(st) {
  const real = Object.fromEntries(TYPED.map((k) => [k, none()])), t = { ...st, x: { ...st.x, bs: { ...st.x.bs, real } } }, m = compute(start()), p = position(m, t, sampleVersion('')), full = (v) => Math.round(v * 1e9) / 1e9;
  ALL.forEach((i) => { if (Number.isFinite(t.act.cash[i])) for (const k of TYPED) real[k][i] = k === 'oca' ? 0 : full(p[k][i]); });
  const a = actualSheet(m, t); ALL.forEach((i) => { if (a.has[i]) real[a.gap[i] > 0 ? 'od' : 'oca'][i] = full((a.gap[i] > 0 ? real.od[i] : 0) + Math.abs(a.gap[i])); });
  return real;
}
/** Saved part of the state. Actual figures T1 to T9 are samples that balance: deposits take what is left. */
export function sampleBs() {
  const bs = { lim: { ...LIMS }, v: [sampleVersion('Kịch bản cơ sở 2027'), sampleVersion('Thu tiền nhanh hơn', { ar: 30 })], real: Object.fromEntries(TYPED.map((k) => [k, none()])) };
  bs.real = fitActual({ a: actuals(sampleActuals()), act: { cash: sampleCash() }, x: { bs, wc: sampleWc() } });
  return bs;
}
const inside = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
export const MONEY = [0, 1000], SPAN = { day: [0, 365], pct: [0, 20] };
export function readBs(o) {
  const s = sampleBs(), money = (l, i) => (inside(l?.[i], ...MONEY) ? l[i] : null), year = (l) => ALL.map((i) => money(l, i)), text = (v, n, or) => (typeof v === 'string' && v.trim() ? v.slice(0, n) : or);
  const one = (v) => { const d = sampleVersion(text(v?.name, 60, 'Bản dự báo')); return { ...d, at: typeof v?.at === 'string' ? v.at.slice(0, 40) : '', ok: v?.ok === true, pl: text(v?.pl, 20, 'now'), cf: text(v?.cf, 20, 'now'), from: Number.isInteger(v?.from) && v.from >= -1 && v.from < 12 ? v.from : -1, day: Object.fromEntries(Object.entries(d.day).map(([k, l]) => [k, l.map((x, i) => (inside(v?.day?.[k]?.[i], ...SPAN.day) ? v.day[k][i] : x))])), capex: year(v?.capex), oca: year(v?.oca), ola: year(v?.ola), od: year(v?.od), wear: { how: v?.wear?.how === 'pct' ? 'pct' : 'pl', ids: Array.isArray(v?.wear?.ids) ? [...new Set(v.wear.ids)].filter((id) => isBase(id) || /^u\d{1,6}$/.test(id)) : d.wear.ids, pct: inside(v?.wear?.pct, ...SPAN.pct) ? v.wear.pct : 1 }, open: Object.fromEntries(Object.entries(d.open).map(([k, x]) => [k, inside(v?.open?.[k], ...MONEY) ? v.open[k] : x])) }; };
  const v = Array.isArray(o?.v) && o.v.length ? o.v.slice(0, 12).filter((q) => q && typeof q === 'object').map(one) : s.v; let seen = false; for (const q of v) { if (q.ok && seen) q.ok = false; seen ||= q.ok; }
  return { lim: Object.fromEntries(Object.entries(LIMS).map(([k, x]) => [k, inside(o?.lim?.[k], 0, 1000) ? o.lim[k] : x])), v: v.length ? v : s.v, real: o?.real ? Object.fromEntries(TYPED.map((k) => [k, year(o.real[k])])) : s.real };
}

/** Five safety figures per month; each has its own limit. */
export function warnings(m, st, p) {
  if (!p) { const V = mainVersion(st); m = planFor(st, V, m); p = position(m, st, V); }
  const L = st.x.bs.lim, f = flows(m.cash, m.t.rev), burn = sum(f.out) / 12, div = (a, b) => (b > 0 ? a / b : null), x = (v) => `${fmt(v, 2)} lần`;
  return [
    ['now', 'Thanh toán hiện hành', ALL.map((i) => div(p.cash[i] + p.ar.v[i] + p.inv.v[i], p.short[i])), L.now, true, x, 'Tiền, phải thu và hàng tồn so với nợ phải trả sớm', 'Có thể thiếu tiền trả nợ đến hạn: thu nợ nhanh hơn hoặc xin giãn nợ.'],
    ['quick', 'Thanh toán nhanh', ALL.map((i) => div(p.cash[i] + p.ar.v[i], p.short[i])), L.quick, true, x, 'Như trên nhưng không tính hàng tồn', 'Đang trông vào việc bán hàng tồn để trả nợ: nên giữ thêm tiền mặt.'],
    ['lev', 'Nợ / Vốn chủ', ALL.map((i) => (p.equity[i] > 0 ? p.debt[i] / p.equity[i] : null)), L.lev, false, x, 'Đi vay nhiều hơn hay ít hơn vốn của mình', 'Nợ lớn hơn mức bạn đặt: hạn chế vay thêm, giữ lại lợi nhuận.'],
    ['pay', 'Khả năng trả lãi vay', ALL.map((i) => div(m.t.ebt[i] + m.t.fc[i], m.t.fc[i])), L.pay, true, x, 'Lợi nhuận trước lãi vay gấp mấy lần tiền lãi', 'Lợi nhuận tháng này chưa đủ dày để gánh lãi vay.'],
    ['live', 'Tiền đủ chi', ALL.map((i) => div(p.cash[i], burn)), L.live, true, (v) => `${fmt(v, 2)} tháng`, 'Số dư quỹ chia cho chi bình quân mỗi tháng', 'Quỹ mỏng: chuẩn bị hạn mức vay hoặc dời khoản chi lớn.'],
  ].map(([id, name, v, lim, up, show, why, tip]) => { const off = ALL.filter((i) => v[i] === null || (up ? v[i] < lim : v[i] > lim)), worst = ALL.reduce((a, b) => (v[b] === null ? b : v[a] === null ? a : (up ? v[b] < v[a] : v[b] > v[a]) ? b : a), 0); return { id, name, v, lim, up, show, why, tip, off, worst }; });
}

function ratios(m, st) {
  m = planFor(st, mainVersion(st), m);
  const c = capital(m, st), loan = sum(m.t.fc), r = (x) => (Number.isFinite(x) ? x : null), avg = (a, b) => (a + b) / 2, W = warnings(m, st), hot = W.filter((x) => x.off.length);
  const more = [
    ['Sinh lời', 'Lãi trên vốn chủ (ROE)', m.equity > 0 ? r(m.profit / avg(m.equity, PLAN.equity2026)) : null, pct, (x) => x >= 0.12, 'từ 12%', 'Mỗi 100 đồng vốn chủ làm ra bao nhiêu đồng lãi'],
    ['Sinh lời', 'Lãi trên tài sản (ROA)', r(m.profit / avg(m.assets, PLAN.assets2026)), pct, (x) => x >= 0.06, 'từ 6%', 'Mỗi 100 đồng tài sản làm ra bao nhiêu đồng lãi'],
    ['Sinh lời', 'Biên lợi nhuận ròng', m.margin, pct, (x) => x >= 0.05, 'từ 5%', 'Lãi còn lại trên mỗi đồng doanh thu'],
    ['An toàn', 'Khả năng trả lãi vay cả năm', loan ? r((sum(m.t.ebt) + loan) / loan) : null, (x) => `${fmt(x)} lần`, (x) => x >= 3, 'từ 3 lần', 'Lợi nhuận trước lãi vay và thuế gấp mấy lần lãi, phí phải trả'],
    ['Hiệu quả', 'Vòng quay tài sản', r(m.rev / avg(m.assets, PLAN.assets2026)), (x) => `${fmt(x, 2)} lần`, (x) => x >= 1.2, 'từ 1,2 lần', 'Mỗi đồng tài sản tạo ra bao nhiêu đồng doanh thu'],
    ['Hiệu quả', 'Chu kỳ tiền mặt', c.ccc, (x) => `${fmt(x)} ngày`, (x) => x <= 30, 'tối đa 30 ngày', 'Số ngày tiền bị giữ trong hàng tồn và công nợ'],
  ];
  return `${hot.length ? alertBox(`⚠ <b>${hot.length}/5 chỉ số vượt ngưỡng</b> ở ít nhất một tháng: ${hot.map((x) => x.name).join(', ')}.`, 'warn') : alertBox('✓ Cả 5 chỉ số đều trong ngưỡng ở 12 tháng.', 'ok')}
    ${card(`${head('🚨 Năm chỉ số cảnh báo', 'bạn tự đặt ngưỡng')}${grid(['Chỉ số', 'Ngưỡng của bạn', 'Tháng yếu nhất', 'Cuối năm', ...MONTHS, 'Nhận xét'], W.map((x) => [`<b>${x.name}</b><small>${x.why}</small>`, `<span class="nowrap">${x.up ? 'từ' : 'tối đa'} ${field(`x.bs-lim-${x.id}`, x.lim, `Ngưỡng ${x.name}`, st.locked, 1)}</span>`, `<b>${x.v[x.worst] === null ? '—' : x.show(x.v[x.worst])}</b><small>${MONTHS[x.worst]}</small>`, x.v[11] === null ? '—' : x.show(x.v[11]), ...x.v.map((v, i) => `<i class="light ${x.off.includes(i) ? 'bad' : 'ok'}" role="img" aria-label="${MONTHS[i]}: ${v === null ? 'không tính được' : x.show(v)}, ${x.off.includes(i) ? 'vượt ngưỡng' : 'trong ngưỡng'}" title="${MONTHS[i]}: ${v === null ? 'không tính được' : x.show(v)}">${x.off.includes(i) ? '!' : '✓'}</i>`), x.off.length ? `<span class="pill bad">Vượt ngưỡng ${x.off.length} tháng</span><small>${x.tip}</small>` : '<span class="pill ok">Trong ngưỡng</span>']), 'five', [0, 16])}`, 'flush bar-card')}
    ${card(title('📐 Chỉ số cả năm 2027', 'Tính từ kế hoạch đang làm. Ngưỡng là mốc tham khảo chung, không phải chuẩn của ngành.') + table(['Chỉ số', 'Nhóm', 'Giá trị', 'Ngưỡng', 'Đánh giá'], more.map(([g, name, v, show, ok, limit, why]) => [`${name}<small>${why}</small>`, g, `<b>${v === null ? '—' : show(v)}</b>`, limit, v === null ? '<span class="pill bad">Không tính được</span>' : ok(v) ? '<span class="pill ok">Tốt</span>' : '<span class="pill warn">Cần chú ý</span>'])))}`;
}

export const SAMPLE = { bs: sampleBs };
export const READ = { bs: readBs };
export const RANGE = { bs: ([, a, , b]) => (a === 'lim' ? MONEY : b === 'day' ? SPAN.day : b === 'wear' ? SPAN.pct : MONEY) };
/** A month left empty goes back to the automatic figure. */
export const EMPTY = { bs: ([, a, , b, , i]) => a === 'real' || ['capex', 'oca', 'ola', 'od'].includes(b) || (b === 'day' && Number(i) > 0) };
export const EXTRA = {
  '7/3': { eyebrow: 'Dòng tiền & Vốn lưu động', h: 'Chỉ số & cảnh báo tài chính 2027', about: 'Năm chỉ số an toàn được chấm theo <b>ngưỡng bạn tự đặt</b> ở từng tháng, kèm nhận xét dễ hiểu; bên dưới là các chỉ số cả năm.', view: ratios },
};
