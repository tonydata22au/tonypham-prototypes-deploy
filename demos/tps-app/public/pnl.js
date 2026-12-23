// P&L pages: the plan list with approvals, the 12-month sheet, actuals, budget control and the dashboard.
import { LINES, start, compute, totals, linesOf, editMany, LIMITS, parseNum, INCOME, SUBS, readCats, noCats } from './model.js';
import { fmt, MONTHS, combo, donut } from './charts.js';
import { pct, signed, sum, card, title, legend, tile, alertBox, bar, seg, esc, btn, tools, drop, check, upload, head, line, input, field, grid, share } from './ui.js';
import { sentState, HIST } from './supply.js';
import { sheet, readPct, readAnalysis, lineOf, dot } from './sheet.js';
import { longPlan } from './longterm.js';
import { ALL, LABEL_COLOR, on, range, dong, cash, unitBar, planOf, reach, rate, budget, budgetParts, approve, onlyLabel, basis, contextCard, monthBar, scope, compare } from './common.js';

const LABELS = Object.keys(LABEL_COLOR);
/** Version types; each one is approved at its own level. */
export const TYPES = { goc: ['🔒 Ngân sách gốc', 'Hội đồng quản trị'], sua: ['📋 Sửa đổi', 'Tổng giám đốc'], du: ['🔮 Dự báo', 'Giám đốc tài chính'], uoc: ['📐 Ước thực hiện', 'Kế toán trưởng'] };
const typeOf = (p) => (p.id === 'goc' ? 'goc' : TYPES[p.type] ? p.type : 'sua');
export const planBy = (st, id) => (id === 'goc' ? { at: '15/12/2026 10:32', ...planOf(st, 'goc') } : st.plans.find((p) => p.id === id));
const PART = ['rev', 'caps', 'rw', 'cx', 'feed'], sameNumbers = (a, b) => PART.every((k) => JSON.stringify(a[k] ?? null) === JSON.stringify(b[k] ?? null));
/** True when the numbers on screen are kept in no plan, so opening another one would lose them. */
export const unsaved = (st) => !sameNumbers(st, planBy(st, 'goc')) && !st.plans.some((p) => sameNumbers(st, p));

// ---------- Plan list ----------
const baseOf = (st) => planBy(st, st.x.pl.base) ?? planBy(st, 'goc');
const COVER = ['#4f46e5', '#0d9488', '#d97706', '#db2777', '#0284c7'];
/** Which approved plan each month is measured by. A later plan covers the ones before it, drawn as hatched months. */
function coverage(st) {
  const parts = budgetParts(st), rows = (st.approved ?? []).map((a) => ({ ...a, plan: planBy(st, a.id), own: parts.filter((p) => p.plan.id === a.id) })).filter((a) => a.plan), at = (a, b) => `grid-column:${a + 1}/${b + 2}`;
  return `<section class="card pspan"><h3>🗓️ Ngân sách hiện hành theo tháng — kế hoạch nào phụ trách tháng nào (tháng trùng: kế hoạch hiệu lực muộn hơn thắng)</h3><div class="pspan-map" tabindex="0" role="region" aria-label="Kế hoạch phụ trách từng tháng">
    <p class="pspan-head" aria-hidden="true"><b></b><span>${MONTHS.map((t) => `<i>${t}</i>`).join('')}</span><em></em></p>${rows.map((r, k) => { const spans = r.own.map((p) => `${MONTHS[p.from]}–${MONTHS[p.to]}`).join(', '); return `<p style="--c:${COVER[k % COVER.length]}"><b><i class="dot"></i>${esc(r.plan.name)}</b><span role="img" aria-label="${esc(r.plan.name)}: ${spans ? `phụ trách ${spans}` : 'bị kế hoạch sau che'}">${r.from ? `<i class="not" style="${at(0, r.from - 1)}"></i>` : ''}<i class="hid" style="${at(r.from, 11)}"></i>${r.own.map((p) => `<i class="on" style="${at(p.from, p.to)}"></i>`).join('')}</span><em class="${spans ? '' : 'warn-text'}">${spans || '⚠ bị che'}</em></p>`; }).join('')}</div>
    <p class="span-key"><span><i class="on"></i>Phụ trách</span><span><i class="hid"></i>Bị kế hoạch sau che</span><span><i></i>Chưa hiệu lực</span></p></section>`;
}
function planList(m, st) {
  const off = st.locked, mine = st.plans.filter((p) => !st.approved.some((a) => a.id === p.id)), pick = st.ui.pick.plan ?? {}, picked = mine.filter((p) => pick[p.id]), parts = budgetParts(st), base = baseOf(st);
  const many = Object.values(st.x.long?.made ?? {}), rows = [planBy(st, 'goc'), ...st.plans].reverse().map((p) => {
    const own = p.id !== 'goc', ok = st.approved.some((a) => a.id === p.id), spans = parts.filter((x) => x.plan.id === p.id), t = typeOf(p), note = own ? p.note : st.x.pl.note;
    return { cls: ok ? 'ok' : '', cells: [
      ok || !own ? '<span title="Bản này không xóa được">🔒</span>' : check(`pick.plan.${p.id}`, pick[p.id], `Chọn ${p.name}`, off),
      `<button type="button" class="link plan-name" data-k="do.pledit.${p.id}" ${off ? 'disabled' : ''}>${st.ui.del === `open${p.id}` ? 'Bấm lần nữa để bỏ số chưa lưu và mở' : esc(p.name)}</button><span class="plan-tags">${ok ? '' : '<span class="tag-type draft">📝 Nháp</span>'}${many.includes(p.id) ? '<span class="tag-type du">📅 Nhiều năm</span>' : own && (ok || t !== 'sua') ? `<span class="tag-type ${t}">${TYPES[t][0]}</span>` : ''}${p.id === base.id ? '<span class="tag-type goc">🔒 Ngân sách gốc</span>' : ''}</span>`,
      `<span class="plan-at">${esc(p.at || 'Có sẵn')}</span>`, `<b class="src">${esc(p.src || 'Dự báo P&L')}</b>`, Number.isInteger(p.due) ? `Từ ${MONTHS[p.due]}` : '—',
      ok ? `<b class="good">✅ Đã duyệt${spans.length ? ` · ${spans.map((x) => `${MONTHS[x.from]}–${MONTHS[x.to]}`).join(', ')}` : ' <span class="warn-text">⚠ bị che (0 tháng)</span>'}</b> ${btn(`plan.unok.${p.id}`, 'Gỡ', 'tiny', off)}${p.id === base.id ? '' : btn(`do.plbase.${p.id}`, 'Đặt gốc 🔒', 'tiny', off)}` : `<span class="ok-from">từ ${drop(`ui.apf_${p.id}`, MONTHS.map((n, i) => [i, n]), st.ui[`apf_${p.id}`] ?? p.due ?? 0, `Tháng ${p.name} bắt đầu có hiệu lực`)}</span>${btn(`do.plok.${p.id}`, '✓ Phê duyệt', 'tiny main', off)}`,
      `<input type="text" data-k="pnote.${p.id}" value="${esc(note ?? '')}" maxlength="160" placeholder="＋ Thêm ghi chú…" aria-label="Ghi chú cho ${esc(p.name)}" ${off ? 'disabled' : ''}>`,
      `<span class="acts">${btn(`do.pledit.${p.id}`, '✎ Sửa', 'main tiny', off)}${btn(`dlg.plname.${p.id}`, '✎ Tên', 'tiny', off || !own)}<button type="button" class="btn tiny" data-k="do.plcopy.${p.id}" aria-label="Nhân bản ${esc(p.name)}" title="Nhân bản" ${off ? 'disabled' : ''}>⧉</button><button type="button" class="btn tiny danger" data-k="plan.del.${p.id}" aria-label="Xóa ${esc(p.name)}" title="Xóa" ${off || ok || !own ? 'disabled' : ''}>${st.ui.del === p.id ? 'Xóa?' : '🗑'}</button></span>`] };
  });
  return `${tools(btn('dlg.plnew', '＋ Tạo kế hoạch mới', 'main', off) + upload('pnl', '⬇ Nhập Excel', off) + btn('xls.pnl.blank', '📄 File mẫu') + (picked.length ? btn('do.pldrop', st.ui.del === 'pldrop' ? 'Bấm lần nữa để xóa' : `🗑 Xóa ${picked.length} bản đã chọn`, 'danger', off) : ''), btn('do.plreset', st.ui.del === 'plreset' ? `Bấm lần nữa để về “${esc(base.name)}”` : '⌫ Xóa trắng P&L sống', 'danger', off))}
    ${coverage(st)}
    <section class="card flush">${grid([mine.length ? check(`pick.plan.${mine.map((p) => p.id).join(',')}`, mine.every((p) => pick[p.id]), 'Chọn tất cả', off) : '', 'Tên kế hoạch', 'Tạo lúc', 'Nguồn', 'Dự kiến hiệu lực', 'Phê duyệt / hiệu lực', 'Ghi chú', 'Thao tác'], rows, 'plan-list', [0, 1, 2, 3, 4, 5, 6])}</section>
    <p class="hint">💡 <b>Bấm vào tên</b> để mở bảng soạn thảo. Đổi tên bằng nút <b>✎ Tên</b>. <b>Phê duyệt</b> đưa kế hoạch vào chuỗi đo lường từ tháng chọn; các tháng trước giữ cam kết cũ. Kế hoạch đã duyệt không ghi đè hay xóa được (phải Gỡ trước). <b>Xóa trắng P&L sống</b> đưa bảng soạn thảo về ngân sách gốc.${unsaved(st) ? ` <b class="warn-text">Số đang làm (doanh thu ${fmt(m.rev)} tỷ) chưa lưu thành kế hoạch nào.</b>` : ''}</p>
    <details class="card trail"><summary>🧾 Nhật ký phê duyệt (${st.trail.length})</summary>${st.trail.length ? `<ul>${st.trail.slice().reverse().map((t) => `<li><time>${esc(t.at)}</time>${esc(t.text)}</li>`).join('')}</ul>` : '<p class="note">Chưa có lần phê duyệt nào trên trình duyệt này. Các bản có dấu ✅ lúc đầu là dữ liệu mẫu, đã duyệt sẵn.</p>'}</details>`;
}

