// P&L pages: the plan list with approvals, the 12-month sheet, actuals, budget control and the dashboard.
import { LINES, GROUPS, TOTALS, start, compute, totals, linesOf, editMany, LIMITS, parseNum } from './model.js';
import { fmt, MONTHS, combo, donut } from './charts.js';
import { pct, signed, sum, card, title, legend, tile, alertBox, bar, seg, esc, btn, tools, drop, check, upload, head, line, input, field, grid, money, share } from './ui.js';
import { sentState } from './supply.js';
import { ALL, LABEL_COLOR, on, range, dong, reach, rate, budget, budgetParts, approve, onlyLabel, basis, contextCard, monthBar, scope, compare } from './common.js';

const LABELS = Object.keys(LABEL_COLOR), ICON = { rev: '📈', cogs: '📦', opex: '🏢', fi: '💰', fc: '🏦' }, HEAD = { rev: 'DOANH THU', cogs: 'GIÁ VỐN HÀNG BÁN (COGS)', opex: 'CHI PHÍ HOẠT ĐỘNG (OPEX)', fi: 'THU NHẬP TÀI CHÍNH', fc: 'CHI PHÍ TÀI CHÍNH' };
const dot = (label) => `<i class="dot" style="background:${LABEL_COLOR[label] ?? '#94a3b8'}"></i>`;
const lineOf = (id) => LINES.find((l) => l.id === id);
/** Version types; each one is approved at its own level. */
export const TYPES = { goc: ['🔒 Ngân sách gốc', 'Hội đồng quản trị'], sua: ['✎ Bản sửa đổi', 'Tổng giám đốc'], du: ['🔮 Dự báo', 'Giám đốc tài chính'], uoc: ['📐 Ước thực hiện', 'Kế toán trưởng'] };
const typeOf = (p) => (p.id === 'goc' ? 'goc' : TYPES[p.type] ? p.type : 'sua');
const planBy = (st, id) => (id === 'goc' ? { id: 'goc', name: 'Kế hoạch gốc 2027', ...start() } : st.plans.find((p) => p.id === id));
const PART = ['rev', 'caps', 'rw', 'cx', 'feed'], sameNumbers = (a, b) => PART.every((k) => JSON.stringify(a[k] ?? null) === JSON.stringify(b[k] ?? null));
/** True when the numbers on screen are kept in no plan, so opening another one would lose them. */
export const unsaved = (st) => !sameNumbers(st, start()) && !st.plans.some((p) => sameNumbers(st, p));

// ---------- Plan list ----------
function planList(m, st) {
  const off = st.locked, mine = st.plans.filter((p) => !st.approved.some((a) => a.id === p.id)), pick = st.ui.pick.plan ?? {}, picked = mine.filter((p) => pick[p.id]), parts = budgetParts(st);
  const rows = [planBy(st, 'goc'), ...st.plans].map((p) => {
    const own = p.id !== 'goc', ok = st.approved.some((a) => a.id === p.id), spans = parts.filter((x) => x.plan.id === p.id), t = typeOf(p), note = own ? p.note : st.x.pl.note;
    return { cls: ok ? 'ok' : '', cells: [
      ok || !own ? '<span title="Bản này không xóa được">🔒</span>' : check(`pick.plan.${p.id}`, pick[p.id], `Chọn ${p.name}`, off),
      `<button type="button" class="link plan-name" data-k="do.pledit.${p.id}" ${off ? 'disabled' : ''}>${st.ui.del === `open${p.id}` ? 'Bấm lần nữa để bỏ số chưa lưu và mở' : esc(p.name)}</button><span class="tag-type ${t}">${TYPES[t][0]}</span>`,
      esc(p.at || 'Có sẵn'), `<b class="src">${esc(p.src || 'Dự báo P&L')}</b>`, Number.isInteger(p.due) ? `Từ ${MONTHS[p.due]}` : '—',
      ok ? `<b class="good">✅ Đã duyệt · ${spans.map((x) => `${MONTHS[x.from]}–${MONTHS[x.to]}`).join(', ') || 'chưa dùng'}</b> ${btn(`plan.unok.${p.id}`, 'Gỡ', 'tiny', off)}` : btn(`dlg.plok.${p.id}`, 'Phê duyệt…', 'tiny', off),
      own ? input(`pnote.${p.id}`, p.note, `Ghi chú của ${esc(p.name)}`, 160, '＋ Thêm ghi chú…') : input('t.pl-note', note, 'Ghi chú của kế hoạch gốc', 160, '＋ Thêm ghi chú…'),
      `<span class="acts">${btn(`do.pledit.${p.id}`, '✎ Sửa', 'main tiny', off)}${btn(`dlg.plname.${p.id}`, '✎ Tên', 'tiny', off || !own)}<button type="button" class="btn tiny" data-k="do.plcopy.${p.id}" aria-label="Nhân bản ${esc(p.name)}" title="Nhân bản" ${off ? 'disabled' : ''}>⧉</button><button type="button" class="btn tiny danger" data-k="plan.del.${p.id}" aria-label="Xóa ${esc(p.name)}" title="Xóa" ${off || ok || !own ? 'disabled' : ''}>${st.ui.del === p.id ? 'Xóa?' : '🗑'}</button></span>`] };
  });
  return `${tools(btn('dlg.plnew', '＋ Tạo kế hoạch mới', 'main', off) + (picked.length ? btn('do.pldrop', st.ui.del === 'pldrop' ? 'Bấm lần nữa để xóa' : `🗑 Xóa ${picked.length} bản đã chọn`, 'danger', off) : ''), btn('do.plreset', st.ui.del === 'plreset' ? 'Bấm lần nữa để bỏ số đang làm' : '⌫ Bỏ số đang làm', 'danger', off || sameNumbers(st, start())))}
    <section class="card flush">${grid([mine.length ? check(`pick.plan.${mine.map((p) => p.id).join(',')}`, mine.every((p) => pick[p.id]), 'Chọn tất cả', off) : '', 'Tên kế hoạch', 'Tạo lúc', 'Nguồn', 'Dự kiến hiệu lực', 'Phê duyệt / hiệu lực', 'Ghi chú', 'Thao tác'], rows, 'plan-list', [0, 1, 2, 3, 4, 5, 6])}</section>
    <p class="hint">💡 <b>Bấm vào tên</b> để mở bảng soạn thảo. <b>Phê duyệt</b> đưa kế hoạch vào đo lường từ tháng đã chọn; các tháng trước giữ bản cũ. Kế hoạch đã duyệt không ghi đè và không xóa được, phải Gỡ trước.${unsaved(st) ? ` <b class="warn-text">Số đang làm (doanh thu ${fmt(m.rev)} tỷ) chưa lưu thành kế hoạch nào.</b>` : ''}</p>
    <details class="card trail"><summary>🧾 Nhật ký phê duyệt (${st.trail.length})</summary>${st.trail.length ? `<ul>${st.trail.slice().reverse().map((t) => `<li><time>${esc(t.at)}</time>${esc(t.text)}</li>`).join('')}</ul>` : '<p class="note">Chưa có lần phê duyệt nào trên trình duyệt này. Kế hoạch gốc được duyệt sẵn cho cả năm.</p>'}</details>`;
}

