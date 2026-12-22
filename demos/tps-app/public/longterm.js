// Multi-year plan: growth levers per year on top of a base year, each year compounding on the one before; a year can become a saved plan.
import { LINES, TAX, LIMITS, compute, totals, start, parseNum } from './model.js';
import { fmt, MONTHS, combo } from './charts.js';
import { pct, signed, tone, card, title, legend, field, sum, esc, btn, drop, grid } from './ui.js';
import { basis } from './common.js';
import { columns } from './breakeven.js';
import { ground, toPlan, unit, unitSeg } from './scenario.js';

const YEAR0 = 2027, COUNTS = [3, 5, 7, 10], MAX = 10;
const GROW = [['rev', '📈', 'Doanh thu', [15, 14, 12, 10, 10, 8, 8, 6, 6, 5]], ['cogs', '📦', 'Giá vốn (COGS)', [14, 13, 11, 9, 9, 7.5, 7.5, 5.5, 5.5, 4.5]], ['opex', '🏢', 'Chi phí OPEX', [12, 11, 10, 9, 8, 7, 7, 5, 5, 5]], ['fc', '💸', 'Chi phí tài chính', [0, -5, -5, -10, -10, -10, -10, -10, -10, -10]], ['fi', '🏦', 'Thu nhập tài chính', Array(MAX).fill(5)]];
const AIM = [['gm', 'Biên gộp mục tiêu', 'qua Giá vốn', 'gross', [0, 99]], ['nm', 'Biên ròng mục tiêu', 'qua OPEX', 'net', [-50, 90]]], G_RANGE = [-50, 100];
export const sampleLong = () => ({ years: 5, g: Object.fromEntries(GROW.map(([k, , , v]) => [k, [...v]])), gm: Array(MAX).fill(null), nm: Array(MAX).fill(null), made: {} });
const inside = (v, [lo, hi]) => Number.isFinite(v) && v >= lo && v <= hi;
export const RANGE = { long: ([, a]) => AIM.find(([k]) => k === a)?.[4] ?? G_RANGE };
export const EMPTY = { long: ([, a]) => a === 'gm' || a === 'nm' };
export const READ = { long: (o) => { const s = sampleLong(); return { years: COUNTS.includes(o?.years) ? o.years : s.years, g: Object.fromEntries(GROW.map(([k]) => [k, s.g[k].map((v, i) => (inside(o?.g?.[k]?.[i], G_RANGE) ? o.g[k][i] : v))])), ...Object.fromEntries(AIM.map(([k, , , , r]) => [k, s[k].map((_, i) => (inside(o?.[k]?.[i], r) ? o[k][i] : null))])), made: Object.fromEntries(Object.entries(o?.made ?? {}).filter(([y, id]) => y > YEAR0 && y <= YEAR0 + MAX && /^\d{4}$/.test(y) && typeof id === 'string' && /^[a-z]\w{0,20}$/.test(id))) }; } };