// ---------- The plan sheet, actuals and month closing; the table itself is in sheet.js ----------
const grain = (st) => seg('grain', [['m', 'Tháng'], ['q', 'Quý'], ['y', 'Năm']], st.ui.grain);
function plan12(m, st) {
  const off = st.locked, edited = st.rw || Object.keys(st.cx).length, picked = LINES.filter((l) => st.ui.pick.line?.[l.id]), cur = planBy(st, st.x.pl.cur), base = baseOf(st);
  return `<p class="back"><a class="btn" href="#/1/4" data-k="back">← Danh sách kế hoạch</a>${cur && !sameNumbers(st, cur) ? `<span class="warn-text">Đã đổi so với “${esc(cur.name)}”, chưa lưu.</span>` : ''}</p>
    ${tools(btn('dlg.plsave', '💾 Lưu thành kế hoạch', 'main', off) + btn('dlg.plfc', '📈 Lấy doanh thu từ Dự báo bán', '', off) + '<i class="sep"></i>' + upload('pnl', '↓ Nhập Excel', off) + btn('xls.pnl.blank', '⧉ Excel mẫu', 'blue') + btn('xls.pnl', '↑ Xuất Excel') + btn('dlg.plcats', '⚙ Quản lý danh mục', '', off) + '<i class="sep"></i>' + btn('do.plreset', st.ui.del === 'plreset' ? `Bấm lần nữa để về “${esc(base.name)}”` : '⌫ Xóa số Kế hoạch', 'danger', off) + (picked.length ? btn(`dlg.fill.${picked.map((l) => l.id).join(',')}`, `⚙️ Điền nhanh ${picked.length} dòng`, '', off) : ''), grain(st))}
    <section class="card flush">${sheet(m, st, 'plan')}</section>
    <p class="fine">Gõ đủ số đồng, hoặc gõ tắt: 350 tr, 3,5 tỷ. Dòng chi phí nhận cả % doanh thu, ví dụ 7%. Dán được cả vùng ô chép từ Excel. Nút <b>＋ Thêm dòng</b> ở đầu mỗi nhóm tạo danh mục mới; nút <b>⋯</b> để đổi tên, chuyển nhóm, ẩn, gộp hoặc xóa. BĐ: chi phí biến đổi, tăng giảm theo doanh thu. CĐ: chi phí cố định. Viền xanh: thực đạt tốt hơn kế hoạch; viền đỏ: kém hơn.${m.t.tax.some((x) => x < 0) ? ' Tháng lỗ có thuế âm: khoản này được bù vào tháng có lãi.' : ''}${edited ? ` <button type="button" class="link" data-k="plan.clean" ${off ? 'disabled' : ''}>Bỏ các ô đã sửa tay, giữ doanh thu đích</button>` : ''}</p>`;
}
function realSheet(m, st) {
  const off = st.locked, a = st.a, last = st.closed ? MONTHS[st.closed - 1] : null, any = Object.values(st.real).flat().some((v) => v !== null), gaps = (i) => LINES.filter((l) => !l.own && a.rows[l.id][i] === null).length;
  const chip = (i) => { const shut = i < st.closed, ask = st.ui.del === `shut${i}`; return `<button type="button" class="${shut ? 'shut' : a.has[i] ? 'open' : 'lack'}" data-k="do.plshut.${i}" title="${shut ? 'Bấm để mở lại từ tháng này' : a.has[i] ? 'Bấm để đóng sổ đến tháng này' : `Còn thiếu ${gaps(i)} dòng`}" ${off ? 'disabled' : ''}><b>${shut ? '🔒 ' : ''}${MONTHS[i]}</b><small>${ask ? 'Bấm lần nữa' : shut ? 'Đã đóng sổ' : a.has[i] ? 'Đang mở' : gaps(i) < LINES.length ? `Thiếu ${gaps(i)} dòng` : 'Chưa có số'}</small></button>`; };
  return `${tools(upload('real', '↓ Nhập Excel', off) + btn('xls.real.blank', '⧉ Excel mẫu', 'blue') + btn('xls.real', '↑ Xuất Excel') + btn('real.clear', st.ui.del === 'real' ? 'Bấm lần nữa để xóa hết' : '⌫ Xóa số Thực đạt', 'danger', off || !any), grain(st))}
    <section class="card shut-card">${title('📅 Đóng sổ tháng', 'Chốt số Thực đạt của tháng — ô sẽ khóa 🔒 chỉ đọc. Bấm tháng <b>đang mở</b> để đóng sổ đến hết tháng đó; bấm tháng <b>đã đóng sổ</b> để mở lại.', `<span class="pill">${last ? `Đã đóng sổ đến <b class="good">${last}</b>` : 'Chưa đóng tháng nào'}</span>`)}<div class="shuts" role="group" aria-label="Đóng hoặc mở sổ từng tháng">${ALL.map(chip).join('')}</div><p class="shut-key"><span><i class="k-open"></i>Đang mở — nhập/sửa được</span><span><i class="k-shut"></i>🔒 Đã đóng sổ — bấm để mở lại</span><span><i class="k-lack"></i>Chưa đủ số — chưa đóng được</span></p></section>
    <section class="card flush">${sheet(m, st, 'real')}</section><p class="fine">Chỉ có số thực đạt, tách khỏi kế hoạch. Số T1–T9 có sẵn là số mẫu, bằng 92–108% kế hoạch gốc.</p>`;
}
const YEAR0 = HIST.indexOf('T1/27');
/** Units sold per item. The same numbers feed the sales forecast in Kế hoạch Bán & Cung ứng. */
function unitsSold(m, st) {
  const items = st.x.sup.items, at = ALL.map((i) => YEAR0 + i), qty = (it, i) => it.hist[at[i]] ?? null, worth = (it, i) => ((qty(it, i) ?? 0) * it.price) / 1e6;
  const rows = items.map((it, k) => [`<b>${esc(it.name)}</b><small class="fine"> ${esc(it.code)}</small>`, esc(it.unit), ...ALL.map((i) => `<input class="cell" type="text" inputmode="numeric" data-k="x.sup-items-${k}-hist-${at[i]}" value="${qty(it, i) === null ? '' : fmt(qty(it, i), 0)}" placeholder="—" aria-label="${esc(it.name)} bán được, tháng ${i + 1}" ${st.locked ? 'disabled' : ''}>`), `<b>${fmt(sum(ALL.map((i) => qty(it, i) ?? 0)), 0)}</b>`, `<b>${dong(sum(ALL.map((i) => worth(it, i))))}</b>`]);
  const total = { cls: 'sumline', cells: ['<b>Doanh số theo giá bán</b>', 'đồng', ...ALL.map((i) => { const v = sum(items.map((it) => worth(it, i))); return v ? dong(v) : '—'; }), '', `<b>${dong(sum(items.flatMap((it) => ALL.map((i) => worth(it, i)))))}</b>`] };
  return `<section class="card flush">${items.length ? grid(['Mặt hàng', 'Đơn vị', ...MONTHS, 'Tổng SL', 'Doanh số'], [...rows, total], 'units', [0, 1]) : '<p class="note">Chưa có mặt hàng nào. Thêm ở Kế hoạch Bán & Cung ứng.</p>'}</section><p class="fine">Số lượng bán thật từng tháng của năm 2027, theo mặt hàng. Dự báo bán ở <a href="#/cung-ung">Kế hoạch Bán & Cung ứng</a> dùng chung số này. Đây chỉ là các mặt hàng theo dõi tồn kho nên doanh số nhỏ hơn doanh thu trên P&L.</p>`;
}