// ---------- 12-month sheet, for the plan and for actuals ----------
const SPLIT = { m: ALL.map((i) => [i]), q: [0, 1, 2, 3].map((q) => ALL.slice(q * 3, q * 3 + 3)), y: [ALL] };
function sheet(m, st, mode) {
  const a = st.a, real = mode === 'real', view = real ? 'both' : st.ui.view, by = SPLIT[st.ui.grain] ? st.ui.grain : 'm', cols = SPLIT[by], months = by === 'm', b = budget(st), live = basis(m, { ...st, ui: { ...st.ui, ctx: 'now' } }).live, only = st.ui.label;
  const up = (g) => g === 'rev' || g === 'fi' || !GROUPS[g], good = (g, d) => (up(g) ? d >= -5e-10 : d <= 5e-10), lines = linesOf(m.rows).filter((l) => only === 'all' || l.label === only), pick = st.ui.pick.line ?? {};
  const rows = onlyLabel(m.rows, only), t = only === 'all' ? m.t : totals(rows), at = only === 'all' ? a.t : totals(onlyLabel(a.rows, only));
  const actual = (l, idx) => { const got = idx.filter((i) => (a.rows[l.id]?.[i] ?? null) !== null); return got.length === idx.length || (idx.length > 1 && got.length) ? [on(a.rows[l.id], got), got] : [null, got]; };
  const pill = (v, plan, g) => `<span class="real ${v === null ? '' : good(g, v - plan) ? 'ok' : 'bad'}">${v === null ? '＋' : `<i>＋</i> ${dong(v)}`}</span>`;
  const cell = (l, idx) => {
    const p = on(m.rows[l.id], idx), [v, got] = l.feed ? [null, []] : actual(l, idx), same = on(m.rows[l.id], got), i = idx[0];
    if (view === 'diff') return v === null ? '—' : `<b class="${good(l.group, v - same) ? 'good' : 'bad'}">${signed(Math.round((v - same) * 1e9), 0)} đ</b>`;
    const box = (key, x, cls, name, off) => `<input class="${cls}" type="text" inputmode="decimal" data-k="${key}.${l.id}.${i}" value="${x === null ? '' : dong(x)}" placeholder="＋" aria-label="${name} ${l.name}, tháng ${i + 1}" ${off ? 'disabled' : ''}>`;
    const plan = real || !months || l.feed ? `<b class="p">${dong(p)}</b>` : box('pl', p, 'p', 'Kế hoạch', st.locked);
    if (view === 'plan' || l.feed) return plan;
    return plan + (months ? box('real', v, `real ${v === null ? '' : good(l.group, v - p) ? 'ok' : 'bad'}`, 'Thực đạt', st.locked || i < st.closed) : pill(v, same, l.group));
  };
  const all = [...cols, ...(by === 'y' ? [] : [ALL])], total = (key, idx) => {
    const got = idx.filter((i) => a.has[i]), v = got.length ? on(at[key], got) : null;
    if (view === 'diff') return v === null ? '—' : `<b class="${good(key, v - on(t[key], got)) ? 'good' : 'bad'}">${signed(Math.round((v - on(t[key], got)) * 1e9), 0)} đ</b>`;
    return `<b>${dong(on(t[key], idx))}</b>${view === 'both' ? `<small>TĐ ${v === null ? '—' : dong(v)}</small>` : ''}`;
  };
  const tr = (cls, first, cells) => `<tr class="${cls}"><th scope="row">${first}</th>${cells.map((c, i) => `<td class="${i === cells.length - 1 && by !== 'y' ? 'year' : ''}">${c}</td>`).join('')}</tr>`;
  const sumRow = (key, cls) => tr(`sum ${cls}`, (key === 'cogs' ? 'Tổng giá vốn hàng bán (COGS)' : key === 'opex' ? 'Tổng chi phí hoạt động (OPEX)' : TOTALS[key]).toUpperCase(), all.map((idx) => total(key, idx)));
  const sent = real ? null : sentState(st);
  const group = (g) => { const ls = lines.filter((l) => l.group === g); return !ls.length ? '' : `<tr class="group ${g}"><th scope="row">${ICON[g]} ${HEAD[g]}</th><td colspan="${all.length}"></td></tr>` + ls.map((l) => tr('', `<div class="ln">${real || l.feed ? '' : check(`pick.line.${l.id}`, pick[l.id], `Chọn dòng ${l.name}`, st.locked)}<b>${l.name}</b></div><p class="meta"><span>${dot(l.label)}${l.label.replace(' (Global)', '')}</span>${sent?.line === l.id ? `<a class="link-tag" href="#/cung-ung/1" title="T10–T12 lấy từ dự báo “${esc(sent.name)}” ở Bán & Cung ứng">🔗 Dự báo bán${sent.stale || sent.moved ? ' · đã lệch' : ''}</a>` : ''}${l.feed ? '<span class="link-tag" title="Số do mô-đun Dự án kết chuyển, không sửa tay được">🔗 Kết chuyển · 🔒</span>' : `${g === 'rev' ? '' : `<span class="${l.vary ? 'vary' : 'fixed'}" title="${l.vary ? 'Biến đổi: tăng giảm theo doanh thu' : 'Cố định: không đổi khi đích doanh thu đổi'}">${l.vary ? 'BĐ' : 'CĐ'}</span>`}${real ? '' : `<button type="button" class="gearlet" data-k="dlg.fill.${l.id}" aria-label="Điền nhanh ${l.name}" title="Điền nhanh cả năm" ${st.locked ? 'disabled' : ''}>⚙️</button>`}`}</p>`, all.map((idx, i) => (i === all.length - 1 && by !== 'y' ? `<b class="p">${view === 'diff' ? cell(l, ALL) : dong(on(m.rows[l.id], ALL))}</b>${view === 'both' && !l.feed ? pill(actual(l, ALL)[0], on(m.rows[l.id], actual(l, ALL)[1]), g) : ''}` : cell(l, idx))))).join(''); };
  const names = by === 'y' ? ['Cả năm'] : [...cols.map((_, i) => (by === 'q' ? `Quý ${i + 1}` : `${real && i < st.closed ? '🔒 ' : ''}Tháng ${i + 1}`)), 'Cả năm'];
  const band = (live ? b.parts.map((p) => [p.plan.name, p.from, p.to]) : [['Kế hoạch đang làm', 0, 11]]), per = 12 / cols.length, editable = lines.filter((l) => !l.feed);
  const bands = months ? band.map(([name, f, to], i) => `<td colspan="${to - f + 1 + (i === band.length - 1 ? 1 : 0)}"><p><b>${esc(name)}</b><small>T${f + 1}–T${to + 1}</small></p></td>`).join('') : `<td colspan="${all.length}"><p><b>${band.map((x) => esc(x[0])).join(' → ')}</b><small>T1–T12${per > 1 ? ` · cộng theo ${by === 'q' ? 'quý' : 'năm'}` : ''}</small></p></td>`;
  return `<div class="scroll pnl ${by}" tabindex="0" role="region" aria-label="Bảng lãi lỗ, đơn vị đồng"><table><thead><tr class="band"><th scope="row">${live ? '📋 Ngân sách hiện hành' : '✎ Kế hoạch đang làm'}</th>${bands}</tr><tr><th scope="col">${real ? '' : check(`pick.line.${editable.map((l) => l.id).join(',')}`, editable.length && editable.every((l) => pick[l.id]), 'Chọn mọi dòng', st.locked)}Danh mục</th>${names.map((n) => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${group('rev')}${sumRow('rev', 'rev')}${group('cogs')}${sumRow('cogs', 'cogs')}${sumRow('gross', 'profit')}${group('opex')}${sumRow('opex', 'opex')}${sumRow('ebit', 'profit')}${group('fi')}${group('fc')}${sumRow('ebt', 'profit')}${sumRow('tax', 'taxes')}${sumRow('net', 'net')}</tbody></table></div>`;
}
const grain = (st) => seg('grain', [['m', 'Tháng'], ['q', 'Quý'], ['y', 'Năm']], st.ui.grain);
function plan12(m, st) {
  const off = st.locked, edited = st.rw || Object.keys(st.cx).length, picked = LINES.filter((l) => st.ui.pick.line?.[l.id]), cur = planBy(st, st.x.pl.cur);
  return `<p class="back"><a class="btn" href="#/1/4" data-k="back">← Danh sách kế hoạch</a>${cur && !sameNumbers(st, cur) ? `<span class="warn-text">Đã đổi so với “${esc(cur.name)}”, chưa lưu.</span>` : ''}</p>
    ${tools(btn('dlg.plsave', '💾 Lưu thành kế hoạch', 'main', off) + '<i class="sep"></i>' + upload('pnl', '↓ Nhập Excel', off) + btn('xls.pnl.blank', '⧉ Excel mẫu', 'blue') + btn('xls.pnl', '↑ Xuất Excel') + btn('plan.clean', '⌫ Bỏ các ô đã sửa', 'danger', off || !edited) + (picked.length ? btn(`dlg.fill.${picked.map((l) => l.id).join(',')}`, `⚙️ Điền nhanh ${picked.length} dòng`, '', off) : ''), grain(st))}
    <section class="card flush">${sheet(m, st, 'plan')}</section>
    <p class="fine">Gõ đủ số đồng, hoặc gõ tắt: 350 tr, 3,5 tỷ. BĐ: chi phí biến đổi, tăng giảm theo doanh thu. CĐ: chi phí cố định. Viền xanh: thực đạt tốt hơn kế hoạch; viền đỏ: kém hơn.${m.t.tax.some((x) => x < 0) ? ' Tháng lỗ có thuế âm: khoản này được bù vào tháng có lãi.' : ''}</p>`;
}