/** One entry per year, base year first. A margin target replaces the growth rate of the cost it works through. */
export function longPlan(m, { years, g, gm = [], nm = [] }) {
  const out = [], set = (v) => v !== null && v !== undefined;
  for (let i = 0; i <= years; i++) {
    const y = { year: YEAR0 + i }; for (const [k] of GROW) y[k] = i ? out[i - 1][k] * (1 + g[k][i - 1] / 100) : sum(m.t[k]);
    if (i && set(gm[i - 1])) y.cogs = y.rev * (1 - gm[i - 1] / 100);
    y.gross = y.rev - y.cogs;
    if (i && set(nm[i - 1])) y.opex = Math.max(0, y.gross + y.fi - y.fc - ((nm[i - 1] / 100) * y.rev) / (1 - TAX));
    y.ebit = y.gross - y.opex; y.ebt = y.ebit + y.fi - y.fc; y.tax = y.ebt * TAX; y.net = y.ebt - y.tax; out.push(y);
  }
  return out;
}
/** Twelve months of one year: the shape of the base year, scaled per group so the months add up to the year. */
export function yearRows(base, y) {
  const own = (g) => LINES.filter((l) => l.group === g), was = Object.fromEntries(GROW.map(([k]) => [k, sum(own(k).flatMap((l) => base[l.id]))]));
  return Object.fromEntries(LINES.map((l) => [l.id, base[l.id].map((v) => (was[l.group] > 0 ? (v * y[l.group]) / was[l.group] : y[l.group] / own(l.group).length / 12))]));
}
/** Where the plan starts: the working plan, actual months plus the rest of the plan (rolling), the approved budget or a saved plan. */
function anchor(m, st) {
  const made = Object.values(st.x.long.made), options = [['now', `P&L đang làm năm ${YEAR0}`], ['est', 'Cuốn chiếu: thực đạt + kế hoạch còn lại'], ['ok', 'Ngân sách hiện hành'], ...st.plans.filter((p) => !made.includes(p.id)).map((p) => [p.id, p.name])], pick = options.some(([v]) => v === st.ui.lbase) ? st.ui.lbase : 'now';
  const rows = pick === 'now' ? m.rows : pick === 'est' ? ground(m, { ...st, ui: { ...st.ui, smode: 'est', scut: '', sbase: 'now' } }).est : basis(m, { ...st, ui: { ...st.ui, ctx: pick, label: 'all' } }).rows, t = totals(rows);
  // An approved list can be empty; then the base falls back to the working plan.
  return sum(t.rev) > 0 ? { pick, options, rows, t } : { pick, options, rows: m.rows, t: m.t, empty: true };
}
const forecast = (m, st) => { const a = anchor(m, st); return { ...a, ys: longPlan({ t: a.t }, st.x.long) }; };
/** The state of one future year in the list of saved plans. */
function status(st, y) {
  const p = st.plans.find((q) => q.id === st.x.long.made[y.year]); if (!p) return { key: 'none', text: 'CHƯA TẠO', cls: 'gray' };
  const t = compute(p), same = Math.abs(t.rev - y.rev) < 0.02 && Math.abs(t.profit - y.net) < 0.02;
  if (st.approved.some((a) => a.id === p.id)) return { key: 'locked', p, text: 'ĐÃ DUYỆT', cls: 'green' };
  return same ? { key: 'ok', p, text: 'ĐÃ TẠO', cls: 'green' } : { key: 'old', p, text: 'KHÁC ĐÒN BẨY', cls: 'amber' };
}
const cagr = (a, b, n) => (a > 0 && b > 0 ? pct((b / a) ** (1 / n) - 1) : '—'), rate = (a, b) => (b > 0 ? a / b : 0);
const ROWS = [['rev', '📈 Doanh thu'], ['cogs', '📦 Giá vốn hàng bán', 1], ['gross', 'Lợi nhuận gộp', 0, 'up'], ['opex', '🏢 Chi phí OPEX', 1], ['ebit', 'EBIT (LN hoạt động)', 0, 'mid'], ['fi', '🏦 Thu nhập tài chính'], ['fc', '💸 Chi phí tài chính', 1], ['ebt', 'LN trước thuế', 0, 'mid'], ['tax', '🧾 Thuế TNDN', 1], ['net', 'Lợi nhuận ròng', 0, 'up end']];