// ---------- Budget control ----------
const COST = { cogs: ['Giá vốn hàng bán', '#f97316'], opex: ['Chi phí hoạt động', '#2563eb'], fc: ['Chi phí tài chính', '#7c3aed'], oe: ['Chi phí khác', '#db2777'], tax: ['Thuế TNDN', '#0f766e'] };
/** Yearly limit per label: the planned cost, or the limit typed by hand, against what is spent and what is still planned. */
export function limits(m, st) {
  const costs = linesOf(m.rows).filter((l) => !INCOME.includes(l.group)), seen = ALL.filter((i) => st.a.has[i]), later = ALL.filter((i) => !st.a.has[i]);
  return LABELS.map((label, i) => {
    const ls = costs.filter((l) => l.label === label), plan = sum(ls.map((l) => sum(m.rows[l.id]))), spent = sum(ls.map((l) => on(st.a.rows[l.id] ?? [], seen))), cap = st.x.pl.cap[i] ?? plan, end = spent + sum(ls.map((l) => on(m.rows[l.id], later)));
    return { label, i, plan, cap, spent, end, used: cap > 0 ? spent / cap : null, kind: !(cap > 0) ? '' : spent > cap * 1.0005 ? 'bad' : end > cap * 1.0005 ? 'warn' : 'ok' };
  }).filter((r) => r.plan > 0 || r.spent > 0);
}
function control(m, st, tab, w) {
  const b = basis(m, st), { picked, same } = scope(st), idx = same.length ? same : picked, live = same.length > 0, one = st.ui.label !== 'all', grp = COST[st.ui.grp] ? st.ui.grp : 'all', warn = st.x.pl.warn / 100;
  const items = [...linesOf(b.rows).filter((l) => COST[l.group] && (!one || l.label === st.ui.label)), ...(one ? [] : [{ id: 'tax', name: 'Thuế TNDN', group: 'tax', label: '—' }])], pool = items.filter((l) => grp === 'all' || l.group === grp), item = pool.some((l) => l.id === st.ui.item) ? st.ui.item : 'all', use = pool.filter((l) => item === 'all' || l.id === item);
  const planRow = (l) => (l.id === 'tax' ? b.t.tax : b.rows[l.id]), realRow = (l) => (l.id === 'tax' ? st.a.t.tax : st.a.rows[l.id] ?? []), P = (l) => on(planRow(l), idx), A = (l) => on(realRow(l), idx);
  const plan = sum(use.map(P)), act = sum(use.map(A)), ranked = use.map(live ? A : P).sort((x, y) => y - x), all = sum(ranked), short = dong;
  let run = 0; const pareto = all > 0 ? ranked.findIndex((v) => (run += v) >= all * 0.8) + 1 : 0;
  const status = (r) => (r > 1.0005 ? '<span class="pill bad">Vượt định mức</span>' : r >= warn ? '<span class="pill warn">Cần chú ý</span>' : '<span class="pill ok">Đúng định mức</span>'), tint = (r) => (r > 1.0005 ? '#dc2626' : r >= warn ? '#d97706' : '#0f9f75');
  const row = (cls, name, label, p, x) => ({ cls, cells: [name, label, short(p), live ? short(x) : '—', live ? `<span class="${p - x < -5e-4 ? 'bad' : 'good'}">${short(p - x)}</span>` : '—', live && p > 0 ? `${bar(x / p, tint(x / p))} ${pct(x / p, 0)}` : '—', live && p > 0 ? status(x / p) : '—'] });
  const rows = Object.entries(COST).flatMap(([g, [name, color]]) => { const ls = use.filter((l) => l.group === g); return !ls.length ? [] : [row('sumrow', `<i class="dot" style="background:${color}"></i>${name}`, '<b>Tổng nhóm</b>', sum(ls.map(P)), sum(ls.map(A))), ...ls.map((l) => row('', `<span class="sub">${l.name}</span>`, l.id === 'tax' ? '—' : `${dot(l.label)}${l.label}`, P(l), A(l)))]; });
  const month = (f) => ALL.map((i) => sum(use.map((l) => f(l)[i] ?? 0))), half = w > 760 ? w / 2 - 24 : w, r = live && plan > 0 ? act / plan : null, L = limits(m, st), risk = L.filter((x) => x.kind === 'bad' || x.kind === 'warn');
  const parts = grp === 'all' ? Object.entries(COST).map(([g, [name, c]]) => [name, sum(use.filter((l) => l.group === g).map(live ? A : P)), c]) : use.map((l, i) => [l.name, live ? A(l) : P(l), ['#ea580c', '#2563eb', '#7c3aed', '#0f766e', '#d97706', '#0891b2', '#db2777', '#65a30d', '#64748b'][i % 9]]);
  return `${contextCard(m, st, b)}${monthBar(st, live && same.length < picked.length ? `So trên ${range(same)}, các tháng đã có thực tế` : '')}
    <section class="card filters"><label>▦ <b>Nhóm lớn:</b> ${drop('ui.grp', [['all', 'Tất cả nhóm'], ...Object.entries(COST).filter(([g]) => g !== 'tax' || !one).map(([g, x]) => [g, x[0]])], grp, 'Nhóm lớn')}</label><label>≡ <b>Danh mục:</b> ${drop('ui.item', [['all', 'Tất cả danh mục'], ...pool.map((l) => [l.id, l.name])], item, 'Danh mục')}</label><label class="right">🔔 <b>Báo “Cần chú ý” từ</b> ${field('x.pl-warn', st.x.pl.warn, 'Ngưỡng cảnh báo tiêu hao, phần trăm', st.locked, 0)} %</label></section>
    ${risk.length ? alertBox(`⚠ <b>Nguy cơ vượt hạn mức năm:</b> ${risk.map((x) => `${x.label} (ước ${pct(x.end / x.cap)})`).join(', ')}. Xem bảng hạn mức ở cuối trang.`, risk.some((x) => x.kind === 'bad') ? 'bad' : 'warn') : ''}
    <div class="tiles">${tile('Tổng ngân sách 📋', short(plan), `${b.live ? 'Ngân sách hiện hành' : 'Kế hoạch đang làm'} · ${idx.length === 12 ? 'Cả năm 2027' : range(idx)}`, '#4f46e5')}${tile('Thực tế đã chi', live ? short(act) : '—', live ? 'Lấy trực tiếp từ P&L' : 'Chưa có thực đạt', '#d97706')}${tile('Chênh lệch ngân sách', live ? short(plan - act) : '—', 'Kế hoạch − thực tế', plan - act < -5e-4 && live ? '#dc2626' : '#0f9f75')}${tile('Tỷ lệ tiêu hao', r === null ? '—' : pct(r, 0), r === null ? 'Chưa có thực đạt' : bar(r, tint(r)), '#d97706')}${tile('Phân tích Pareto', `${pareto}/${use.length}`, 'Hạng mục tạo 80% chi phí', '#7c3aed')}</div>
    <div class="g2">${card(title('Biến động theo tháng', 'So sánh kế hoạch và thực tế theo dòng chi phí', r === null ? '' : status(r)) + legend([['#4f46e5', 'Kế hoạch'], ['#f97316', 'Thực tế']]) + combo(half, { labels: MONTHS, area: true, axis: (v) => (v ? `${fmt(v, v % 1 ? 1 : 0)} tỷ` : '0 đ'), label: 'Chi phí theo tháng', lines: [['Kế hoạch', '#4f46e5', month(planRow)], ['Thực tế', '#f97316', month(realRow).map((v, i) => (st.a.has[i] ? v : null))]] }))}
    ${card(title('Cơ cấu chi phí', live ? `Theo thực tế ${range(idx)}` : 'Theo kế hoạch vì chưa có thực tế') + donut(parts, 'Cơ cấu chi phí'))}</div>
    ${card(title(`Bảng kiểm soát định mức <small>(${use.length} hạng mục)</small>`, `Các dòng chi phí đang được lọc, ${idx.length === 12 ? 'cả năm 2027' : range(idx)}`) + grid(['Hạng mục', 'Nhãn', 'Kế hoạch', 'Thực tế', 'Còn lại', 'Tiêu hao', 'Trạng thái'], rows, 'control', [0, 1]))}
    ${card(title('🏷️ Hạn mức năm theo chi nhánh / bộ phận', 'Mặc định bằng chi phí kế hoạch của nhãn đó. Gõ số tỷ để đặt hạn mức riêng, để trống để về mặc định.') + grid(['Nhãn', 'Hạn mức năm (tỷ)', 'Đã chi', 'Tiêu hao', 'Ước cả năm', 'Còn lại sau cả năm', 'Trạng thái'], L.map((x) => [`${dot(x.label)}${x.label}`, `<input class="cell" type="text" inputmode="decimal" data-k="x.pl-cap-${x.i}" value="${st.x.pl.cap[x.i] === null ? '' : fmt(x.cap, 2)}" placeholder="${fmt(x.plan, 2)}" aria-label="Hạn mức năm của ${x.label}, tỷ đồng" ${st.locked ? 'disabled' : ''}>`, short(x.spent), x.used === null ? '—' : `${bar(x.used, x.kind === 'bad' ? '#dc2626' : x.kind === 'warn' ? '#d97706' : '#0f9f75')} ${pct(x.used, 0)}`, short(x.end), `<span class="${x.cap - x.end < -5e-4 ? 'bad' : 'good'}">${short(x.cap - x.end)}</span>`, { bad: '<span class="pill bad">Đã vượt</span>', warn: '<span class="pill warn">Nguy cơ vượt</span>', ok: '<span class="pill ok">Trong hạn mức</span>', '': '—' }[x.kind]]), 'control', [0]) + '<p class="fine">Ước cả năm = đã chi + kế hoạch các tháng còn lại. Bảng này không gồm thuế.</p>')}
    <p class="fine">Trang này chia chi phí theo dòng P&L, còn 6 trần ở tab Hòa vốn & trần chi chia theo cách khác, nên hai tab không khớp từng khoản. Hai bộ số mẫu lấy từ hai nguồn.</p>`;
}