// ---------- Actuals and month closing ----------
function realSheet(m, st) {
  const n = st.a.has.filter(Boolean).length, off = st.locked;
  return `${tools(upload('real', '↓ Nhập Excel', off) + btn('xls.real.blank', '⧉ Excel mẫu', 'blue') + btn('xls.real', '↑ Xuất Excel') + btn('real.sample', st.ui.del === 'sample' ? 'Bấm lần nữa để thay bằng số mẫu' : 'Nạp số mẫu T1–T9', '', off) + btn('real.clear', st.ui.del === 'real' ? 'Bấm lần nữa để xóa hết' : '⌫ Xóa hết thực đạt', 'danger', off || !Object.values(st.real).flat().some((v) => v !== null)), `<span class="fine">Đủ số ${n}/12 tháng · đã đóng sổ ${st.closed} tháng</span>${grain(st)}`)}
    <section class="card flush">${sheet(m, st, 'real')}</section><p class="fine">Kế hoạch ở trên, ô nhập thực đạt ở dưới. Tháng có 🔒 đã đóng sổ nên không sửa được. Số có sẵn là số mẫu, bằng 92–108% kế hoạch gốc.</p>`;
}
function closing(m, st) {
  const a = st.a, next = st.closed, filled = (i) => LINES.filter((l) => a.rows[l.id][i] !== null).length;
  const months = ALL.map((i) => {
    const shut = i < st.closed, r = a.has[i] ? reach(a.t.rev[i], m.t.rev[i]) : null;
    return `<li class="${shut ? 'ok' : a.has[i] ? 'tight' : 'idle'}"><b>${MONTHS[i]}</b><span>${a.has[i] ? money(a.t.net[i]) : '—'}</span><small>${shut ? '🔒 Đã đóng' : a.has[i] ? 'Đủ số' : filled(i) ? `Thiếu ${LINES.length - filled(i)} dòng` : 'Chưa nhập'}</small><small>${r === null ? '&nbsp;' : `DT ${share(r)}`}</small></li>`;
  }).join('');
  const last = st.closed - 1;
  return `<div class="tiles">${tile('Đã đóng sổ', `${st.closed}/12 tháng`, st.closed ? `Gần nhất: ${MONTHS[last]}` : 'Chưa đóng tháng nào', '#0f9f75')}${tile('Chờ đóng sổ', `${a.has.filter((h, i) => h && i >= st.closed).length} tháng`, 'Đã đủ số, chưa khóa', '#b45309')}${tile('Lãi ròng đã ghi nhận', dong(on(a.t.net, ALL.filter((i) => a.has[i]))), `Cộng ${a.has.filter(Boolean).length} tháng đủ số`, '#4f46e5')}</div>
    ${card(title('🔒 Đóng sổ theo tháng', 'Đóng lần lượt từng tháng. Sau khi đóng, số thực đạt của tháng đó không sửa được.') + `<ol class="months">${months}</ol><p class="row-actions"><button type="button" class="btn main" data-k="close.next" ${next < 12 && a.has[next] && !st.locked ? '' : 'disabled'}>${next < 12 ? `🔒 Đóng sổ ${MONTHS[next]}` : 'Đã đóng cả năm'}</button><button type="button" class="btn" data-k="close.undo" ${st.closed && !st.locked ? '' : 'disabled'}>${st.closed ? `🔓 Mở lại ${MONTHS[last]}` : 'Chưa có gì để mở'}</button>${next < 12 && !a.has[next] ? `<small>${MONTHS[next]} còn thiếu ${LINES.length - filled(next)} dòng nên chưa đóng được.</small>` : ''}</p><small>Số dưới tên tháng là lãi ròng thực đạt. DT = % doanh thu so với kế hoạch.</small>`)}`;
}