function view(m, st, tab, w) {
  const L = st.x.long, F = forecast(m, st), { ys } = F, n = L.years, end = ys.at(-1), off = st.locked, U = unit(st), half = w > 900 ? w / 2 - 28 : w, states = ys.map((y, i) => (i ? status(st, y) : null)), done = states.filter((s) => s?.p).length, ui = st.ui, names = ys.map((y) => String(y.year)), F1 = (x) => (ui.unit === 'ty' ? fmt(x, Math.abs(x) >= 100 ? 1 : 2) : U.f(x));
  const make = btn('dlg.lgmake', '✨ Tạo / Cập nhật kế hoạch', 'main', off), th = (y, i) => `<th scope="col" class="${i ? 'fut' : 'base0'}">${i ? '' : '⚓ '}${y.year}`;
  const yoy = (k, i, cost) => { const a = ys[i - 1][k], b = ys[i][k]; if (!(a > 0) || Math.abs(b - a) < 5e-7) return '<small>0,0%</small>'; const d = b / a - 1; return `<small class="${d > 0 !== !!cost ? 'good' : 'bad'}">${signed(d * 100)}%</small>`; };
  const pick = (v, or) => (names.includes(String(v)) ? Number(v) : or), ya = ys[pick(ui.lya, YEAR0) - YEAR0], yb = ys[pick(ui.lyb, end.year) - YEAR0], choose = (key, now, label) => drop(`ui.${key}`, names.map((x) => [x, `Năm ${x}`]), String(now), label);
  return `<section class="card tb lg-tools"><span class="tb-label">📅 Năm gốc: <b>${YEAR0}</b></span><span class="tb-label">⚓ Nền:</span>${drop('ui.lbase', F.options, F.pick, 'Nền của năm gốc', false, 'strong-pick')}<span class="tb-label">Số năm:</span>${drop('do.longyears.n', COUNTS.map((k) => [String(k), `${k} năm tới`]), String(n), 'Số năm kế hoạch', off)}<span class="tb-label">Đơn vị:</span>${unitSeg(st)}<div class="right">${make}${btn('do.lgclear', ui.del === 'lgclear' ? 'Xóa các bản đã tạo?' : '🗑 Xóa', '', off || !done)}</div></section>
    ${F.empty ? '<p class="alert warn">Nền đang chọn chưa có số, nên trang tạm dùng P&L đang làm.</p>' : ''}
    <section class="card slab lg-time"><header><div><h3>🧭 Dòng thời gian</h3><p>Từ mỏ neo năm gốc, cuộn kép YoY. Bấm một năm để xem chi tiết 12 tháng.</p></div></header><div class="lg-row" tabindex="0" role="region" aria-label="Dòng thời gian các năm, cuộn ngang">${ys.map((y, i) => `${i ? `<span class="lg-step"><b>×${fmt(rate(y.rev, ys[i - 1].rev), 2)}</b><i aria-hidden="true">→</i></span>` : ''}<button type="button" class="lg-year ${i ? `lg-${states[i].key}` : 'base0'}" data-k="dlg.lgyear.${i}" aria-label="Năm ${y.year}: xem 12 tháng"><b>${i ? '' : '⚓ '}${y.year}</b><span class="st-chip ${i ? states[i].cls : 'dark'}">${i ? states[i].text : '⚓ GỐC'}</span><strong>${F1(y.rev)}<small> ${U.name}</small></strong><small>biên ròng ${pct(rate(y.net, y.rev))}</small></button>`).join('')}</div></section>
    <div class="g2">${card(title('Doanh thu (cột) & Lợi nhuận ròng (đường)') + combo(half, { labels: names, h: 260, axis: (v) => `${fmt(v, 0)} tỷ`, label: 'Doanh thu và lợi nhuận ròng theo năm', bars: [['Doanh thu', '#c7d2fe', ys.map((y) => y.rev)]], lines: [['Lợi nhuận ròng', '#4f46e5', ys.map((y) => y.net)]] }))}${card(title('Xu hướng biên: <span style="color:#b45309">gộp</span> · <span style="color:#047857">ròng</span>') + combo(half, { labels: names, h: 260, unit: '%', d: 1, axis: (v) => `${fmt(v, 0)}%`, fit: [0], label: 'Biên gộp và biên ròng theo năm', lines: [['Biên gộp', '#d97706', ys.map((y) => rate(y.gross, y.rev) * 100)], ['Biên ròng', '#059669', ys.map((y) => rate(y.net, y.rev) * 100)]] }))}</div>
    <div class="lg-tiles">${[['CAGR Doanh thu', cagr(ys[0].rev, end.rev, n), `bình quân mỗi năm · gấp ${fmt(rate(end.rev, ys[0].rev), 2)} lần sau ${n} năm`], ['CAGR Lợi nhuận ròng', cagr(ys[0].net, end.net, n), `${F1(ys[0].net)} → ${F1(end.net)} ${U.name}`], ['Biên ròng năm cuối', pct(rate(end.net, end.rev)), `${YEAR0} → ${end.year}: ${signed((rate(end.net, end.rev) - rate(ys[0].net, ys[0].rev)) * 100)} điểm %`], ['Số năm đã tạo', `${done}/${n}`, `Đơn vị: ${U.name}`]].map(([a, b, c]) => card(`<h3 class="label">${a}</h3><strong>${b}</strong><p>${c}</p>`)).join('')}</div>
    <section class="card slab"><header><div><h3>⚡ Đòn bẩy tăng trưởng theo năm</h3><p>Cột ⚓ = giá trị thật năm gốc. Các cột sau: nhập %/năm, cuộn dồn YoY. Ô mục tiêu để trống = không đặt.</p></div></header>
      <div class="scroll lg-table" tabindex="0" role="region" aria-label="Đòn bẩy tăng trưởng theo năm"><table><thead><tr><th scope="col">Đòn bẩy</th>${ys.map((y, i) => `${th(y, i)}${i ? '' : `<small>gốc (${U.name})</small>`}</th>`).join('')}</tr></thead><tbody>${GROW.map(([k, icon, name]) => `<tr><th scope="row">${icon} ${name} <small>±%</small></th><td class="base0"><b>${F1(ys[0][k])}</b> ⚓</td>${ys.slice(1).map((y, i) => { const by = AIM.find(([a]) => L[a][i] !== null && (a === 'gm' ? 'cogs' : 'opex') === k); return `<td class="${by ? 'held' : ''}" ${by ? `title="Đang tính theo ${by[1].toLowerCase()}, ô này tạm không dùng"` : ''}>${field(`x.long-g-${k}-${i}`, L.g[k][i], `Tăng trưởng ${name} năm ${y.year}, phần trăm`, off || !!by, 0)}</td>`; }).join('')}</tr>`).join('')}${AIM.map(([k, name, via, from]) => `<tr class="aim"><th scope="row">🎯 ${name} <small>${via}</small></th><td class="base0"><b>${pct(rate(ys[0][from], ys[0].rev))}</b></td>${ys.slice(1).map((y, i) => `<td>${field(`x.long-${k}-${i}`, L[k][i], `${name} năm ${y.year}, phần trăm, có thể để trống`, off, 0).replace('<input ', '<input placeholder="—" ')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <footer class="lg-fill"><b>Áp nhanh mọi năm:</b>${[['qrev', 'Doanh thu'], ['qcogs', 'Giá vốn'], ['qopex', 'OPEX']].map(([k, name]) => `<label>${name} <input type="text" inputmode="decimal" data-k="ui.${k}" value="${esc(ui[k] ?? '')}" placeholder="%" aria-label="${name}, phần trăm cho mọi năm" ${off ? 'disabled' : ''}></label>`).join('')}${btn('do.lgfill', 'Điền tất cả', '', off)}${btn('do.lgreset', ui.del === 'lgreset' ? 'Lấy lại số mẫu?' : '↺ Số mẫu', '', off)}<span class="right">${make}</span></footer></section>
    <section class="card slab"><header><div><h3>📊 Kế hoạch P&L nhiều năm</h3><p>Giá trị ${U.name} · %YoY so với năm liền trước. Bấm 🔍 trên cột năm để mở bảng chi tiết 12 tháng.</p></div></header>
      <div class="scroll lg-table pl" tabindex="0" role="region" aria-label="P&L theo năm"><table><thead><tr><th scope="col">Chỉ tiêu</th>${ys.map((y, i) => `${th(y, i)} ${i ? '' : '<span class="st-chip blue">gốc</span> '}<button type="button" class="btn tiny" data-k="dlg.lgyear.${i}" aria-label="Chi tiết 12 tháng năm ${y.year}">🔍</button></th>`).join('')}</tr></thead><tbody>${ROWS.map(([k, name, cost, cls = '']) => `<tr class="${cls}"><th scope="row">${name}</th>${ys.map((y, i) => `<td>${F1(y[k])}${i ? yoy(k, i, cost) : ''}</td>`).join('')}</tr>`).join('')}${[['gross', 'Biên lợi nhuận gộp'], ['net', 'Biên lợi nhuận ròng']].map(([k, name]) => `<tr class="rate"><th scope="row">${name}</th>${ys.map((y) => `<td>${pct(rate(y[k], y.rev))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
    ${card(title('⚖️ So sánh hai năm', 'Chọn hai năm bất kỳ trong kế hoạch cuộn', `<div class="row-btns lg-vs">${choose('lya', ya.year, 'Năm thứ nhất')}<span>và</span>${choose('lyb', yb.year, 'Năm thứ hai')}</div>`) + `<div class="lg-duo"><div>${legend([['#94a3b8', String(ya.year)], ['#4f46e5', String(yb.year)]])}${columns(half, { names: ['Doanh thu', 'LN gộp', 'OPEX', 'LN ròng'], h: 240, label: `So sánh năm ${ya.year} và ${yb.year}`, tags: true, show: (v) => fmt(v, 1), series: [[String(ya.year), '#94a3b8', [ya.rev, ya.gross, ya.opex, ya.net]], [String(yb.year), '#4f46e5', [yb.rev, yb.gross, yb.opex, yb.net]]] })}</div>${grid(['Chỉ tiêu', String(ya.year), String(yb.year), 'Chênh lệch', '%'], ROWS.map(([k, name, cost, cls = '']) => { const d = yb[k] - ya[k], t = Math.abs(d) < 5e-7 ? '' : tone(cost ? -d : d); return { cls: cls && 'sum', cells: [name, F1(ya[k]), F1(yb[k]), `<b class="${t}">${d > 0 ? '+' : ''}${F1(d)}</b>`, ya[k] > 0 ? `<span class="${t}">${signed((d / ya[k]) * 100)}%</span>` : '—'] }; }))}</div>`)}`;
}

// ---------- Dialogs ----------
export const OPEN = { lgyear: (x, i) => ({ i: Number(i) }), lgmake: () => ({}) };
const reason = (st, y) => (y.rev < LIMITS.rev[0] || y.rev > LIMITS.rev[1] ? `ngoài khoảng ${LIMITS.rev[0]}–${LIMITS.rev[1]} tỷ của một bản kế hoạch` : status(st, y).key === 'locked' ? 'đã duyệt, giữ nguyên' : '');
export const DIALOGS = {
  lgyear: (d, m, st) => {
    const F = forecast(m, st), y = F.ys[d.i]; if (!y) return { h: 'Kế hoạch năm', body: '<p>Năm này không còn trong kế hoạch.</p>', foot: btn('dlg.close', 'Đóng') };
    const t = d.i ? totals(yearRows(F.rows, y)) : F.t, U = unit(st), s = d.i ? status(st, y) : null, why = d.i ? reason(st, y) : '', f = (x) => (st.ui.unit === 'ty' ? fmt(x, 2) : U.f(x));
    return { h: `${d.i ? '📅' : '⚓'} Năm ${y.year}: chi tiết 12 tháng`, wide: true, body: `<p class="fine">Đơn vị ${U.name}. ${d.i ? `Hình dáng theo tháng giữ như năm gốc, mỗi nhóm nhân theo đòn bẩy. ${s.p ? `Bản đã lưu: “${esc(s.p.name)}”.` : 'Chưa lưu thành kế hoạch.'}` : 'Số của nền đang chọn.'}</p>${grid(['Chỉ tiêu', ...MONTHS, 'Cả năm'], ROWS.map(([k, name, , cls = '']) => ({ cls: cls && 'sum', cells: [name, ...t[k].map(f), `<b>${f(sum(t[k]))}</b>`] })), 'lg-months')}${why ? `<p class="alert warn">Năm này không tạo thành kế hoạch được: ${why}.</p>` : ''}`, foot: `${btn('dlg.close', 'Đóng')}${d.i ? btn(`do.lgmake.${y.year}`, s.p ? '✨ Cập nhật kế hoạch năm này' : '✨ Tạo kế hoạch năm này', 'main', st.locked || !!why) : ''}` };
  },
  lgmake: (d, m, st) => { const ys = forecast(m, st).ys.slice(1), free = ys.filter((y) => !reason(st, y)); return { h: '✨ Tạo / Cập nhật kế hoạch', body: `<p>Mỗi năm thành một bản trong Dự báo P&L › Các bản kế hoạch, để mở ra sửa từng ô.</p>${grid(['Năm', 'Doanh thu', 'LN ròng', 'Việc sẽ làm'], ys.map((y) => { const s = status(st, y), why = reason(st, y); return [String(y.year), `${fmt(y.rev)} tỷ`, `${fmt(y.net, 2)} tỷ`, why ? `Bỏ qua: ${why}` : s.key === 'none' ? 'Tạo mới' : s.key === 'ok' ? 'Đã khớp, giữ nguyên' : 'Ghi lại theo đòn bẩy']; }))}<p class="fine">Bản có số khác đòn bẩy sẽ bị ghi lại, kể cả phần bạn đã sửa tay. Kế hoạch đang làm không đổi.</p>`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.lgmake.all', `Tạo / cập nhật ${free.length} năm`, 'main', !free.length)}` }; },
};

// ---------- Actions ----------
export const ACTIONS = {
  longyears: (x, a) => { const n = Number(a.split('=').at(-1)); if (COUNTS.includes(n)) x.long.years = n; },
  lgfill: (x, _, { ui }) => {
    const got = [['rev', ui.qrev], ['cogs', ui.qcogs], ['opex', ui.qopex]].filter(([, v]) => String(v ?? '').trim()).map(([k, v]) => [k, parseNum(v)]);
    if (!got.length) return 'Hãy nhập ít nhất một ô % rồi bấm Điền tất cả.';
    if (got.some(([, v]) => v === null || !inside(v, G_RANGE))) return `Hãy nhập số từ ${G_RANGE[0]} đến ${G_RANGE[1]}.`;
    for (const [k, v] of got) x.long.g[k].fill(v); ui.qrev = ui.qcogs = ui.qopex = ''; return 'Đã điền cho mọi năm.';
  },
  lgreset: (x, _, { sure }) => { if (!sure('lgreset')) return; const { g, gm, nm } = sampleLong(); Object.assign(x.long, { g, gm, nm }); return 'Đã lấy lại đòn bẩy mẫu.'; },
  lgmake: (x, which, { state, stamp, nextId, m, st, ui }) => {
    const F = forecast(m, st), todo = F.ys.slice(1).filter((y) => which === 'all' || String(y.year) === which); let made = 0, fixed = 0, full = 0; const skip = [];
    for (const y of todo) {
      if (reason(st, y)) { skip.push(y.year); continue; }
      const s = status(st, y); if (s.key === 'ok') continue;
      const rows = yearRows(F.rows, y), plan = { ...start(), ...toPlan({ caps: m.caps }, { rows, rev: y.rev }), feed: {} };
      if (s.p) { Object.assign(state.plans.find((p) => p.id === s.p.id), plan, { at: stamp() }); fixed++; continue; }
      if (state.plans.length >= 20) { full++; continue; }
      let name = `Kế hoạch ${y.year}`; for (let i = 2; state.plans.some((p) => p.name === name); i++) name = `Kế hoạch ${y.year} (${i})`;
      const id = nextId('p', state.plans); state.plans.push({ ...plan, id, name, at: stamp(), type: 'du', note: `Từ Kế hoạch nhiều năm, gốc ${YEAR0}`, due: null, src: 'Kế hoạch nhiều năm' }); x.long.made[y.year] = id; made++;
    }
    ui.dlg = null; return `Tạo ${made}, cập nhật ${fixed} bản.${skip.length ? ` Bỏ qua ${skip.join(', ')}.` : ''}${full ? ` ${full} năm chưa tạo vì danh sách đã đủ 20 bản.` : ''}${made ? ' Mở ở Dự báo P&L › Các bản kế hoạch.' : ''}`;
  },
  lgclear: (x, _, { state, sure }) => { if (!sure('lgclear')) return; const keep = new Set(state.approved.map((a) => a.id)), mine = Object.entries(x.long.made), gone = mine.filter(([, id]) => !keep.has(id)), ids = gone.map(([, id]) => id), n = state.plans.filter((p) => ids.includes(p.id)).length; state.plans = state.plans.filter((p) => !ids.includes(p.id)); if (ids.includes(x.pl?.cur)) x.pl.cur = 'goc'; for (const [y] of gone) delete x.long.made[y]; return `Đã xóa ${n} bản.${mine.length > gone.length ? ' Bản đã duyệt được giữ lại.' : ''}`; },
};
export const UI = { lbase: 'now', lya: '', lyb: '', qrev: '', qcogs: '', qopex: '' };
export const MODULES = { 'nhieu-nam': { menu: 'Kế hoạch nhiều năm', icon: '📅', color: '#4f46e5', tabs: [], eyebrow: 'Lập kế hoạch', h1: 'Kế hoạch nhiều năm', about: 'Đặt đòn bẩy tăng trưởng theo năm → sinh bản P&L cho từng năm (cuộn kép YoY từ năm gốc). Năm đã tạo là một bản kế hoạch thật, sửa tay được ở tab Dự báo P&L.', view } };