// ---------- P&L dashboard ----------
const TONE = { rev: '#0f9f75', cogs: '#d97706', gross: '#0f9f75', opex: '#2563eb', ebt: '#7c3aed', net: '#4f46e5' };
const RINGS = { rev: ['📈 Cơ cấu DOANH THU', ['#059669', '#34d399', '#6ee7b7', '#a7f3d0', '#d1fae5']], cogs: ['📦 Cơ cấu GIÁ VỐN', ['#d97706', '#f59e0b', '#fbbf24', '#fcd34d', '#fde68a']], opex: ['🏢 Cơ cấu CHI PHÍ HOẠT ĐỘNG', ['#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe']] };
/** Figures for the period comparison; an id such as "gross/rev" is a ratio in percent. */
export const FIGURES = [['rev', 'Doanh thu'], ['gross', 'Lợi nhuận gộp'], ['gross/rev', 'Biên lợi nhuận gộp %'], ['ebit', 'EBIT (LN hoạt động)'], ['oth', 'Lợi nhuận khác'], ['net', 'Lợi nhuận ròng'], ['net/rev', 'Biên lợi nhuận ròng %'], ['cogs', 'Giá vốn', false], ['opex', 'Chi phí hoạt động', false]];
export const figure = (t, id, idx) => { const [a, b] = id.split('/'); if (!b) return on(t[a], idx); const d = on(t[b], idx); return d > 0 ? on(t[a], idx) / d : null; };
export const showFigure = (id, v) => (id.includes('/') ? pct(v) : v && Math.abs(v) < 0.9995 ? `${fmt(v * 1000, 0)} tr` : `${fmt(v, Math.abs(v) < 10 && v % 1 ? 1 : 0)} tỷ`);
const VIEWS = [['plan', '📊 Kế hoạch vs Thực hiện'], ['real', '✅ Thực đạt'], ['years', '📅 Nhiều năm']];
const dashboard = (m, st, tab, w) => `<div class="view-pills">${seg('dv', VIEWS, VIEWS.some((v) => v[0] === st.ui.dv) ? st.ui.dv : 'plan')}</div>${({ real: dashReal, years: dashYears }[st.ui.dv] ?? dashPlan)(m, st, w)}`;
const ROWS = [['rev', 'Doanh thu'], ['cogs', 'Giá vốn (COGS)'], ['gross', 'Lợi nhuận gộp'], ['opex', 'Chi phí HĐ (OPEX)'], ['ebit', 'EBIT (LN hoạt động)'], ['oth', 'Lợi nhuận khác'], ['ebt', 'LN trước thuế'], ['net', 'LN ròng']];
const axisTy = (v) => (v ? `${fmt(v, v % 1 ? 1 : 0)} tỷ` : '0');
/** Actual results only, for the months that are complete. */
function dashReal(m, st, w) {
  const { picked, same } = scope(st), rows = onlyLabel(st.a.rows, st.ui.label), t = st.ui.label === 'all' ? st.a.t : totals(rows), half = w > 760 ? w / 2 - 24 : w, at = (k) => on(t[k], same), got = (v) => v.map((x, i) => (same.includes(i) ? x : null));
  const top = `${unitBar(st)}${monthBar(st, same.length < picked.length ? `Có số thực đạt ở ${same.length ? range(same) : 'chưa tháng nào'}` : '')}`;
  if (!same.length) return `${top}<p class="note">Chưa có tháng nào đủ số thực đạt trong kỳ đã chọn. Nhập ở <a href="#/thuc-dat">Thực đạt & Đóng sổ</a>.</p>`;
  const part = (g) => linesOf(m.rows).filter((l) => l.group === g && rows[l.id]).map((l) => [l.name, on(rows[l.id], same)]).filter((x) => x[1] > 0).sort((x, y) => y[1] - x[1]), ring = (g, list) => card(`<h3>${RINGS[g][0]}</h3>` + (list.length ? donut(list.map((x, i) => [...x, RINGS[g][1][i % 5]]), RINGS[g][0]) : '<p class="note">Nhãn đang chọn không có khoản này.</p>'));
  return `${top}<div class="tiles">${['rev', 'cogs', 'gross', 'opex', 'ebt', 'net'].map((k) => tile(ROWS.find((r) => r[0] === k)[1], cash(st, at(k)), k === 'rev' ? `Thực đạt ${range(same)}` : at('rev') > 0 ? `${pct(at(k) / at('rev'))} doanh thu` : '—', TONE[k])).join('')}</div>
    <div class="g2">${card(title('Doanh thu & Lợi nhuận ròng thực đạt', 'Theo tháng') + legend([['#6366f1', 'Doanh thu'], ['#059669', 'LN ròng']]) + combo(half, { labels: MONTHS, axis: axisTy, label: 'Doanh thu và lợi nhuận ròng thực đạt', bars: [['Doanh thu', '#6366f1', got(t.rev)]], lines: [['LN ròng', '#059669', got(t.net)]] }))}${card(title('Biên lợi nhuận thực đạt', 'Theo tháng') + legend([['#10b981', 'Biên gộp'], ['#2563eb', 'Biên ròng']]) + combo(half, { labels: MONTHS, unit: '%', fit: [0, 100], axis: (v) => `${fmt(v, 0)}%`, label: 'Biên gộp và biên ròng thực đạt', lines: [['Biên gộp', '#10b981', 'gross'], ['Biên ròng', '#2563eb', 'net']].map(([n, c, k]) => [n, c, ALL.map((i) => (same.includes(i) && t.rev[i] > 0 ? (t[k][i] / t.rev[i]) * 100 : null))]) }))}</div>
    <section class="card flush"><div class="bar-head"><h3>📋 Kết quả thực đạt theo tháng</h3></div>${grid(['Chỉ tiêu', ...same.map((i) => MONTHS[i]), 'Lũy kế'], ROWS.map(([k, n]) => [`<b>${n}</b>`, ...same.map((i) => cash(st, t[k][i], false)), `<b>${cash(st, at(k), false)}</b>`]), 'versus', [0])}</section>
    <div class="g3">${ring('rev', part('rev'))}${ring('cogs', part('cogs'))}${ring('opex', opexParts(rows, same))}</div>`;
}
const opexParts = (rows, idx) => Object.values(SUBS).map(([n, ids]) => [n, sum(ids.map((id) => on(rows[id] ?? [], idx)))]).filter((x) => x[1] > 0);
/** The multi-year plan next to this year's plan. */
function dashYears(m, st, w) {
  const Y = longPlan(m, st.x.long), a = Y[0], z = Y.at(-1), n = Y.length - 1, half = w > 760 ? w / 2 - 24 : w, names = Y.map((y) => String(y.year)), grow = (k) => (a[k] > 0 && z[k] > 0 && n ? `${signed(((z[k] / a[k]) ** (1 / n) - 1) * 100)}%/năm` : '—');
  return `${unitBar(st)}<div class="tiles">${['rev', 'gross', 'opex', 'ebit', 'net'].map((k) => tile(`${ROWS.find((r) => r[0] === k)[1]} ${z.year}`, cash(st, z[k]), `${a.year}: <b>${cash(st, a[k])}</b> · ${grow(k)}`, TONE[k] ?? '#0891b2')).join('')}</div>
    <div class="g2">${card(title('Doanh thu & Lợi nhuận ròng', `${a.year}–${z.year}`) + legend([['#6366f1', 'Doanh thu'], ['#059669', 'LN ròng']]) + combo(half, { labels: names, axis: axisTy, label: 'Doanh thu và lợi nhuận ròng nhiều năm', bars: [['Doanh thu', '#6366f1', Y.map((y) => y.rev)]], lines: [['LN ròng', '#059669', Y.map((y) => y.net)]] }))}${card(title('Biên lợi nhuận', `${a.year}–${z.year}`) + legend([['#10b981', 'Biên gộp'], ['#2563eb', 'Biên ròng']]) + combo(half, { labels: names, unit: '%', axis: (v) => `${fmt(v, 0)}%`, label: 'Biên gộp và biên ròng nhiều năm', lines: [['Biên gộp', '#10b981', Y.map((y) => (y.gross / y.rev) * 100)], ['Biên ròng', '#2563eb', Y.map((y) => (y.net / y.rev) * 100)]] }))}</div>
    <section class="card flush"><div class="bar-head"><h3>📅 P&L nhiều năm</h3><small>Năm ${a.year} là kế hoạch đang làm; các năm sau theo mức tăng ở <a href="#/nhieu-nam">Kế hoạch nhiều năm</a></small></div>${grid(['Chỉ tiêu', ...names, 'Tăng bình quân'], ROWS.map(([k, name]) => [`<b>${name}</b>`, ...Y.map((y) => cash(st, y[k], false)), grow(k)]), 'versus', [0])}</section>`;
}
function dashPlan(m, st, w) {
  const B = basis(m, st), { picked, same } = scope(st), a = st.a, live = same.length > 0, half = w > 760 ? w / 2 - 24 : w, aRows = onlyLabel(a.rows, st.ui.label), at = st.ui.label === 'all' ? a.t : totals(aRows), t = B.t;
  const seen = ALL.filter((i) => a.has[i]), later = ALL.filter((i) => !a.has[i]), bt = st.ui.label === 'all' ? B.budget.t : totals(onlyLabel(B.budget.rows, st.ui.label));
  const kpi = (k, name, up) => tile(name, cash(st, on(t[k], picked)), live ? `Thực đạt${same.length < picked.length ? ` ${range(same)}` : ''}: <b>${cash(st, on(at[k], same))}</b>` : 'Chưa có thực đạt', TONE[k], live ? rate(reach(on(at[k], same), on(t[k], same), up)) : '');
  const bare = (v) => cash(st, v, false), per = ` (${{ dong: 'đồng', trieu: 'triệu', ty: 'tỷ' }[st.ui.du]})`;
  const versus = grid(['Chỉ tiêu', `Thực đạt (lũy kế)${per}`, `Ngân sách${per}`, `Dự báo hiện tại${per}`, `Δ vs ngân sách${per}`, '%'], [['rev', 'Doanh thu thuần'], ['gross', 'Lợi nhuận gộp'], ['opex', 'Chi phí HĐ (OPEX)'], ['net', 'Lợi nhuận ròng']].map(([k, name]) => {
    const f = on(at[k], seen) + on(t[k], later), g = sum(bt[k]), d = f - g, cls = Math.abs(d) < 5e-10 ? '' : (k === 'opex' ? d < 0 : d > 0) ? 'good' : 'bad';
    return [`<b>${name}</b>`, seen.length ? bare(on(at[k], seen)) : '—', bare(g), bare(f), `<b class="${cls}">${d > 5e-10 ? '+' : ''}${bare(d)}</b>`, g > 0 ? `<b class="${cls}">${signed((d / g) * 100)}%</b>` : '—'];
  }), 'versus', [0]);
  const got = (v) => v.map((x, i) => (a.has[i] ? x : null)), margin = (x, k) => ALL.map((i) => (x === at && !a.has[i]) || !(x.rev[i] > 0) ? null : (x[k][i] / x.rev[i]) * 100);
  const one = on(t.rev, picked), parts = [['Giá vốn hàng bán', on(t.cogs, picked), '#d97706'], ['Chi phí HĐ (OPEX)', on(t.opex, picked), '#2563eb'], ['Thuế & Tài chính (khác)', on(t.fc, picked) - on(t.fi, picked) - on(t.oth, picked) + on(t.tax, picked), '#94a3b8'], ['Lợi nhuận ròng (EAT)', on(t.net, picked), '#059669']];
  const ring = (g) => {
    const key = `side${g}`, real = st.ui[key] === 'act' && live, src = real ? aRows : B.rows, idx = real ? same : picked, list = g === 'opex' ? opexParts(src, idx) : linesOf(B.rows).filter((l) => l.group === g && src[l.id]).map((l) => [l.name, on(src[l.id], idx)]).filter((x) => x[1] > 0).sort((x, y) => y[1] - x[1]), rest = sum(list.slice(5).map((x) => x[1]));
    return card(head(RINGS[g][0], '', seg(key, [['plan', 'Kế hoạch'], ['act', 'Thực tế']], real ? 'act' : 'plan')) + (list.length ? donut([...list.slice(0, 5).map((x, i) => [...x, RINGS[g][1][i]]), ...(rest ? [['Khác', rest, '#cbd5e1']] : [])], RINGS[g][0]) : '<p class="note">Nhãn đang chọn không có khoản này.</p>'));
  };
  // Company-wide by design: the table compares labels with each other.
  const of = (rows, label, idx) => totals(Object.fromEntries(linesOf(rows).filter((l) => l.label === label && rows[l.id]).map((l) => [l.id, ALL.map((i) => (idx.includes(i) ? rows[l.id][i] ?? 0 : 0))]))), P = LABELS.map((l) => of(m.rows, l, picked)), Q = LABELS.map((l) => of(m.rows, l, same)), R = LABELS.map((l) => of(a.rows, l, same)), all = (list, k) => sum(list.map((x) => sum(x[k])));
  const keys = ['rev', 'cogs', 'gross', 'opex', 'net'], cell = (p, r, tp, tr) => `${cash(st, p)} <em>${tp ? pct(p / tp, 0) : '0%'}</em><small>Thực đạt: ${live ? `${cash(st, r)} ${tr ? pct(r / tr, 0) : '0%'}` : '—'}</small>`, done = (r, p) => (live && p > 0 ? `${rate(reach(r, p))}${bar(r / p, '#0f9f75')}` : '—');
  const labels = [...LABELS.map((l, i) => [`${dot(l)}${l}`, ...keys.map((k) => cell(sum(P[i][k]), sum(R[i][k]), all(P, k), all(R, k))), done(sum(R[i].rev), sum(Q[i].rev))]), { cls: 'sumline', cells: ['<b>TỔNG CỘNG</b>', ...keys.map((k) => cell(all(P, k), all(R, k), all(P, k), all(R, k))), done(all(R, 'rev'), all(Q, 'rev'))] }];
  const share4 = (name, list, k) => card(`<h3>${name}</h3>` + donut(LABELS.map((l, i) => [l.replace('Phụ kiện & Dịch vụ', 'PK & DV'), sum(list[i][k]), LABEL_COLOR[l]]), name));
  return `${contextCard(m, st, B)}${unitBar(st)}${monthBar(st, live && same.length < picked.length ? `% đạt so trên ${range(same)}` : '')}${live ? '' : '<p class="note">Chưa có tháng nào đủ số thực đạt trong kỳ đã chọn. Nhập ở <a href="#/thuc-dat">Thực đạt & Đóng sổ</a>.</p>'}
    <div class="tiles">${kpi('rev', 'Doanh thu', true)}${kpi('cogs', 'Giá vốn (COGS)', false)}${kpi('gross', 'Lợi nhuận gộp', true)}${kpi('opex', 'Chi phí HĐ (OPEX)', false)}${kpi('ebt', 'LN trước thuế', true)}${kpi('net', 'LN ròng', true)}</div>
    <section class="card flush"><div class="bar-head"><h3>📊 Đối chiếu Ngân sách — ${B.budget.parts.map((p) => esc(p.plan.name)).join(' → ')}</h3><small>Thực đạt: lũy kế ${range(seen)} · Ngân sách & Dự báo: cả năm · Δ = Dự báo − Ngân sách</small></div>${versus}</section>
    <div class="g2">${card(title('So sánh Doanh thu & Lợi nhuận ròng', 'Xu hướng Kế hoạch & Thực tế theo tháng (cả năm)') + legend([['#c7d2fe', 'Doanh thu KH'], ['#6366f1', 'Doanh thu TT'], ['#34d399', 'LN ròng KH'], ['#059669', 'LN ròng TT']]) + combo(half, { labels: MONTHS, axis: (v) => (v ? `${fmt(v, v % 1 ? 1 : 0)} tỷ` : '0'), label: 'Doanh thu và lợi nhuận ròng theo tháng', room: 0.56, bars: [['Doanh thu KH', '#c7d2fe', t.rev], ['Doanh thu TT', '#6366f1', got(at.rev)]], lines: [['LN ròng KH', '#34d399', t.net, 1, 1], ['LN ròng TT', '#059669', got(at.net)]] }))}
    ${card(title('Chỉ số Hiệu quả Lợi nhuận (% Biên LN)', 'Xu hướng Kế hoạch & Thực tế theo tháng (cả năm)') + legend([['#10b981', 'Biên gộp KH'], ['#6ee7b7', 'Biên gộp TT'], ['#2563eb', 'Biên ròng KH'], ['#93c5fd', 'Biên ròng TT']]) + (one > 0 ? combo(half, { labels: MONTHS, unit: '%', fit: [0, 100], axis: (v) => `${fmt(v, 0)}%`, label: 'Biên gộp và biên ròng theo tháng', lines: [['Biên gộp KH', '#10b981', margin(t, 'gross'), 0, 1], ['Biên gộp TT', '#6ee7b7', margin(at, 'gross'), 1, 0], ['Biên ròng KH', '#2563eb', margin(t, 'net'), 0, 1], ['Biên ròng TT', '#93c5fd', margin(at, 'net'), 1, 0]] }) : '<p class="note">Nhãn đang chọn không có doanh thu nên không tính được biên lợi nhuận.</p>'))}</div>
    ${card(title('Cơ cấu 1 Đồng Doanh Thu (Kế hoạch lũy kế)', 'Mỗi đồng doanh thu được phân bổ ra sao') + (one > 0 && parts.every((p) => p[1] >= 0) ? `<div class="stack" role="img" aria-label="${parts.map((p) => `${p[0]} ${pct(p[1] / one)}`).join(', ')}">${parts.map(([, v, c]) => `<i style="flex:${v};background:${c}">${v / one > 0.05 ? pct(v / one) : ''}</i>`).join('')}</div>${legend(parts.map(([n, v, c]) => [c, `${n} (${pct(v / one)})`]))}` : `<p class="note">${one > 0 ? 'Kỳ này đang lỗ' : 'Nhãn đang chọn không có doanh thu'} nên không chia được 1 đồng doanh thu.</p>`))}
    <div class="g3">${ring('rev')}${ring('cogs')}${ring('opex')}</div>
    ${card(title('🏷️ Phân Tích Hiệu Quả Theo Nhãn', 'Bảng đối soát hiệu quả & phân bổ tỷ trọng doanh thu, chi phí, lợi nhuận giữa các nhãn (lũy kế tháng đã chọn)') + grid(['Nhãn P&L', 'Doanh thu', 'Giá vốn (COGS)', 'Lợi nhuận gộp', 'Chi phí (OPEX)', 'Lợi nhuận ròng', '% hoàn thành KH'], labels, 'labels', [0]) + '<p class="fine">Mỗi dòng P&L chỉ gắn một nhãn: chi nhánh mang chi phí, nhóm hàng và kênh mang doanh thu. Vì vậy lợi nhuận của một nhãn không phải là lãi thật của riêng nơi đó.</p>')}
    <div class="g4col">${share4('Cơ cấu Doanh thu KH (theo Nhãn)', P, 'rev')}${share4('Cơ cấu Doanh thu TT (theo Nhãn)', R, 'rev')}${share4('Cơ cấu LN ròng KH (theo Nhãn)', P, 'net')}${share4('Cơ cấu LN ròng TT (theo Nhãn)', R, 'net')}</div>
    ${compare(w, st, { key: 'metric', list: FIGURES, plan: (id, idx) => figure(t, id, idx), act: (id, idx) => figure(at, id, idx), has: a.has, show: showFigure, rows: FIGURES.slice(0, 7).map((x) => x[0]) })}`;
}