// ---------- Budget control ----------
const COST = { cogs: ['Giá vốn hàng bán', '#f97316'], opex: ['Chi phí hoạt động', '#2563eb'], fc: ['Chi phí tài chính', '#7c3aed'], tax: ['Thuế TNDN', '#0f766e'] };
/** Yearly limit per label: the planned cost, or the limit typed by hand, against what is spent and what is still planned. */
export function limits(m, st) {
  const costs = linesOf(m.rows).filter((l) => ['cogs', 'opex', 'fc'].includes(l.group)), seen = ALL.filter((i) => st.a.has[i]), later = ALL.filter((i) => !st.a.has[i]);
  return LABELS.map((label, i) => {
    const ls = costs.filter((l) => l.label === label), plan = sum(ls.map((l) => sum(m.rows[l.id]))), spent = sum(ls.map((l) => on(st.a.rows[l.id] ?? [], seen))), cap = st.x.pl.cap[i] ?? plan, end = spent + sum(ls.map((l) => on(m.rows[l.id], later)));
    return { label, i, plan, cap, spent, end, used: cap > 0 ? spent / cap : null, kind: !(cap > 0) ? '' : spent > cap * 1.0005 ? 'bad' : end > cap * 1.0005 ? 'warn' : 'ok' };
  }).filter((r) => r.plan > 0 || r.spent > 0);
}
function control(m, st, tab, w) {
  const b = basis(m, st), { picked, same } = scope(st), idx = same.length ? same : picked, live = same.length > 0, one = st.ui.label !== 'all', grp = COST[st.ui.grp] ? st.ui.grp : 'all', warn = st.x.pl.warn / 100;
  const items = [...linesOf(b.rows).filter((l) => COST[l.group] && (!one || l.label === st.ui.label)), ...(one ? [] : [{ id: 'tax', name: 'Thuế TNDN', group: 'tax', label: '—' }])], pool = items.filter((l) => grp === 'all' || l.group === grp), item = pool.some((l) => l.id === st.ui.item) ? st.ui.item : 'all', use = pool.filter((l) => item === 'all' || l.id === item);
  const planRow = (l) => (l.id === 'tax' ? b.t.tax : b.rows[l.id]), realRow = (l) => (l.id === 'tax' ? st.a.t.tax : st.a.rows[l.id] ?? []), P = (l) => on(planRow(l), idx), A = (l) => on(realRow(l), idx);
  const plan = sum(use.map(P)), act = sum(use.map(A)), ranked = use.map(live ? A : P).sort((x, y) => y - x), all = sum(ranked), short = (x) => (Math.abs(x) >= 0.9995 ? `${fmt(x)} tỷ` : `${fmt(x * 1000, 0)} triệu`);
  let run = 0; const pareto = all > 0 ? ranked.findIndex((v) => (run += v) >= all * 0.8) + 1 : 0;
  const status = (r) => (r > 1.0005 ? '<span class="pill bad">Vượt định mức</span>' : r >= warn ? '<span class="pill warn">Cần chú ý</span>' : '<span class="pill ok">Trong định mức</span>'), tint = (r) => (r > 1.0005 ? '#dc2626' : r >= warn ? '#d97706' : '#0f9f75');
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
export const FIGURES = [['rev', 'Doanh thu'], ['gross', 'Lợi nhuận gộp'], ['gross/rev', 'Biên lợi nhuận gộp %'], ['ebit', 'EBIT (LN hoạt động)'], ['net', 'Lợi nhuận ròng'], ['net/rev', 'Biên lợi nhuận ròng %'], ['cogs', 'Giá vốn', false], ['opex', 'Chi phí hoạt động', false]];
export const figure = (t, id, idx) => { const [a, b] = id.split('/'); if (!b) return on(t[a], idx); const d = on(t[b], idx); return d > 0 ? on(t[a], idx) / d : null; };
export const showFigure = (id, v) => (id.includes('/') ? pct(v) : `${fmt(v, Math.abs(v) < 10 && v % 1 ? 1 : 0)} tỷ`);
function dashboard(m, st, tab, w) {
  const B = basis(m, st), { picked, same } = scope(st), a = st.a, live = same.length > 0, half = w > 760 ? w / 2 - 24 : w, aRows = onlyLabel(a.rows, st.ui.label), at = st.ui.label === 'all' ? a.t : totals(aRows), t = B.t;
  const seen = ALL.filter((i) => a.has[i]), later = ALL.filter((i) => !a.has[i]), bt = st.ui.label === 'all' ? B.budget.t : totals(onlyLabel(B.budget.rows, st.ui.label));
  const kpi = (k, name, up) => tile(name, dong(on(t[k], picked)), live ? `Thực đạt${same.length < picked.length ? ` ${range(same)}` : ''}: <b>${dong(on(at[k], same))}</b>` : 'Chưa có thực đạt', TONE[k], live ? rate(reach(on(at[k], same), on(t[k], same), up)) : '');
  const versus = grid(['Chỉ tiêu', 'Thực đạt (lũy kế)', 'Ngân sách', 'Dự báo hiện tại', 'Δ vs ngân sách', '%'], [['rev', 'Doanh thu thuần'], ['gross', 'Lợi nhuận gộp'], ['opex', 'Chi phí HĐ (OPEX)'], ['net', 'Lợi nhuận ròng']].map(([k, name]) => {
    const f = on(at[k], seen) + on(t[k], later), g = sum(bt[k]), d = f - g, cls = Math.abs(d) < 5e-10 ? '' : (k === 'opex' ? d < 0 : d > 0) ? 'good' : 'bad';
    return [`<b>${name}</b>`, seen.length ? dong(on(at[k], seen)) : '—', dong(g), dong(f), `<b class="${cls}">${signed(Math.round(d * 1e9), 0)} đ</b>`, g > 0 ? `<b class="${cls}">${signed((d / g) * 100)}%</b>` : '—'];
  }), 'versus', [0]);
  const got = (v) => v.map((x, i) => (a.has[i] ? x : null)), margin = (x, k) => ALL.map((i) => (x === at && !a.has[i]) || !(x.rev[i] > 0) ? null : (x[k][i] / x.rev[i]) * 100);
  const one = on(t.rev, picked), parts = [['Giá vốn hàng bán', on(t.cogs, picked), '#d97706'], ['Chi phí HĐ (OPEX)', on(t.opex, picked), '#2563eb'], ['Thuế & Tài chính (khác)', on(t.fc, picked) - on(t.fi, picked) + on(t.tax, picked), '#94a3b8'], ['Lợi nhuận ròng (EAT)', on(t.net, picked), '#059669']];
  const ring = (g) => {
    const key = `side${g}`, real = st.ui[key] === 'act' && live, src = real ? aRows : B.rows, idx = real ? same : picked, list = linesOf(B.rows).filter((l) => l.group === g && src[l.id]).map((l) => [l.name, on(src[l.id], idx)]).filter((x) => x[1] > 0).sort((x, y) => y[1] - x[1]), rest = sum(list.slice(5).map((x) => x[1]));
    return card(head(RINGS[g][0], '', seg(key, [['plan', 'Kế hoạch'], ['act', 'Thực tế']], real ? 'act' : 'plan')) + (list.length ? donut([...list.slice(0, 5).map((x, i) => [...x, RINGS[g][1][i]]), ...(rest ? [['Khác', rest, '#cbd5e1']] : [])], RINGS[g][0]) : '<p class="note">Nhãn đang chọn không có khoản này.</p>'));
  };
  // Company-wide by design: the table compares labels with each other.
  const of = (rows, label, idx) => totals(Object.fromEntries(linesOf(rows).filter((l) => l.label === label && rows[l.id]).map((l) => [l.id, ALL.map((i) => (idx.includes(i) ? rows[l.id][i] ?? 0 : 0))]))), P = LABELS.map((l) => of(m.rows, l, picked)), Q = LABELS.map((l) => of(m.rows, l, same)), R = LABELS.map((l) => of(a.rows, l, same)), all = (list, k) => sum(list.map((x) => sum(x[k])));
  const keys = ['rev', 'cogs', 'gross', 'opex', 'net'], cell = (p, r, tp, tr) => `${dong(p)} <em>${tp ? pct(p / tp, 0) : '0%'}</em><small>Thực đạt: ${live ? `${dong(r)} ${tr ? pct(r / tr, 0) : '0%'}` : '—'}</small>`, done = (r, p) => (live && p > 0 ? `${rate(reach(r, p))}${bar(r / p, '#0f9f75')}` : '—');
  const labels = [...LABELS.map((l, i) => [`${dot(l)}${l}`, ...keys.map((k) => cell(sum(P[i][k]), sum(R[i][k]), all(P, k), all(R, k))), done(sum(R[i].rev), sum(Q[i].rev))]), { cls: 'sumline', cells: ['<b>TỔNG CỘNG</b>', ...keys.map((k) => cell(all(P, k), all(R, k), all(P, k), all(R, k))), done(all(R, 'rev'), all(Q, 'rev'))] }];
  const share4 = (name, list, k) => card(`<h3>${name}</h3>` + donut(LABELS.map((l, i) => [l.replace('Phụ kiện & Dịch vụ', 'PK & DV'), sum(list[i][k]), LABEL_COLOR[l]]), name));
  return `${contextCard(m, st, B)}${monthBar(st, live && same.length < picked.length ? `% đạt so trên ${range(same)}` : '')}${live ? '' : '<p class="note">Chưa có tháng nào đủ số thực đạt trong kỳ đã chọn. Nhập ở <a href="#/thuc-dat">Thực đạt & Đóng sổ</a>.</p>'}
    <div class="tiles">${kpi('rev', 'Doanh thu', true)}${kpi('cogs', 'Giá vốn (COGS)', false)}${kpi('gross', 'Lợi nhuận gộp', true)}${kpi('opex', 'Chi phí HĐ (OPEX)', false)}${kpi('ebt', 'LN trước thuế', true)}${kpi('net', 'LN ròng', true)}</div>
    <section class="card flush"><div class="bar-head"><h3>📊 Đối chiếu Ngân sách — ${B.budget.parts.map((p) => esc(p.plan.name)).join(' → ')}</h3><small>Thực đạt: lũy kế ${range(seen)} · Ngân sách & Dự báo: cả năm · Δ = Dự báo − Ngân sách</small></div>${versus}</section>
    <div class="g2">${card(title('So sánh Doanh thu & Lợi nhuận ròng', 'Xu hướng Kế hoạch & Thực tế theo tháng (cả năm)') + legend([['#c7d2fe', 'Doanh thu KH'], ['#6366f1', 'Doanh thu TT'], ['#34d399', 'LN ròng KH'], ['#059669', 'LN ròng TT']]) + combo(half, { labels: MONTHS, axis: (v) => (v ? `${fmt(v, v % 1 ? 1 : 0)} tỷ` : '0'), label: 'Doanh thu và lợi nhuận ròng theo tháng', bars: [['Doanh thu KH', '#c7d2fe', t.rev], ['Doanh thu TT', '#6366f1', got(at.rev)]], lines: [['LN ròng KH', '#34d399', t.net], ['LN ròng TT', '#059669', got(at.net)]] }))}
    ${card(title('Chỉ số Hiệu quả Lợi nhuận (% Biên LN)', 'Xu hướng Kế hoạch & Thực tế theo tháng (cả năm)') + legend([['#10b981', 'Biên gộp KH'], ['#6ee7b7', 'Biên gộp TT'], ['#2563eb', 'Biên ròng KH'], ['#93c5fd', 'Biên ròng TT']]) + (one > 0 ? combo(half, { labels: MONTHS, unit: '%', fit: [0, 100], axis: (v) => `${fmt(v, 0)}%`, label: 'Biên gộp và biên ròng theo tháng', lines: [['Biên gộp KH', '#10b981', margin(t, 'gross')], ['Biên gộp TT', '#6ee7b7', margin(at, 'gross'), 1], ['Biên ròng KH', '#2563eb', margin(t, 'net')], ['Biên ròng TT', '#93c5fd', margin(at, 'net'), 1]] }) : '<p class="note">Nhãn đang chọn không có doanh thu nên không tính được biên lợi nhuận.</p>'))}</div>
    ${card(title('Cơ cấu 1 Đồng Doanh Thu (Kế hoạch lũy kế)', 'Mỗi đồng doanh thu được phân bổ ra sao') + (one > 0 && parts.every((p) => p[1] >= 0) ? `<div class="stack" role="img" aria-label="${parts.map((p) => `${p[0]} ${pct(p[1] / one)}`).join(', ')}">${parts.map(([, v, c]) => `<i style="flex:${v};background:${c}">${v / one > 0.08 ? pct(v / one) : ''}</i>`).join('')}</div>${legend(parts.map(([n, v, c]) => [c, `${n} (${pct(v / one)})`]))}` : `<p class="note">${one > 0 ? 'Kỳ này đang lỗ' : 'Nhãn đang chọn không có doanh thu'} nên không chia được 1 đồng doanh thu.</p>`))}
    <div class="g3">${ring('rev')}${ring('cogs')}${ring('opex')}</div>
    ${card(title('🏷️ Phân Tích Hiệu Quả Theo Nhãn', 'Bảng đối soát hiệu quả & phân bổ tỷ trọng doanh thu, chi phí, lợi nhuận giữa các nhãn (lũy kế tháng đã chọn)') + grid(['Nhãn P&L', 'Doanh thu', 'Giá vốn (COGS)', 'Lợi nhuận gộp', 'Chi phí (OPEX)', 'Lợi nhuận ròng', '% hoàn thành KH'], labels, 'labels', [0]) + '<p class="fine">Mỗi dòng P&L chỉ gắn một nhãn: chi nhánh mang chi phí, nhóm hàng và kênh mang doanh thu. Vì vậy lợi nhuận của một nhãn không phải là lãi thật của riêng nơi đó.</p>')}
    <div class="g4col">${share4('Cơ cấu Doanh thu KH (theo Nhãn)', P, 'rev')}${share4('Cơ cấu Doanh thu TT (theo Nhãn)', R, 'rev')}${share4('Cơ cấu LN ròng KH (theo Nhãn)', P, 'net')}${share4('Cơ cấu LN ròng TT (theo Nhãn)', R, 'net')}</div>
    ${compare(w, st, { key: 'metric', list: FIGURES, plan: (id, idx) => figure(t, id, idx), act: (id, idx) => figure(at, id, idx), has: a.has, show: showFigure, rows: FIGURES.slice(0, 6).map((x) => x[0]) })}`;
}

// ---------- Pop-ups, buttons and Excel ----------
const fromMonth = (key, now, none) => drop(key, [...(none ? [['', none]] : []), ...MONTHS.map((t, i) => [i, `Từ ${t}`])], now, 'Tháng bắt đầu');
const typePick = (now) => drop('f.type', Object.entries(TYPES).filter(([k]) => k !== 'goc').map(([k, [n]]) => [k, n]), now, 'Loại phiên bản');
export const UI = { grain: 'm', item: 'all', siderev: 'plan', sidecogs: 'plan', sideopex: 'plan' };
export const OPEN = {
  plnew: () => ({ name: '', type: 'sua', from: 'goc', due: '', note: '' }), plsave: () => ({ name: '', type: 'sua', to: 'new', due: '', note: '' }),
  plname: (x, id) => ({ id, name: null }), plok: (x, id) => ({ id, from: '0', sure: false, note: '' }), fill: (x, ids) => ({ ids: ids.split(','), way: 'scale', v: '', from: '0' }),
};
const planInfo = (d) => `${line('Loại phiên bản', typePick(d.type))}${line('Dự kiến hiệu lực', fromMonth('f.due', d.due, 'Chưa định'))}${line('Ghi chú', input('f.note', d.note, 'Ghi chú', 160))}`;
const WAYS = { scale: ['Tăng / giảm %', '% so với số đang có, ví dụ 5 hoặc -10'], year: ['Chia tổng cho các tháng', 'tỷ đồng, chia theo mùa vụ đang có'], pct: ['Theo % doanh thu', '% doanh thu của từng tháng'], grow: ['Tăng đều mỗi tháng', '% so với tháng liền trước'] };
export const DIALOGS = {
  plnew: (d, m, st) => ({ h: '＋ Tạo kế hoạch mới', body: `${line('Tên kế hoạch *', input('f.name', d.name, 'Tên kế hoạch', 60, 'Ví dụ: Phương án mở thêm kênh Online'))}${line('Lấy số từ', drop('f.from', [['goc', 'Kế hoạch gốc 2027'], ['now', 'Số đang làm'], ...st.plans.map((p) => [p.id, p.name])], d.from, 'Lấy số từ'))}${planInfo(d)}${unsaved(st) && d.from !== 'now' ? '<p class="alert warn">Số đang làm chưa lưu. Tạo bản mới sẽ thay số đó. Muốn giữ, hãy chọn lấy số từ “Số đang làm”.</p>' : ''}`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.plnew', 'Tạo và mở bảng soạn thảo', 'main')}` }),
  plsave: (d, m, st) => { const cur = planBy(st, st.x.pl.cur), free = cur && cur.id !== 'goc' && !st.approved.some((a) => a.id === cur.id); return { h: '💾 Lưu thành kế hoạch', body: `<p>Doanh thu <b>${fmt(m.rev)} tỷ</b> · lãi ròng <b>${fmt(m.profit, 2)} tỷ</b></p>${free ? line('Lưu vào', drop('f.to', [['new', 'Kế hoạch mới'], ['cur', `Ghi đè “${cur.name}”`]], d.to, 'Lưu vào')) : cur && cur.id !== 'goc' ? `<p class="fine">“${esc(cur.name)}” đã được duyệt nên không ghi đè được.</p>` : ''}${d.to === 'cur' && free ? '' : `${line('Tên kế hoạch', input('f.name', d.name, 'Tên kế hoạch', 60, `Phương án ${fmt(m.rev)} tỷ`))}${planInfo(d)}`}`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.plsave', 'Lưu', 'main')}` }; },
  plname: (d, m, st) => ({ h: '✎ Đổi tên kế hoạch', body: line('Tên kế hoạch *', input('f.name', d.name ?? planBy(st, d.id)?.name, 'Tên kế hoạch', 60)), foot: `${btn('dlg.close', 'Hủy')}${btn('do.plname', 'Lưu tên', 'main')}` }),
  plok: (d, m, st) => { const p = planBy(st, d.id), c = compute(p), who = TYPES[typeOf(p)], next = approve(st.approved, d.id, Number(d.from)); return { h: `Phê duyệt “${esc(p.name)}”`, body: `<p><span class="tag-type ${typeOf(p)}">${who[0]}</span> Doanh thu <b>${fmt(c.rev)} tỷ</b> · lãi ròng <b>${fmt(c.profit, 2)} tỷ</b> · hòa vốn <b>${fmt(c.breakEven)} tỷ</b></p>${line('Có hiệu lực', fromMonth('f.from', d.from))}${line('Ghi chú duyệt', input('f.note', d.note, 'Ghi chú duyệt', 160))}${next ? `<h4>Ngân sách sau khi duyệt</h4><div class="ctx-parts">${budgetParts({ ...st, approved: next }).map((x) => `<p style="flex:${x.to - x.from + 1}"><b>${esc(x.plan.name)}</b><span>T${x.from + 1}–T${x.to + 1}</span></p>`).join('')}</div>` : '<p class="alert warn">Đầu năm sẽ không còn ngân sách. Hãy duyệt một bản khác từ T1 trước.</p>'}<label class="tick">${check('f.sure', d.sure, 'Cấp phê duyệt đã đồng ý')} <b>${who[1]}</b> đã đồng ý bản này</label>`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.plok', '✅ Phê duyệt', 'main', !d.sure || !next)}` }; },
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
const only = (p) => Object.fromEntries(PART.map((k) => [k, p[k]]));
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
  plok(x, _, { ui, state, stamp }) { const d = ui.dlg, p = planBy(state, d.id), next = approve(state.approved, d.id, Number(d.from), stamp()); if (!next || !d.sure) return; state.approved = next; state.trail.push({ at: stamp(), text: `${TYPES[typeOf(p)][1]} duyệt “${p.name}” (${TYPES[typeOf(p)][0].slice(2).trim()}), hiệu lực từ ${MONTHS[d.from]}${d.note.trim() ? `. ${d.note.trim()}` : ''}`.slice(0, 200) }); ui.dlg = null; return `Đã duyệt “${p.name}” từ ${MONTHS[d.from]}.`; },
  pldrop(x, _, { ui, state, sure }) { if (!sure('pldrop')) return; const gone = state.plans.filter((p) => ui.pick.plan?.[p.id] && !state.approved.some((a) => a.id === p.id)); state.plans = state.plans.filter((p) => !gone.includes(p)); ui.pick.plan = {}; return `Đã xóa ${gone.length} kế hoạch.`; },
  plreset(x, _, { sure, change }) { if (!sure('plreset')) return 'Bấm lần nữa để bỏ số đang làm và về kế hoạch gốc.'; x.pl.cur = 'goc'; change(start()); return 'Đã về số của kế hoạch gốc.'; },
  fill(x, _, { ui, state, m, change }) { const d = ui.dlg, v = parseNum(String(d.v).replace('%', '')); if (v === null || Math.abs(v) > 1e4) { d.err = 'Hãy nhập một số, ví dụ 5 hoặc -10.'; return; }
    const lists = Object.fromEntries(d.ids.map((id) => [id, fillLine(m.rows[id], m.t.rev, d.way, d.way === 'year' ? v / d.ids.length : v, Number(d.from))])); if (Object.values(lists).some((l) => !l)) { d.err = 'Giá trị này làm số tiền âm.'; return; }
    const next = editMany(state, lists); if (!next) { d.err = outOf; return; } ui.dlg = null; change(next); return `Đã điền ${d.ids.length} dòng.`; },
};
const COLS = ['Mã', 'Danh mục', ...MONTHS], table = (name, rows) => [{ name, head: COLS, rows }], whole = (v) => (v === null ? null : Math.round(v * 1e9));
export const EXPORTS = {
  pnl: (x, ui, blank, { m }) => ({ file: blank ? 'mau-ke-hoach-pnl' : 'ke-hoach-pnl-2027', tables: table('Kế hoạch P&L (đồng)', (blank ? LINES : linesOf(m.rows)).map((l) => [l.id, l.name, ...ALL.map((i) => (blank ? null : whole(m.rows[l.id][i])))])) }),
  real: (x, ui, blank, { st }) => ({ file: blank ? 'mau-thuc-dat' : 'thuc-dat-2027', tables: table('Thực đạt (đồng)', LINES.map((l) => [l.id, l.name, ...ALL.map((i) => (blank ? null : whole(st.a.rows[l.id][i])))])) }),
};
/** Months left empty in the file are not touched. */
const readRows = (sheetRows, shut = 0) => {
  if (String(sheetRows[0]?.[0]).trim() !== COLS[0] || String(sheetRows[0]?.[2]).trim() !== 'T1') throw Object.assign(new Error(), { friendly: 'Tệp này không đúng mẫu. Dòng đầu phải là: Mã, Danh mục, T1… T12. Hãy tải Excel mẫu.' });
  const rows = [], bad = [];
  sheetRows.slice(1, 200).forEach((r, k) => {
    if (!r.some((c) => c !== '')) return; const l = lineOf(String(r[0]).trim()), at = `Dòng ${k + 2}`; if (!l) return bad.push(`${at}: không có mã “${r[0]}”`);
    const vals = ALL.map((i) => { const c = r[i + 2]; return c === undefined || c === '' ? null : typeof c === 'number' ? c : Number(String(c).replace(/[đ\s.]/g, '').replace(',', '.')); });
    if (vals.some((v) => v !== null && (!Number.isFinite(v) || v < 0 || v > 1e12))) return bad.push(`${at}: “${l.name}” có ô không phải số tiền từ 0 trở lên`);
    const open = vals.map((v, i) => (v === null || i < shut ? null : v / 1e9)), n = open.filter((v) => v !== null).length; if (vals.some((v, i) => v !== null && i < shut)) bad.push(`${at}: bỏ qua các tháng đã đóng sổ của “${l.name}”`);
    if (n) rows.push({ show: [l.name, `${n} tháng`, `${fmt(sum(open.map((v) => v ?? 0)), 2)} tỷ`], data: { id: l.id, open } });
  });
  return { head: ['Danh mục', 'Số tháng có số', 'Cộng'], rows, bad };
};
export const IMPORTS = {
  pnl: { read: (r) => readRows(r), apply(rows, x, { m, state, change }) { const next = editMany(state, Object.fromEntries(rows.map(({ data }) => [data.id, data.open.map((v, i) => v ?? m.rows[data.id][i])]))); if (!next) return outOf; change(next); return `Đã nhập ${rows.length} dòng kế hoạch.`; } },
  real: { read: (r, x, { st }) => readRows(r, st.closed), apply(rows, x, { state }) { for (const { data } of rows) data.open.forEach((v, i) => { if (v !== null && i >= state.closed) state.real[data.id][i] = v; }); return `Đã nhập thực đạt: ${rows.length} dòng.`; } },
};

// ---------- What this file saves: notes, limits per label, the warning level and which plan is being edited ----------
export const SAMPLE = { pl: () => ({ note: '', cur: 'goc', warn: 90, cap: LABELS.map(() => null) }) };
export const READ = { pl: (o) => ({ note: typeof o?.note === 'string' ? o.note.slice(0, 160) : '', cur: /^(goc|p\d+)$/.test(o?.cur) ? o.cur : 'goc', warn: o?.warn >= 50 && o.warn <= 100 ? o.warn : 90, cap: LABELS.map((_, i) => (Number.isFinite(o?.cap?.[i]) && o.cap[i] >= 0 && o.cap[i] <= 1000 ? o.cap[i] : null)) }) };
export const RANGE = { pl: ([, b]) => (b === 'warn' ? [50, 100] : [0, 1000]) };
export const EMPTY = { pl: ([, b]) => b === 'cap' };

const plan = 'Lập kế hoạch';
export const EXTRA = {
  '1/3': { eyebrow: plan, h1: 'Dự báo P&L 2027', labels: true, views: true, sub: 'Bấm vào ô số để sửa. Kế hoạch ở trên, <span class="good">Thực đạt</span> ở dưới. Các dòng Lợi nhuận & Tổng nhóm được tính tự động.', view: plan12 },
  '1/4': { eyebrow: plan, h1: 'Dự báo P&L 2027', sub: '<b>Tạo/Sửa</b> kế hoạch (mở bảng soạn thảo) và <b>Phê duyệt</b> (chọn hiệu lực từ tháng) để đưa vào đo lường, tất cả ở đây.', view: planList },
  '3/1': { eyebrow: 'Thực hiện & kiểm soát', h1: 'Định mức Chi phí & Ngân sách', labels: true, sub: 'Kiểm soát tiêu hao ngân sách chi phí · Kế hoạch (định mức) vs Thực tế (từ P&L).', view: control },
};
export const MODULES = {
  'thuc-dat': { menu: 'Thực đạt & Đóng sổ', title: 'Thực đạt & Đóng sổ 2027', icon: '📥', color: '#4f46e5', labels: true, tabs: ['📥 Nhập thực đạt', '🔒 Đóng sổ'], eyebrow: 'Thực hiện & kiểm soát', h: 'Thực đạt & Đóng sổ 2027', sub: 'Ghi số thật từng tháng, rồi khóa tháng đã chốt', view: (m, st, tab) => (tab ? closing : realSheet)(m, st) },
  dashboard: { menu: 'Dashboard P&L', h1: 'Dashboard P&L 2027', icon: '📊', color: '#4f46e5', labels: true, tabs: [], eyebrow: 'Phân tích hiệu quả', h: 'Dashboard P&L 2027', sub: 'Tổng quan Kế hoạch vs Thực hiện · lũy kế theo tháng (từ chính dữ liệu P&L).', view: dashboard },
};