// ---------- Pop-ups, buttons and Excel ----------
const fromMonth = (key, now, none) => drop(key, [...(none ? [['', none]] : []), ...MONTHS.map((t, i) => [i, `Từ ${t}`])], now, 'Tháng bắt đầu');
const typePick = (now) => drop('f.type', Object.entries(TYPES).filter(([k]) => k !== 'goc').map(([k, [n]]) => [k, n]), now, 'Loại phiên bản');
export const UI = { dv: 'plan', item: 'all', siderev: 'plan', sidecogs: 'plan', sideopex: 'plan' };
export const OPEN = {
  plnew: () => ({ name: '', type: 'sua', from: 'goc', due: '', note: '' }), plsave: () => ({ name: '', type: 'sua', to: 'new', due: '', note: '' }),
  plname: (x, id) => ({ id, name: null }), plfc: () => ({}), fill: (x, ids) => ({ ids: ids.split(','), way: 'scale', v: '', from: '0' }),
};
const planInfo = (d) => `${line('Loại phiên bản', typePick(d.type))}${line('Dự kiến hiệu lực', fromMonth('f.due', d.due, 'Chưa định'))}${line('Ghi chú', input('f.note', d.note, 'Ghi chú', 160))}`;
const WAYS = { scale: ['Tăng / giảm %', '% so với số đang có, ví dụ 5 hoặc -10'], year: ['Chia tổng cho các tháng', 'tỷ đồng, chia theo mùa vụ đang có'], pct: ['Theo % doanh thu', '% doanh thu của từng tháng'], grow: ['Tăng đều mỗi tháng', '% so với tháng liền trước'] };
export const DIALOGS = {
  plnew: (d, m, st) => ({ h: '＋ Tạo kế hoạch mới', body: `${line('Tên kế hoạch *', input('f.name', d.name, 'Tên kế hoạch', 60, 'Ví dụ: Phương án mở thêm kênh Online'))}${line('Lấy số từ', drop('f.from', [['goc', 'Kế hoạch mẫu 2027'], ['now', 'Số đang làm'], ...st.plans.map((p) => [p.id, p.name])], d.from, 'Lấy số từ'))}${planInfo(d)}${unsaved(st) && d.from !== 'now' ? '<p class="alert warn">Số đang làm chưa lưu. Tạo bản mới sẽ thay số đó. Muốn giữ, hãy chọn lấy số từ “Số đang làm”.</p>' : ''}`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.plnew', 'Tạo và mở bảng soạn thảo', 'main')}` }),
  plsave: (d, m, st) => { const cur = planBy(st, st.x.pl.cur), free = cur && cur.id !== 'goc' && !st.approved.some((a) => a.id === cur.id); return { h: '💾 Lưu thành kế hoạch', body: `<p>Doanh thu <b>${fmt(m.rev)} tỷ</b> · lãi ròng <b>${fmt(m.profit, 2)} tỷ</b></p>${free ? line('Lưu vào', drop('f.to', [['new', 'Kế hoạch mới'], ['cur', `Ghi đè “${cur.name}”`]], d.to, 'Lưu vào')) : cur && cur.id !== 'goc' ? `<p class="fine">“${esc(cur.name)}” đã được duyệt nên không ghi đè được.</p>` : ''}${d.to === 'cur' && free ? '' : `${line('Tên kế hoạch', input('f.name', d.name, 'Tên kế hoạch', 60, `Phương án ${fmt(m.rev)} tỷ`))}${planInfo(d)}`}`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.plsave', 'Lưu', 'main')}` }; },
  plname: (d, m, st) => ({ h: '✎ Đổi tên kế hoạch', body: line('Tên kế hoạch *', input('f.name', d.name ?? planBy(st, d.id)?.name, 'Tên kế hoạch', 60)), foot: `${btn('dlg.close', 'Hủy')}${btn('do.plname', 'Lưu tên', 'main')}` }),
  plfc: (d, m, st) => { const sent = sentState(st), ok = st.x.sup.fcs.filter((f) => f.lock && f.span !== 'past'); return { h: '📈 Lấy doanh thu từ Dự báo bán', body: sent ? `<p>P&L đang lấy số từ dự báo <b>“${esc(sent.name)}”</b>. Muốn đổi bản khác, hãy hoàn tác bản đó trước.</p>` : ok.length ? `<p>Chọn một dự báo đã chốt. Bạn sẽ xem trước số tiền rồi mới chuyển.</p><ul class="pick-list">${ok.map((f) => `<li><b>${esc(f.name)}</b>${btn(`dlg.ssend.${f.id}`, 'Xem trước →', 'tiny main')}</li>`).join('')}</ul>` : '<p>Chưa có dự báo bán nào đã chốt. Hãy chốt một bản ở Kế hoạch Bán & Cung ứng trước.</p>', foot: `${btn('dlg.close', 'Đóng')}<a class="btn" href="#/cung-ung/1">Mở Dự báo bán →</a>` }; },
  fill: (d) => ({ h: d.ids.length > 1 ? `⚙️ Điền nhanh ${d.ids.length} dòng` : `⚙️ Điền nhanh: ${lineOf(d.ids[0]).name}`, body: `${d.ids.length > 1 ? `<p class="fine">${d.ids.map((id) => lineOf(id).name).join(' · ')}</p>` : ''}${line('Cách điền', drop('f.way', Object.entries(WAYS).map(([k, x]) => [k, x[0]]), d.way, 'Cách điền'))}${line('Giá trị', input('f.v', d.v, 'Giá trị', 20), WAYS[d.way][1])}${line('Bắt đầu', fromMonth('f.from', d.from))}<p class="fine">Các tháng trước tháng bắt đầu giữ nguyên.</p>`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.fill', 'Điền', 'main')}` }),
};
/** Twelve new numbers for one line; null when the value makes no sense. */
export function fillLine(row, revenue, way, v, from) {
  const idx = ALL.slice(from), old = on(row, idx);
  if (way === 'scale') return v < -100 ? null : row.map((x, i) => (i < from ? x : x * (1 + v / 100)));
  if (way === 'year') return v < 0 ? null : row.map((x, i) => (i < from ? x : old > 0 ? (x / old) * v : v / idx.length));
  if (way === 'pct') return v < 0 ? null : row.map((x, i) => (i < from ? x : (revenue[i] * v) / 100));
  if (v <= -100) return null;
  const out = [...row]; for (const i of idx) if (i) out[i] = i === from ? out[i] : out[i - 1] * (1 + v / 100); return out;
}
const add = (ctx, plan, d) => { const { state, nextId, stamp } = ctx; const p = { ...plan, id: nextId('p', state.plans), name: d.name, at: stamp(), type: d.type, note: d.note, due: d.due === '' ? null : Number(d.due), src: d.src ?? 'Dự báo P&L' }; state.plans.push(p); return p; };
const FULL = 'Đã có 20 bản. Hãy xóa bớt trước khi lưu thêm.', outOf = `Doanh thu cả năm phải từ ${LIMITS.rev[0]} đến ${LIMITS.rev[1]} tỷ, nên chưa đổi gì.`;
export const only = (p) => Object.fromEntries(PART.map((k) => [k, p[k]]));
export const ACTIONS = {
  plnew(x, _, ctx) { const { ui, state, planOf, change, open } = ctx, d = ui.dlg, name = d.name.trim(); if (!name) { d.err = 'Hãy đặt tên cho kế hoạch.'; return; } if (state.plans.length >= 20) { d.err = FULL; return; }
    const p = add(ctx, structuredClone(d.from === 'now' ? planOf(state) : only(planBy(state, d.from))), { ...d, name }); x.pl.cur = p.id; ui.dlg = null; change(only(p)); open('#/1/3'); return `Đã tạo “${name}”. Bạn đang soạn trên bản này.`; },
  plsave(x, _, ctx) { const { ui, state, m, planOf } = ctx, d = ui.dlg, cur = state.plans.find((p) => p.id === x.pl.cur);
    if (d.to === 'cur' && cur && !state.approved.some((a) => a.id === cur.id)) { Object.assign(cur, structuredClone(planOf(state)), { at: ctx.stamp() }); ui.dlg = null; return `Đã ghi đè “${cur.name}”.`; }
    if (state.plans.length >= 20) { d.err = FULL; return; }
    const p = add(ctx, structuredClone(planOf(state)), { ...d, name: d.name.trim() || `Phương án ${fmt(m.rev)} tỷ` }); x.pl.cur = p.id; ui.dlg = null; return `Đã lưu “${p.name}”. Xem ở Danh sách kế hoạch.`; },
  pledit(x, id, { state, sure, change, open }) { const p = planBy(state, id); if (!sameNumbers(state, p) && unsaved(state) && !sure(`open${id}`)) return 'Số đang làm chưa lưu. Bấm lần nữa để bỏ và mở bản này.'; x.pl.cur = id; change(structuredClone(only(p))); open('#/1/3'); return `Đang soạn “${p.name}”.`; },
  plcopy(x, id, ctx) { if (ctx.state.plans.length >= 20) return FULL; const p = planBy(ctx.state, id), c = add(ctx, structuredClone(only(p)), { name: `${p.name} (bản sao)`.slice(0, 60), type: typeOf(p) === 'goc' ? 'sua' : typeOf(p), note: p.note ?? '', due: p.due ?? '', src: p.src }); return `Đã nhân bản thành “${c.name}”.`; },
  plname(x, _, { ui, state }) { const d = ui.dlg, p = state.plans.find((q) => q.id === d.id), name = (d.name ?? p.name).trim(); if (!name) { d.err = 'Tên không được để trống.'; return; } p.name = name; ui.dlg = null; return 'Đã đổi tên.'; },
  plok(x, id, { ui, state, stamp }) { const p = planBy(state, id), from = Number(ui[`apf_${id}`] ?? p.due ?? 0), next = approve(state.approved, id, from, stamp()); if (!next) return 'Duyệt như vậy thì đầu năm không còn ngân sách. Hãy duyệt một bản từ T1 trước.'; state.approved = next; state.trail.push({ at: stamp(), text: `${TYPES[typeOf(p)][1]} duyệt “${p.name}”, hiệu lực từ ${MONTHS[from]}`.slice(0, 200) }); return `Đã duyệt “${p.name}” từ ${MONTHS[from]}.`; },
  plbase(x, id, { state }) { x.pl.base = id; return `“${planBy(state, id).name}” là ngân sách gốc. Nút xóa số sẽ đưa bảng về bản này.`; },
  plshut(x, a, { state, st, ui, sure }) {
    const i = Number(a);
    if (i < state.closed) { if (state.closed - i > 1 && !sure(`shut${i}`)) return `Mở lại ${MONTHS[i]} sẽ mở cả các tháng sau, đến ${MONTHS[state.closed - 1]}. Bấm lần nữa để mở.`; state.closed = i; return `Đã mở lại từ ${MONTHS[i]}.`; }
    const gap = ALL.find((k) => k >= state.closed && k <= i && !st.a.has[k]); if (gap !== undefined) return `${MONTHS[gap]} còn thiếu ${LINES.filter((l) => st.a.rows[l.id][gap] === null).length} dòng nên chưa đóng sổ được.`;
    state.closed = i + 1; return `Đã đóng sổ đến ${MONTHS[i]}.`;
  },
  pldrop(x, _, { ui, state, sure }) { if (!sure('pldrop')) return; const gone = state.plans.filter((p) => ui.pick.plan?.[p.id] && !state.approved.some((a) => a.id === p.id)); state.plans = state.plans.filter((p) => !gone.includes(p)); ui.pick.plan = {}; return `Đã xóa ${gone.length} kế hoạch.`; },
  plreset(x, _, { state, sure, change }) { const p = baseOf(state); if (!sure('plreset')) return `Số Kế hoạch trên bảng sẽ về ngân sách gốc “${p.name}”. Các bản đã lưu và Thực đạt giữ nguyên. Bấm lần nữa để làm.`; x.pl.cur = p.id; change(structuredClone(only(p))); return `Đã về số của “${p.name}”.`; },
  fill(x, _, { ui, state, m, change }) { const d = ui.dlg, v = parseNum(String(d.v).replace('%', '')); if (v === null || Math.abs(v) > 1e4) { d.err = 'Hãy nhập một số, ví dụ 5 hoặc -10.'; return; }
    const lists = Object.fromEntries(d.ids.map((id) => [id, fillLine(m.rows[id], m.t.rev, d.way, d.way === 'year' ? v / d.ids.length : v, Number(d.from))])); if (Object.values(lists).some((l) => !l)) { d.err = 'Giá trị này làm số tiền âm.'; return; }
    const next = editMany(state, lists); if (!next) { d.err = outOf; return; } ui.dlg = null; change(next); return `Đã điền ${d.ids.length} dòng.`; },
};
// ---------- What this file saves: notes, limits per label, the warning level and which plan is being edited ----------
export const SAMPLE = { pl: () => ({ note: '', cur: 'goc', warn: 90, cap: LABELS.map(() => null), tax: 20, pct: {}, rows: [], cat: noCats(), base: 'goc', goc: null }) }; // goc: project numbers written into the sample plan, which is otherwise fixed
export const READ = { pl: (o) => ({ note: typeof o?.note === 'string' ? o.note.slice(0, 160) : '', cur: /^(goc|p\d+)$/.test(o?.cur) ? o.cur : 'goc', warn: o?.warn >= 50 && o.warn <= 100 ? o.warn : 90, cap: LABELS.map((_, i) => (Number.isFinite(o?.cap?.[i]) && o.cap[i] >= 0 && o.cap[i] <= 1000 ? o.cap[i] : null)), tax: o?.tax >= 0 && o.tax <= 50 ? o.tax : 20, pct: readPct(o?.pct), rows: readAnalysis(o?.rows), cat: readCats(o?.cat), base: /^(goc|p\d+)$/.test(o?.base) ? o.base : 'goc', goc: ['rev', 'cost'].every((k) => Array.isArray(o?.goc?.[k]) && o.goc[k].length === 12 && o.goc[k].every(Number.isFinite)) ? { rev: o.goc.rev, cost: o.goc.cost } : null }) };
export const RANGE = { pl: ([, b]) => (b === 'warn' ? [50, 100] : b === 'tax' ? [0, 50] : [0, 1000]) };
export const EMPTY = { pl: ([, b]) => b === 'cap' };

const plan = 'Lập kế hoạch';
export const EXTRA = {
  '1/3': { eyebrow: plan, h1: 'Dự báo P&L 2027', labels: true, views: true, sub: 'Bấm vào ô số để sửa — Kế hoạch ở trên, <span class="good">Thực đạt</span> ở dưới. Rê chuột lên tiêu đề nhóm để <b>＋ Thêm dòng</b>, lên một dòng để mở <b>⋯</b> (đổi tên · chuyển nhóm · ẩn · gộp · xóa); đầy đủ hơn ở <b>⚙ Quản lý danh mục</b>.', view: plan12 },
  '1/4': { eyebrow: plan, h1: 'Dự báo P&L 2027', sub: '<b>Tạo/Sửa</b> kế hoạch (mở bảng soạn thảo) và <b>Phê duyệt</b> (chọn hiệu lực từ tháng) để đưa vào đo lường — tất cả ở đây.', view: planList },
  '3/1': { eyebrow: 'Thực hiện & kiểm soát', h1: 'Định mức Chi phí & Ngân sách', labels: true, sub: 'Kiểm soát tiêu hao ngân sách chi phí · Kế hoạch (định mức) vs Thực tế (từ P&L).', view: control },
};
export const MODULES = {
  'thuc-dat': { menu: 'Thực đạt & Đóng sổ', h1: 'Thực đạt & Đóng sổ 2027', icon: '📥', color: '#4f46e5', labels: true, tabs: ['📥 Thực đạt P&L', '📦 Thực tế bán'], eyebrow: 'Thực hiện & kiểm soát', h: 'Thực đạt & Đóng sổ 2027', sub: 'Nhập số <span class="good">Thực đạt</span> theo tháng — <b>độc lập</b> với kế hoạch/kịch bản (một nguồn dùng chung). <b>Đóng sổ</b> từng tháng để chốt số; tháng đã đóng sổ sẽ khóa 🔒 chỉ đọc.', view: (m, st, tab) => (tab ? unitsSold : realSheet)(m, st) },
  dashboard: { menu: 'Dashboard P&L', h1: 'Dashboard P&L 2027', icon: '📊', color: '#4f46e5', labels: true, tabs: [], eyebrow: 'Phân tích', h: 'Dashboard P&L 2027', sub: 'Tổng quan Kế hoạch vs Thực hiện · lũy kế theo tháng (từ chính dữ liệu P&L).', view: dashboard },
};
export { typedCell } from './sheet.js';
/** A fresh start has one draft waiting for approval. */
export const samplePlans = () => [{ ...structuredClone(only(start())), id: 'p2', name: 'Ngân sách gốc 2027', at: '15/12/2026 10:32', type: 'sua', note: '', src: 'Dự báo P&L' }, { ...structuredClone(only(start())), rev: 214, id: 'p1', name: 'Bản điều chỉnh Q2', at: '05/04/2027 10:32', type: 'sua', note: '', src: 'Dự báo P&L' }];
