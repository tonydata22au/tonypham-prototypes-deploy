// The 12-month P&L table with its analysis rows, tax rate, Excel import preview and paste. pnl.js puts it on the plan and the actuals page.
import { LINES, GROUPS, TOTALS, SUBS, INCOME, TAX, setTax, start, compute, totals, linesOf, editMany, LIMITS, parseNum, parseMoney, actuals, setLines, homeOf, lineName, everyLine } from './model.js';
import { fmt, MONTHS } from './charts.js';
import { pct, signed, sum, esc, btn, drop, check, line, input } from './ui.js';
import { sentState } from './supply.js';
import { PLACES, groupAt, withLines, MOST } from './lines.js';
import { ALL, LABEL_COLOR, on, dong, budget, onlyLabel, basis } from './common.js';

const YEAR = 2027, ICON = { rev: '📈', cogs: '📦', opex: '🏢', fi: '🏦', fc: '💸', oi: '📥', oe: '📤' }, HEAD = { rev: 'DOANH THU', cogs: 'GIÁ VỐN HÀNG BÁN (COGS)', opex: 'CHI PHÍ HOẠT ĐỘNG (OPEX)', fi: 'THU NHẬP TÀI CHÍNH', fc: 'CHI PHÍ TÀI CHÍNH', oi: 'THU NHẬP KHÁC', oe: 'CHI PHÍ KHÁC' };
const SUM = { rev: 'TỔNG DOANH THU', cogs: 'TỔNG GIÁ VỐN HÀNG BÁN (COGS)', gross: 'LỢI NHUẬN GỘP', opex: 'TỔNG CHI PHÍ HOẠT ĐỘNG (OPEX)', ebit: 'LN HOẠT ĐỘNG (EBIT)', fi: 'TỔNG THU NHẬP TÀI CHÍNH', fc: 'TỔNG CHI PHÍ TÀI CHÍNH', oi: 'TỔNG THU NHẬP KHÁC', oe: 'TỔNG CHI PHÍ KHÁC', oth: 'LỢI NHUẬN KHÁC', ebt: 'THU NHẬP TRƯỚC THUẾ (EBT)', net: '🪙 LỢI NHUẬN RÒNG' };
export const dot = (label) => `<i class="dot" style="background:${LABEL_COLOR[label] ?? '#94a3b8'}"></i>`;
export const lineOf = (id) => LINES.find((l) => l.id === id);
const cost = (l) => l && !INCOME.includes(l.group), subOf = (l) => Object.keys(SUBS).find((k) => SUBS[k][1].includes(l.id));
/** Lines in the order they stand on the sheet. */
const ordered = (lines) => Object.keys(GROUPS).flatMap((g) => (g === 'opex' ? Object.keys(SUBS).flatMap((s) => lines.filter((l) => subOf(l) === s)) : lines.filter((l) => l.group === g)));
export const SPLIT = { m: ALL.map((i) => [i]), q: [0, 1, 2, 3].map((q) => ALL.slice(q * 3, q * 3 + 3)), y: [ALL] };

// ---------- Analysis rows: lines added and subtracted, with an optional ratio ----------
const UNDER = { gross: 'LN gộp', ebit: 'EBIT', net: 'LN ròng' };
/** Twelve amounts of anything a formula can name: a line, a part of the operating costs, or a total. */
const amounts = (key, rows, t) => (SUBS[key] ? ALL.map((i) => sum(SUBS[key][1].map((id) => rows[id]?.[i] ?? 0))) : ALL.map((i) => (rows[key] ?? t[key])?.[i] ?? 0));
/** One analysis row over twelve months. "Còn lại" is the profit above it less every other analysis row under the same profit. */
export function analysis(row, list, rows, t) {
  if (row.rest) { const others = list.filter((r) => r.under === row.under && !r.rest).map((r) => analysis(r, list, rows, t)); return ALL.map((i) => t[row.under][i] - sum(others.map((v) => v[i]))); }
  if (row.tok) return evaluate(row.tok, (key) => amounts(key, rows, t)) ?? ALL.map(() => 0);
  const parts = row.parts.map(([key, sign]) => [amounts(key, rows, t), sign]); return ALL.map((i) => sum(parts.map(([v, sign]) => v[i] * sign)));
}
/** What a formula can name, in the order of the pickers. */
const picks = () => [...LINES.map((l) => [l.id, `${l.name} · ${GROUPS[l.group]}`]), ...Object.entries(SUBS).map(([k, [n]]) => [k, `Σ ${n}`]), ...Object.entries(TOTALS).map(([k, n]) => [k, `Σ ${n}`])], isKey = (k) => typeof k === 'string' && picks().some((x) => x[0] === k);
const OPS = ['+', '-', '*', '/', '(', ')'], SIGN = { '+': '＋', '-': '−', '*': '×', '/': '÷', '(': '(', ')': ')' };
/** An advanced formula: a list of lines, numbers, + - * / and brackets, worked out month by month. Null when it is not complete. */
export function evaluate(tok, get) {
  let p = 0; const mix = (a, b, f) => a && b && a.map((v, i) => f(v, b[i])), DO = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => (b ? a / b : 0) };
  const one = () => { const t = tok[p++]; if (t === '-') { const v = one(); return v && v.map((x) => -x); } if (t === '(') { const v = add(); return tok[p++] === ')' ? v : null; } return t === undefined || OPS.includes(t) ? null : typeof t === 'number' ? ALL.map(() => t) : get(t); };
  const row = (next, signs) => { let v = next(); while (v && signs.includes(tok[p])) { const s = tok[p++]; v = mix(v, next(), DO[s]); } return v || null; }, times = () => row(one, ['*', '/']), add = () => row(times, ['+', '-']);
  const v = add(); return p === tok.length ? v : null;
}
const readTok = (l) => { const tok = Array.isArray(l) && l.length <= 60 && l.every((t) => OPS.includes(t) || isKey(t) || (Number.isFinite(t) && t >= 0 && t <= 1e6)) ? l : null; return tok && evaluate(tok, () => ALL.map(() => 1)) ? { tok } : {}; };
export const readAnalysis = (l) => { const seen = new Set(); return (Array.isArray(l) ? l : []).filter((r) => r && /^n\d{1,6}$/.test(r.id) && !seen.has(r.id) && seen.add(r.id) && UNDER[r.under]).slice(0, 20).map((r) => ({ id: r.id, name: String(r.name ?? '').slice(0, 60) || 'Dòng phân tích', under: r.under, rest: r.rest === true, parts: (Array.isArray(r.parts) ? r.parts : []).filter((p) => Array.isArray(p) && isKey(p[0])).slice(0, 12).map((p) => [p[0], p[1] < 0 ? -1 : 1]), den: isKey(r.den) ? r.den : '', ...readTok(r.tok) })); };
export const readPct = (o) => Object.fromEntries(LINES.filter(cost).filter((l) => /^(p|r|pr)$/.test(o?.[l.id])).map((l) => [l.id, o[l.id]]));

// ---------- The table ----------
/** mode 'plan': the plan with actuals under it, as chosen in the top bar. mode 'real': actuals only. */
export function sheet(m, st, mode) {
  const a = st.a, real = mode === 'real', view = real ? 'real' : st.ui.view, by = SPLIT[st.ui.grain] ? st.ui.grain : 'm', cols = SPLIT[by], months = by === 'm', b = budget(st), live = basis(m, { ...st, ui: { ...st.ui, ctx: 'now' } }).live, only = st.ui.label;
  const up = (g) => INCOME.includes(g) || (!GROUPS[g] && g !== 'tax'), good = (g, d) => (up(g) ? d >= -5e-10 : d <= 5e-10), pick = st.ui.pick.line ?? {}, off = st.locked, P = st.x.pl, hide = P.cat.hide;
  const rows = onlyLabel(m.rows, only), t = only === 'all' ? m.t : totals(rows), aRows = onlyLabel(a.rows, only), at = only === 'all' ? a.t : totals(aRows);
  const lines = ordered(real ? linesOf(a.rows) : [...new Set([...linesOf(m.rows), ...linesOf(a.rows)])]).filter((l) => (only === 'all' || l.label === only) && !hide.includes(l.id)), no = Object.fromEntries(lines.map((l, i) => [l.id, i + 1])), all = [...cols, ...(by === 'y' ? [] : [ALL])];
  const folded = new Set(String(st.ui.fold ?? '').split(',').filter(Boolean)), foldKey = (k) => { const s = new Set(folded); if (!s.delete(k)) s.add(k); return `ui.fold.${[...s].join(',')}`; }, arrow = (k, name) => `<button type="button" class="fold" data-k="${foldKey(k)}" aria-expanded="${!folded.has(k)}" aria-label="${folded.has(k) ? 'Mở' : 'Gấp'} ${name}">${folded.has(k) ? '▸' : '▾'}</button>`;
  const asPct = (l, who) => cost(l) && (P.pct[l.id] ?? '').includes(who), show = (l, v, idx, who) => { if (!asPct(l, who)) return dong(v); const r = on(who === 'p' ? m.t.rev : a.t.rev, idx); return r > 0 ? pct(v / r, 2) : dong(v); };
  const actual = (l, idx) => { const got = idx.filter((i) => (a.rows[l.id]?.[i] ?? null) !== null); return got.length === idx.length || (idx.length > 1 && got.length) ? [on(a.rows[l.id], got), got] : [null, got]; };
  const minus = (key, d) => `<b class="${good(key, d) ? 'good' : 'bad'}">${signed(Math.round(d * 1e9), 0)} đ</b>`;
  const cell = (l, idx) => {
    const p = on(m.rows[l.id], idx), [v, got] = actual(l, idx), i = idx[0], edit = months && idx.length === 1, shut = i < st.closed;
    if (view === 'diff') return v === null ? '—' : minus(l.group, v - on(m.rows[l.id], got));
    const box = (key, x, who, cls, name, stop) => `<input class="${cls}" type="text" inputmode="decimal" data-k="${key}.${l.id}.${i}" value="${x === null ? '' : show(l, x, idx, who)}" placeholder="${real ? '—' : '＋'}" aria-label="${name} ${l.name}, tháng ${i + 1}${asPct(l, who) ? ', phần trăm doanh thu' : ''}" ${stop ? 'disabled' : ''}>`;
    if (real) return edit && !l.feed ? box('real', v, 'r', `only ${shut ? 'shut' : ''}`, 'Thực đạt', off || shut) : `<b class="p">${v === null ? '—' : show(l, v, got, 'r')}</b>`;
    const plan = edit && !l.feed ? box('pl', p, 'p', 'p', 'Kế hoạch', off) : `<b class="p">${show(l, p, idx, 'p')}</b>`;
    if (view === 'plan' || (l.feed && v === null)) return plan;
    const tone = v === null ? '' : good(l.group, v - on(m.rows[l.id], got)) ? 'ok' : 'bad';
    return plan + (edit && !l.feed ? box('real', v, 'r', `real ${tone}`, 'Thực đạt', off || shut) : `<span class="real ${tone}">${v === null ? '＋' : `<i>＋</i> ${show(l, v, got, 'r')}`}</span>`);
  };
  const two = (key, plan, act, idx, text = dong) => { // a computed amount: plan with the actual under it. plan, act: twelve numbers
    const got = idx.filter((i) => a.has[i]), v = got.length ? on(act, got) : null;
    if (real) return `<b>${v === null ? '—' : text(v)}</b>`;
    if (view === 'diff') return v === null ? '—' : minus(key, v - on(plan, got));
    return `<b>${text(on(plan, idx))}</b>${view === 'both' ? `<small>TĐ ${v === null ? '—' : text(v)}</small>` : ''}`;
  };
  const ratio = (plan, act, pd, ad, idx, key = 'net') => {
    const got = idx.filter((i) => a.has[i]), q = (n, d, k) => { const x = on(d, k); return k.length && x > 0 ? on(n, k) / x : null; }, p = q(plan, pd, idx), v = q(act, ad, got), txt = (x) => (x === null ? '—' : pct(x));
    if (real) return `<b>${txt(v)}</b>`;
    if (view === 'diff') { const base = q(plan, pd, got); return v === null || base === null ? '—' : `<b class="${good(key, v - base) ? 'good' : 'bad'}">${signed((v - base) * 100)} điểm %</b>`; }
    return `<b>${txt(p)}</b>${view === 'both' ? `<small class="${v === null || p === null ? '' : good(key, v - p) ? 'good' : 'bad'}">TĐ ${txt(v)}</small>` : ''}`;
  };
  const tr = (cls, first, make) => `<tr class="${cls}"><th scope="row">${first}</th>${all.map((idx, i) => `<td class="${i === all.length - 1 && by !== 'y' ? 'year' : ''}">${make(idx)}</td>`).join('')}</tr>`;
  const plus = (key) => (real ? '' : `<button type="button" class="plus" data-k="dlg.anrow.${key}" aria-label="Thêm dòng phân tích dưới ${UNDER[key]}" title="Thêm dòng phân tích tỷ suất" ${off ? 'disabled' : ''}>＋</button>`);
  const sumRow = (key, cls, extra = '') => tr(`sum ${cls}`, `${SUM[key]}${extra}`, (idx) => two(key, t[key], at[key], idx));
  const rate = (name, key) => tr('rate', name, (idx) => ratio(t[key], at[key], t.rev, at.rev, idx));
  const extra = (key) => P.rows.filter((r) => r.under === key).map((r) => { const plan = analysis(r, P.rows, rows, t), act = analysis(r, P.rows, aRows, at), name = real ? esc(r.name) : `<button type="button" class="link" data-k="dlg.anrow.${r.id}" ${off ? 'disabled' : ''}>${esc(r.name)}</button>`; return tr('ana', `📐 ${name}`, (idx) => two('net', plan, act, idx)) + (r.den ? tr('rate', `${esc(r.name)} / ${picks().find((x) => x[0] === r.den)[1].replace(/^Σ /, '').replace(/ · .*/, '')}`, (idx) => ratio(plan, act, amounts(r.den, rows, t), amounts(r.den, aRows, at), idx)) : ''); }).join('');
  const sent = real ? null : sentState(st), chip = (l, who, name) => `<button type="button" class="how" data-k="do.plpct.${l.id}:${who}" title="${asPct(l, who) ? 'Đang hiện % doanh thu. Bấm để về số tiền.' : 'Đang hiện số tiền. Bấm để hiện và gõ theo % doanh thu.'}" ${off ? 'disabled' : ''}>${name}:${asPct(l, who) ? '%' : 'Số'}</button>`;
  const item = (l, leaf) => tr(leaf ? 'leaf' : '', `<div class="ln"><i class="no">${no[l.id]}</i>${real || l.feed ? '' : check(`pick.line.${l.id}`, pick[l.id], `Chọn dòng ${l.name}`, off)}<b>${l.name}</b></div><p class="meta"><span>${dot(l.label)}${l.label.replace(' (Global)', '')}</span>${sent?.line === l.id ? `<a class="link-tag" href="#/cung-ung/1" title="T10–T12 lấy từ dự báo “${esc(sent.name)}” ở Bán & Cung ứng">🔗 Dự báo bán${sent.stale || sent.moved ? ' · đã lệch' : ''}</a>` : ''}${l.feed ? '<span class="link-tag" title="Số do mô-đun Dự án kết chuyển, không sửa tay được">🔗 Kết chuyển · 🔒</span>' : `${cost(l) ? `${real ? '' : `<span class="${l.vary ? 'vary' : 'fixed'}" title="${l.vary ? 'Biến đổi: tăng giảm theo doanh thu' : 'Cố định: không đổi khi đích doanh thu đổi'}">${l.vary ? 'BĐ' : 'CĐ'}</span>${chip(l, 'p', 'KH')}`}${chip(l, 'r', 'TĐ')}` : ''}${real ? '' : `<button type="button" class="gearlet ${cost(l) ? '' : 'more'}" data-k="dlg.fill.${l.id}" aria-label="Điền nhanh ${l.name}" title="Điền nhanh cả năm" ${off ? 'disabled' : ''}>⚙️</button><button type="button" class="gearlet more" data-k="dlg.plline.${l.id}" aria-label="Sửa danh mục ${l.name}" title="Đổi tên · chuyển nhóm · ẩn · gộp · xóa" ${off ? 'disabled' : ''}>⋯</button>`}`}</p>`, (idx) => cell(l, idx));
  const add = (k) => (real ? '' : `<button type="button" class="how add" data-k="dlg.plline.new:${k}" ${off ? 'disabled' : ''}>＋ Thêm dòng</button>`), unseen = (k) => { const ls = LINES.filter((l) => hide.includes(l.id) && (subOf(l) ?? l.group) === k && (only === 'all' || l.label === only)); return ls.length ? tr('unseen', `<div class="ln">🙈 ${ls.length} dòng đang ẩn <button type="button" class="link" data-k="do.lnshow.${ls.map((l) => l.id).join(',')}" ${off ? 'disabled' : ''}>Hiện lại</button></div>`, (idx) => two(ls[0].group, ALL.map((i) => sum(ls.map((l) => m.rows[l.id][i]))), ALL.map((i) => sum(ls.map((l) => a.rows[l.id][i] ?? 0))), idx)) : ''; };
  const header = (g, more = '') => `<tr class="group ${g}"><th scope="row">${arrow(g, GROUPS[g])}${ICON[g]} ${HEAD[g]}${more}${g === 'opex' ? '' : add(g)}</th><td colspan="${all.length}"></td></tr>`;
  const group = (g) => { const ls = lines.filter((l) => l.group === g); return !ls.length && !unseen(g) ? '' : header(g) + (folded.has(g) ? '' : ls.map((l) => item(l)).join('') + unseen(g)); };
  const opex = () => (!lines.some((l) => l.group === 'opex') && !unseen('sell') && !unseen('run') ? '' : header('opex') + (folded.has('opex') ? '' : Object.entries(SUBS).map(([k, [name]]) => {
    const ls = lines.filter((l) => subOf(l) === k); if (!ls.length && !unseen(k)) return '';
    return tr('subhead', `<div class="ln">${real ? '' : check(`pick.line.${ls.map((l) => l.id).join(',')}`, ls.every((l) => pick[l.id]), `Chọn mọi dòng ${name}`, off)}${arrow(k, name)}<b>${name}</b><small>${ls.length}</small>${add(k)}</div>`, (idx) => two('opex', amounts(k, rows, t), amounts(k, aRows, at), idx)) + (folded.has(k) ? '' : ls.map((l) => item(l, true)).join('') + unseen(k));
  }).join('')));
  const other = lines.some((l) => l.group === 'oe'), used = st.ui.oe === '1' || lines.some((l) => l.own && l.group === 'oe') || [...m.t.oe, ...a.t.oe].some(Boolean); // an empty group stays one line, like the reference
  const oe = !other ? '' : used ? group('oe') + sumRow('oe', 'plain') : `<tr class="group oe"><th scope="row">${ICON.oe} ${HEAD.oe} <button type="button" class="link" data-k="ui.oe.1">＋ Thêm</button></th><td colspan="${all.length}"></td></tr>`;
  const names = by === 'y' ? ['Cả năm'] : [...cols.map((_, i) => (by === 'q' ? `Quý ${i + 1}` : `Tháng ${i + 1}${real && i < st.closed ? ' 🔒' : ''}`)), 'Tổng năm'];
  const band = live ? b.parts.map((p) => [p.plan.name, p.from, p.to]) : [['Kế hoạch đang làm', 0, 11]], per = 12 / cols.length, editable = lines.filter((l) => !l.feed);
  const bands = months ? band.map(([name, f, to], i) => `<td colspan="${to - f + 1 + (i === band.length - 1 ? 1 : 0)}"><p><b>${esc(name)}</b><small>T${f + 1}–T${to + 1}</small></p></td>`).join('') : `<td colspan="${all.length}"><p><b>${band.map((x) => esc(x[0])).join(' → ')}</b><small>T1–T12${per > 1 ? ` · cộng theo ${by === 'q' ? 'quý' : 'năm'}` : ''}</small></p></td>`;
  const every = [...Object.keys(GROUPS), ...Object.keys(SUBS)].join(',');
  return `<div class="scroll pnl ${by} ${real ? 'only-real' : ''}" tabindex="0" role="region" aria-label="Bảng lãi lỗ, đơn vị đồng"><table><thead>${real ? '' : `<tr class="band"><th scope="row">${live ? '📋 Ngân sách hiện hành' : '✎ Kế hoạch đang làm'}</th>${bands}</tr>`}<tr><th scope="col">${real ? '<i class="no">STT</i>' : check(`pick.line.${editable.map((l) => l.id).join(',')}`, editable.length && editable.every((l) => pick[l.id]), 'Chọn mọi dòng', off)}Danh mục <button type="button" class="how" data-k="ui.fold.${every}">▸ Gấp tất cả</button> <button type="button" class="how" data-k="ui.fold.">▾ Mở tất cả</button></th>${names.map((n) => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${group('rev')}${sumRow('rev', 'rev')}${group('cogs')}${sumRow('cogs', 'cogs')}${sumRow('gross', 'gross', plus('gross'))}${rate('Tỷ suất LN gộp', 'gross')}${extra('gross')}${opex()}${sumRow('opex', 'opex')}${sumRow('ebit', 'ebit', plus('ebit'))}${extra('ebit')}${group('fi')}${sumRow('fi', 'fi')}${group('fc')}${sumRow('fc', 'fc')}${group('oi')}${sumRow('oi', 'plain')}${oe}${sumRow('oth', 'plain', ' <span class="tip" title="Thu nhập khác trừ chi phí khác">ⓘ</span>')}${sumRow('ebt', 'profit')}${tr('sum taxes', `(–) Thuế TNDN (${fmt(TAX * 100, TAX * 100 % 1 ? 1 : 0)}%) <button type="button" class="tip" data-k="dlg.pltax" aria-label="Đặt thuế suất năm ${YEAR}" title="Đặt thuế suất năm ${YEAR}" ${off ? 'disabled' : ''}>⚙️</button>`, (idx) => two('tax', t.tax, at.tax, idx))}${sumRow('net', 'net', plus('net'))}${rate('Tỷ suất LN ròng', 'net')}${extra('net')}</tbody></table></div>`;
}

/** What someone typed in a P&L cell, in tỷ. "7%" means 7% of that month's revenue; so does a bare 7 when the line shows percent. */
export function typedCell(state, kind, id, i, text) {
  const s = String(text).trim(), who = kind === 'pl' ? 'p' : 'r', n = parseNum(s.replace(/\s*%$/, ''));
  if (!cost(lineOf(id)) || n === null || !(s.endsWith('%') || ((state.x.pl.pct[id] ?? '').includes(who) && n <= 1000))) return parseMoney(s);
  const rev = kind === 'pl' ? compute(state).t.rev[i] : sum(LINES.filter((l) => l.group === 'rev').map((l) => state.real[l.id][i] ?? 0));
  return n >= 0 && n <= 1000 && rev > 0 ? (rev * n) / 100 : null;
}

// ---------- Excel: read, compare, then write ----------
const REST = { rev: 'r6', cogs: 'c5', opex: 'o9', fi: 'i1', fc: 'f2', oi: 'k1', oe: 'k2' }, low = (v) => String(v ?? '').trim().toLowerCase();
const COLS = ['Mã', 'Nhóm', 'Danh mục', 'Nhãn', ...MONTHS.map((t) => `${t}/${YEAR}`)], whole = (v) => (v === null ? null : Math.round(v * 1e9));
const book = (name, lines, value) => [{ name, head: COLS, rows: lines.map((l) => [l.id, GROUPS[l.group], l.name, l.label, ...ALL.map((i) => value(l, i))]) }];
/** Eleven lines the plan does not have yet, in triệu a month: they show how an import adds new lines. */
const TRY = [['rev', 'Bán lẻ tại cửa hàng', 420], ['rev', 'Bán hàng qua TikTok Shop', 260], ['rev', 'Bán cho khách doanh nghiệp', 180], ['cogs', 'Bao bì & đóng gói', 62], ['cogs', 'Phí sàn thương mại điện tử', 48], ['sell', 'Hoa hồng bán hàng', 75], ['sell', 'Quảng cáo Facebook & TikTok', 90], ['run', 'Bảo hiểm & công đoàn', 85], ['run', 'Đào tạo nhân viên', 24], ['run', 'Văn phòng phẩm', 12], ['fc', 'Phí ngân hàng & quẹt thẻ', 18]];
const tryPlan = (m) => { const l = (id, k) => { const o = lineOf(homeOf(id)); return [o.id, GROUPS[o.group], o.name, o.label, ...ALL.map((i) => Math.round(m.rows[o.id][i] * k * 1e3) * 1e6)]; }; return [...TRY.map(([g, n, v]) => ['', PLACES[g], n, 'Chung (Global)', ...ALL.map((i) => Math.round(v * (0.84 + i * 0.03)) * 1e6)]), l('r1', 1.02), l('o1', 1.05)]; };
export const EXPORTS = {
  pnl: (x, ui, blank, { m }) => (blank === 'try' ? { file: `TPS-Mau-PnL-${YEAR}`, tables: [{ name: 'Kế hoạch P&L (đồng)', head: COLS, rows: tryPlan(m) }] } : { file: blank ? 'mau-ke-hoach-pnl' : `ke-hoach-pnl-${YEAR}`, tables: book('Kế hoạch P&L (đồng)', ordered(blank ? LINES : linesOf(m.rows)), (l, i) => (blank ? null : whole(m.rows[l.id][i]))) }),
  real: (x, ui, blank, { m, st }) => (blank === 'try' ? { file: `TPS-Mau-ThucDat-${YEAR}`, tables: book('Thực đạt (đồng)', ordered(LINES), (l, i) => (i === Math.min(st.closed + 1, 11) ? Math.round(m.rows[l.id][i] * 970) * 1e6 : null)) } : { file: blank ? 'mau-thuc-dat' : `thuc-dat-${YEAR}`, tables: book('Thực đạt (đồng)', ordered(LINES), (l, i) => (blank ? null : whole(st.a.rows[l.id][i]))) }),
};
/** Read a P&L file into the preview dialog. Lines match by code, then by name; the rest are listed as unknown. */
export function readFile(rows, layer, shut) {
  const head = (rows[0] ?? []).map(low), at = (...names) => head.findIndex((h) => names.includes(h)), col = { id: at('mã'), group: at('nhóm'), name: at('danh mục'), label: at('nhãn') }, mon = ALL.map((i) => head.findIndex((h) => new RegExp(`^(t|tháng )${i + 1}(/\\d{4})?$`).test(h)));
  if (col.name < 0 || mon[0] < 0) throw Object.assign(new Error(), { friendly: 'Tệp này không đúng mẫu. Dòng đầu cần có cột Danh mục và T1… T12. Hãy tải Excel mẫu.' });
  const out = { kind: 'plin', layer, year: Number(head[mon[0]].split('/')[1]) || null, rows: [], strange: [], bad: [], mode: 'merge', mon: Object.fromEntries(ALL.map((i) => [i, i >= shut])) };
  rows.slice(1, 301).forEach((r, k) => {
    if (!r.some((c) => low(c))) return;
    const name = lineName(r[col.name]), g = Object.keys(GROUPS).find((x) => [GROUPS[x], HEAD[x], ...(x === 'opex' ? Object.values(SUBS).map((s) => s[0]) : [])].some((n) => low(n) === low(r[col.group]))), sub = Object.keys(SUBS).find((k) => low(SUBS[k][0]) === low(r[col.group])), place = sub ?? (g === 'opex' ? 'run' : g), mark = String(r[col.id] ?? '').trim(), code = /^u\d/.test(mark) && low(everyLine().find((x) => x.id === mark)?.name) !== low(name) ? undefined : lineOf(homeOf(mark)); // u1 in a file from another browser can be a different line
    const l = code ?? LINES.find((x) => low(x.name) === low(name) && (!g || x.group === g)), n = k + 2;
    const vals = mon.map((c) => { const v = c < 0 ? '' : r[c] ?? ''; return v === '' ? null : typeof v === 'number' ? v : Number(String(v).replace(/[đ\s.]/g, '').replace(',', '.')); });
    if (vals.some((v) => v !== null && (!Number.isFinite(v) || v < 0 || v > 1e12))) return out.bad.push(`Dòng ${n}: “${name || l?.name}” có ô không phải số tiền từ 0 trở lên`);
    const item = { n, name: l?.name ?? (name || 'Không tên'), label: String(r[col.label] ?? '').trim().slice(0, 40), vals: vals.map((v) => (v === null ? null : v / 1e9)) };
    if (l) out.rows.push({ ...item, id: l.id }); else if (item.vals.some((v) => v !== null)) { out[`to-${out.strange.length}`] = g ? 'new' : ''; out.strange.push({ ...item, place, group: g ? GROUPS[g] : String(r[col.group] ?? '').slice(0, 40) || '—' }); }
  });
  return out;
}
/** Do `work` while the lines an import wants to create exist, then put the list back. work gets { cat, made, to }: the longer list, how many lines are new, and the target line of each unknown row. */
function withNew(d, x, work) {
  const fresh = [], key = (r) => `${r.place} ${low(r.name)}`; // two rows of the same name and group make one new line
  d.strange.forEach((r, k) => { if (d[`to-${k}`] === 'new' && !fresh.some((q) => key(q) === key(r))) fresh.push(r); });
  const { cat, ids } = withLines(x.pl.cat, fresh.map((r) => ({ ...r, label: Object.keys(LABEL_COLOR).find((l) => low(l) === low(r.label)) })));
  setLines(cat); try { return work({ cat, made: ids.length, to: d.strange.map((r, k) => (d[`to-${k}`] === 'new' ? ids[fresh.findIndex((q) => key(q) === key(r))] : d[`to-${k}`])) }); } finally { setLines(x.pl.cat); }
}
/** What an import would do: new values per line, and how many lines are new, changed or the same. */
export function fromFile(d, now, shut = 0) {
  const real = d.layer === 'real', idx = ALL.filter((i) => d.mon[i] && i >= (real ? shut : 0)), file = {}, put = (id, vals) => { const row = (file[id] ??= Array(12).fill(null)); vals.forEach((v, i) => { if (v !== null) row[i] = (row[i] ?? 0) + v; }); };
  for (const r of d.rows) put(r.id, r.vals); const to = d.to ?? d.strange.map((_, k) => d[`to-${k}`]); d.strange.forEach((r, k) => { if (lineOf(to[k])) put(to[k], r.vals); });
  const lists = {}, all = {}, n = { add: 0, change: 0, same: 0 };
  for (const { id } of LINES) {
    if (d.mode === 'merge' && !file[id]) continue;
    lists[id] = now[id].map((v, i) => (!idx.includes(i) ? v : file[id]?.[i] ?? (d.mode === 'merge' ? v : real ? null : 0)));
    const moved = idx.some((i) => (lists[id][i] ?? null) !== (now[id][i] ?? null) && Math.abs((lists[id][i] ?? 0) - (now[id][i] ?? 0)) >= 5e-10 || (lists[id][i] === null) !== (now[id][i] === null));
    n[!moved ? 'same' : idx.every((i) => !now[id][i]) ? 'add' : 'change'] += 1;
    all[id] = lists[id]; if (!moved) delete lists[id];
  }
  // New revenue rescales variable costs, so every line of the file is then set to exactly what the file says.
  if (!real && LINES.some((l) => l.group === 'rev' && lists[l.id])) return { lists: all, n, idx };
  return { lists, n, idx };
}
export const IMPORTS = { pnl: { read: (r) => readFile(r, 'pnl', 0) }, real: { read: (r, x, { st }) => readFile(r, 'real', st.closed) } };

const outOf = () => `Doanh thu cả năm phải từ ${LIMITS.rev[0]} đến ${LIMITS.rev[1]} tỷ, nên chưa đổi gì.`;
const blank = (under) => ({ id: '', name: '', under, parts: [], rest: false, ratio: false, den: '' });
export const OPEN = {
  anrow: (x, id) => { const r = x.pl.rows.find((q) => q.id === id); return r ? { ...structuredClone(r), ratio: !!r.den } : blank(UNDER[id] ? id : 'gross'); },
  pltax: (x) => ({ tax: fmt(x.pl.tax, x.pl.tax % 1 ? 1 : 0) }),
};
export const DIALOGS = {
  anrow: (d, m, st) => {
    const list = [...st.x.pl.rows.filter((r) => r.id !== d.id), d], v = analysis(d, list, m.rows, m.t), den = d.ratio && d.den ? sum(amounts(d.den, m.rows, m.t)) : 0, good = d.tok && evaluate(d.tok, (k) => amounts(k, m.rows, m.t)), ready = d.rest || (d.tok ? !!good : d.parts.length), say = (t) => (typeof t === 'number' ? fmt(t, t % 1 ? 2 : 0) : SIGN[t] ?? picks().find((q) => q[0] === t)?.[1].replace(/ · .*/, '') ?? '?');
    return { h: d.id ? 'Sửa dòng phân tích' : 'Dòng phân tích mới', body: `<div class="an-under"><span>Tên dòng</span>${input('f.name', d.name, 'Tên dòng', 60, 'VD: LN gộp · Điện máy')}</div><div class="an-under"><span>Đặt dòng này dưới</span><span class="seg" role="group">${Object.entries(UNDER).map(([k, n]) => `<button type="button" data-k="do.anunder.${k}" aria-pressed="${d.under === k}">${n}</button>`).join('')}</span><small>Hiện ngay dưới ${TOTALS[d.under]}</small></div>
      <div class="an-parts">${d.rest ? `<p class="fine">Tự tính: ${TOTALS[d.under]} trừ các dòng phân tích khác nằm dưới nó.</p>` : d.tok ? `<div class="an-tok" role="group" aria-label="Công thức">${d.tok.map((t) => `<span class="${OPS.includes(t) ? 'op' : ''}">${say(t)}</span>`).join('') || '<small>Bấm bên dưới để ghép công thức</small>'}</div><p>${drop('do.antok.k', [['', '＋ Chèn danh mục…'], ...picks()], '', 'Chèn danh mục')}${input('cell.annum.', '', 'Chèn số', 12, 'Chèn số')}</p><p class="an-ops">${OPS.map((o) => btn(`do.antok.${o}`, SIGN[o], 'tiny')).join('')}${btn('do.anback', '⌫ Xóa lùi', 'tiny danger', !d.tok.length)}</p>${d.tok.length && !good ? '<p class="fine warn-text">Công thức chưa trọn: kiểm tra dấu và ngoặc.</p>' : ''}<p class="fine">Tính riêng từng tháng rồi cộng cả năm. Chia cho 0 thì tháng đó bằng 0.</p>` : `${d.parts.map(([key, s], i) => `<p>${btn(`do.ansign.${i}`, s > 0 ? '＋' : '−', `tiny ${s > 0 ? 'ok' : 'danger'}`)}${drop(`do.anpart.${i}`, picks(), key, `Danh mục ${i + 1}`)}<button type="button" class="btn tiny" data-k="do.androp.${i}" aria-label="Bỏ danh mục ${i + 1}">✕</button></p>`).join('')}${btn('do.anadd', '＋ Thêm dòng', 'an-add', d.parts.length >= 12)}`}</div>
      <div class="an-see"><div><b>${esc(d.name || 'Dòng phân tích')}</b><small>${ready ? 'Kế hoạch 12 tháng' : d.tok ? 'Ghép xong công thức để thấy kết quả' : 'Chưa có dòng nào — bấm ＋ Thêm dòng để chọn danh mục'}</small></div><strong>${dong(sum(v))}</strong><span class="an-bars" role="img" aria-label="Kế hoạch theo tháng">${v.map((x) => `<i class="${x < 0 ? 'neg' : ''}" style="height:${2 + 26 * Math.abs(x) / (Math.max(...v.map(Math.abs)) || 1)}px"></i>`).join('')}</span></div>
      <p class="an-ratio"><label>${check('f.ratio', d.ratio, 'Thêm hàng tỷ suất')} Thêm hàng tỷ suất</label>${d.ratio ? `÷ ${drop('f.den', [['', '— Chọn mẫu số —'], ...picks()], d.den, 'Mẫu số')}<b>= ${den > 0 ? pct(sum(v) / den) : '—'}</b>` : ''}</p>
      ${d.rest ? '' : `<p class="fine an-links">${d.tok ? '' : '<span>Cần nhân, chia hay ngoặc?</span>'}<button type="button" class="link" data-k="do.anadv">${d.tok ? 'Về công thức cộng trừ' : 'Chuyển sang công thức nâng cao'}</button>${d.id ? '' : '<button type="button" class="link" data-k="do.anrest">Thêm dòng “Còn lại” tự động</button>'}</p>`}`, foot: `${d.id ? btn('do.andel', '🗑 Xóa dòng', 'danger') : ''}${btn('dlg.close', 'Hủy')}${btn('do.ansave', d.id ? 'Lưu' : 'Thêm dòng', 'main', !ready || (d.ratio && !d.den))}` };
  },
  pltax: (d, m) => ({ h: `Thuế TNDN năm ${YEAR}`, body: `${line('Thuế suất (%)', input('f.tax', d.tax, 'Thuế suất, phần trăm', 5))}<p class="fine">Áp cho cả 12 tháng của kế hoạch và thực đạt năm ${YEAR}. Hiện tại: thuế cả năm <b>${dong(sum(m.t.tax))}</b>, lãi ròng <b>${dong(sum(m.t.net))}</b>.</p><p class="fine">Thuế tính lũy kế trong năm: tháng lỗ có thuế âm để bù vào tháng có lãi.</p>`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.pltax', 'Lưu thuế suất', 'main')}` }),
  plin: (d, m, st) => {
    const real = d.layer === 'real', { lists, n, idx, now, after, made, names } = withNew(d, st.x, ({ to, made }) => { const now = real ? actuals(st.real).rows : compute(st).rows, f = fromFile({ ...d, to }, now, st.closed), next = real ? null : editMany(st, f.lists); return { ...f, now, made, names: Object.fromEntries(LINES.map((l) => [l.id, l.name])), after: next && compute({ ...st, ...next }) }; });
    const moved = n.add + n.change, wrong = d.year && d.year !== YEAR, full = st.x.pl.cat.add.length + made > MOST;
    const what = (r) => [...(r.place ? [['new', '＋ Tạo mới danh mục']] : []), ['', 'Bỏ qua dòng này'], ...ordered(LINES).map((l) => [l.id, `${homeOf(REST[l.group]) === l.id ? 'Gom' : 'Ghép'} vào: ${l.name} · ${GROUPS[l.group]}`])];
    const mode = (k, h, p) => `<button type="button" class="pick-card" data-k="do.plinmode.${k}" aria-pressed="${d.mode === k}"><b>${h}</b><small>${p}</small></button>`, year = (v) => dong(sum(v.map((x) => x ?? 0)));
    return { wide: true, h: '⬇ Xem trước kết quả nhập Excel P&L', body: `<p class="alert ${wrong ? 'warn' : 'ok'}">${wrong ? `⚠ File thuộc <b>Năm ${d.year}</b>, đang nhập vào <b>Năm ${YEAR}</b>. Hãy kiểm tra lại trước khi áp dụng.` : d.year ? `✔ Năm khớp: file thuộc <b>Năm ${d.year}</b>, đang nhập vào <b>Năm ${YEAR}</b>.` : `File không ghi năm. Số sẽ nhập vào <b>Năm ${YEAR}</b>.`}</p><p class="in-to">➡️ <b>Sẽ nhập vào:</b> <b>Năm ${YEAR}</b> · Đơn vị <b>Chính</b></p>
      <div class="two in-info"><div><h4>THÔNG TIN FILE EXCEL</h4><p>Tên file: <b>${esc(d.file)}</b></p><p>Năm dữ liệu: <b>${d.year ?? 'không ghi'}</b></p></div><div><h4>THÔNG TIN HỆ THỐNG</h4><p>Năm đang chọn: <b>${YEAR}</b></p><p>Trạng thái đối chiếu: <b class="${wrong ? 'warn-text' : 'good'}">${wrong ? 'Lệch năm' : d.year ? 'Khớp năm' : 'Chưa rõ năm'}</b></p></div></div>
      <h4>LỚP DỮ LIỆU SẼ GHI</h4><p>Sẽ ghi vào lớp: <b>${real ? 'Thực đạt (cột TĐ)' : 'Kế hoạch (cột KH)'}</b>. <span class="pill">＋${n.add} thêm · ~${n.change} cập nhật · =${n.same} không đổi</span></p>
      <h4>THÔNG BÁO KIỂM TRA (${d.bad.length} LỖI, ${d.strange.filter((r) => !r.place).length} CẢNH BÁO)</h4>${d.bad.length ? `<ul class="alert bad in-bad">${d.bad.slice(0, 8).map((t) => `<li>${esc(t)}</li>`).join('')}${d.bad.length > 8 ? `<li>… và ${d.bad.length - 8} dòng nữa</li>` : ''}</ul><p class="fine">Dòng lỗi không được nhập.</p>` : `<p class="alert ${d.strange.some((r) => !r.place) ? 'warn' : 'ok'}">${d.strange.some((r) => !r.place) ? 'Có dòng không ghi rõ nhóm nên không tạo mới được. Hãy ghép vào một danh mục, hoặc bỏ qua.' : d.strange.length ? `✔ Không phát hiện vấn đề. ${d.strange.length} dòng chưa có trong danh mục, xử lý ở bên dưới.` : '✔ Không phát hiện vấn đề. Tất cả dòng đều khớp danh mục hiện có.'}</p>`}
      <div class="two"><div><h4>CHẾ ĐỘ ÁP DỤNG DỮ LIỆU</h4>${mode('merge', 'Gộp dữ liệu (Merge)', 'Chỉ cập nhật các dòng có trong file, giữ nguyên các dòng khác và các ô để trống.')}${mode('over', 'Thay thế toàn bộ (Overwrite)', `Thay các tháng đã chọn của mọi danh mục bằng dữ liệu từ file (không có trong file sẽ ${real ? 'để trống' : 'về 0'}).`)}</div>
      <div><h4>ÁP DỤNG CHO CÁC THÁNG <button type="button" class="link" data-k="do.plinall">${idx.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}</button></h4><div class="in-months">${ALL.map((i) => `<label>${check(`f.mon.${i}`, d.mon[i], `Tháng ${i + 1}`, real && i < st.closed)} Tháng ${i + 1}${real && i < st.closed ? ' 🔒' : ''}</label>`).join('')}</div></div></div>
      ${d.strange.length ? `<h4>XỬ LÝ DÒNG LẠ (${d.strange.length} DÒNG CHƯA KHỚP DANH MỤC NÀO)</h4><p class="fine">Những dòng này chưa có trong danh mục năm <b>${YEAR}</b>. Mặc định <b>＋ Tạo mới</b>. Muốn gọn hơn: <b>Ghép</b> vào danh mục có sẵn, hoặc <b>Gom</b> vào dòng «… khác» của nhóm. Nhiều dòng về cùng một danh mục thì cộng lại.</p><p class="in-all">${btn('do.plinto.new', 'Tất cả → ＋ Tạo mới')}${btn('do.plinto.rest', 'Tất cả → Gom «… khác»')}</p><div class="scroll plain in-rows in-odd" tabindex="0" role="region" aria-label="Dòng lạ"><table><thead><tr><th>Dòng</th><th>Nhóm</th><th>Danh mục trong file</th><th>Nhãn</th><th>Tổng năm</th><th>Xử lý dòng lạ</th></tr></thead><tbody>${d.strange.map((r, k) => `<tr><td>${r.n}</td><td>${esc(r.group)}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.label || '—')}</td><td>${year(r.vals)}</td><td>${drop(`f.to-${k}`, what(r), d[`to-${k}`], `Xử lý ${r.name}`)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${Object.keys(lists).length ? `<h4>ĐỐI CHIẾU DÒNG SẼ ĐỔI (${Object.keys(lists).length})</h4><div class="scroll plain in-rows" tabindex="0" role="region" aria-label="Các dòng sẽ đổi"><table><thead><tr><th>Danh mục</th>${idx.map((i) => `<th>${MONTHS[i]}</th>`).join('')}<th>Đang có (năm)</th><th>Sau khi nhập (năm)</th></tr></thead><tbody>${Object.entries(lists).map(([id, v]) => { const was = now[id]; return `<tr><td><b>${names[id]}</b>${lineOf(id) ? '' : ' <span class="pill ok">Mới</span>'}</td>${idx.map((i) => `<td class="${Math.abs((v[i] ?? 0) - (was[i] ?? 0)) >= 5e-10 ? 'moved' : ''}">${v[i] === null ? '—' : dong(v[i])}</td>`).join('')}<td>${year(was)}</td><td><b>${year(v)}</b></td></tr>`; }).join('')}</tbody></table></div>` : ''}
      ${after ? `<p>Doanh thu cả năm: <b>${fmt(m.rev, 2)}</b> → <b>${fmt(after.rev, 2)} tỷ</b>. Lãi ròng: <b>${fmt(m.profit, 2)}</b> → <b>${fmt(after.profit, 2)} tỷ</b>.</p>` : real ? '' : `<p class="alert bad">${outOf()}</p>`}${full ? `<p class="alert bad">Tối đa ${MOST} dòng tự thêm. Hãy ghép bớt vào danh mục có sẵn.</p>` : ''}`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.plin', '✔ Áp dụng dữ liệu', 'main', full || !moved || (!real && !after))}` };
  },
};
/** A number copied from Excel: 3.108.000.000, 3,108,000,000, 3108000000 or 350 tr. */
const fromExcel = (s) => (/^\d{1,3}(,\d{3}){2,}(\.\d+)?$/.test(s) ? s.replace(/,/g, '') : s);
export const ACTIONS = {
  plpct(x, a) { const [id, who] = a.split(':'), now = x.pl.pct[id] ?? '', next = now.includes(who) ? now.replace(who, '') : ['p', 'r'].filter((c) => c === who || now.includes(c)).join(''); if (next) x.pl.pct[id] = next; else delete x.pl.pct[id]; },
  pltax(x, _, { ui, state, change }) { const v = parseNum(String(ui.dlg.tax).replace('%', '')); if (v === null || v < 0 || v > 50) { ui.dlg.err = 'Thuế suất phải từ 0 đến 50%.'; return; } x.pl.tax = v; setTax(v / 100); ui.dlg = null; change({}); return `Thuế TNDN ${YEAR}: ${fmt(v, v % 1 ? 1 : 0)}%. Lãi ròng: ${fmt(compute(state).profit, 2)} tỷ.`; },
  anunder(x, k, { ui }) { ui.dlg.under = k; },
  anadd(x, _, { ui }) { ui.dlg.parts.push([ui.dlg.parts.length ? 'c1' : 'r1', ui.dlg.parts.length ? -1 : 1]); },
  ansign(x, i, { ui }) { ui.dlg.parts[i][1] *= -1; },
  anpart(x, a, { ui }) { const [i, key] = a.split('='); if (isKey(key)) ui.dlg.parts[i][0] = key; },
  androp(x, i, { ui }) { ui.dlg.parts.splice(Number(i), 1); },
  anadv(x, _, { ui }) { const d = ui.dlg; if (d.tok) delete d.tok; else d.tok = d.parts.flatMap(([k, s], i) => (i ? [s > 0 ? '+' : '-', k] : s > 0 ? [k] : ['-', k])); },
  antok(x, t, { ui }) { const d = ui.dlg, v = t.replace(/^k=/, ''); if (d.tok?.length < 60 && (OPS.includes(v) || isKey(v))) d.tok.push(v); },
  annum(x, { text }, { ui }) { const d = ui.dlg, v = parseNum(text); if (!String(text).trim()) return; if (v === null || v < 0 || v > 1e6) { d.err = 'Số trong công thức phải từ 0 đến 1.000.000.'; return; } if (d.tok.length < 60) d.tok.push(v); },
  anback(x, _, { ui }) { ui.dlg.tok.pop(); },
  anrest(x, _, ctx) { const d = ctx.ui.dlg; if (x.pl.rows.some((r) => r.rest && r.under === d.under)) { d.err = `Dưới ${UNDER[d.under]} đã có dòng “Còn lại”.`; return; } if (!x.pl.rows.some((r) => r.under === d.under)) { d.err = 'Hãy thêm ít nhất một dòng phân tích trước, rồi mới có phần còn lại.'; return; } Object.assign(d, { rest: true, parts: [], tok: undefined, name: d.name.trim() || 'Còn lại' }); },
  ansave(x, _, { ui, nextId }) { const d = ui.dlg, name = d.name.trim(); if (!name) { d.err = 'Hãy đặt tên cho dòng.'; return; } if (!d.id && x.pl.rows.length >= 20) { d.err = 'Tối đa 20 dòng phân tích.'; return; } const row = { id: d.id || nextId('n', x.pl.rows), name, under: d.under, parts: d.tok ? [] : d.parts, ...(d.tok ? { tok: d.tok } : {}), rest: d.rest, den: d.ratio ? d.den : '' }, i = x.pl.rows.findIndex((r) => r.id === d.id); if (i < 0) x.pl.rows.push(row); else x.pl.rows[i] = row; ui.dlg = null; return `Đã ${i < 0 ? 'thêm' : 'lưu'} dòng “${name}”.`; },
  andel(x, _, { ui }) { x.pl.rows = x.pl.rows.filter((r) => r.id !== ui.dlg.id); ui.dlg = null; return 'Đã xóa dòng phân tích.'; },
  plinmode(x, k, { ui }) { ui.dlg.mode = k; },
  plinall(x, _, { ui, state }) { const d = ui.dlg, free = ALL.filter((i) => d.layer !== 'real' || i >= state.closed), any = free.some((i) => d.mon[i]); for (const i of free) d.mon[i] = !any; },
  plinto(x, k, { ui }) { const d = ui.dlg; d.strange.forEach((r, i) => { d[`to-${i}`] = !r.place ? d[`to-${i}`] : k === 'new' ? 'new' : homeOf(REST[groupAt(r.place)]); }); },
  plin(x, _, { ui, state, m, st, change, open }) {
    const d = ui.dlg, real = d.layer === 'real', { cat, made, lists, n, next } = withNew(d, x, ({ cat, made, to }) => { const f = fromFile({ ...d, to }, real ? actuals(state.real).rows : compute(state).rows, state.closed); return { cat, made, ...f, next: real ? {} : editMany(state, f.lists) }; });
    if (!next) { d.err = outOf(); return; } if (x.pl.cat.add.length + made > MOST) return;
    if (made) { x.pl.cat = cat; setLines(cat); for (const { id } of LINES) state.real[id] ??= Array(12).fill(null); }
    if (real) for (const [id, v] of Object.entries(lists)) state.real[id] = v; else change(next);
    ui.dlg = null; open(real ? '#/thuc-dat' : '#/1/3'); return `Đã nhập ${real ? 'thực đạt' : 'kế hoạch'}: ${n.add} dòng thêm, ${n.change} dòng cập nhật, ${n.same} dòng không đổi.${made ? ` Có ${made} danh mục mới.` : ''}`;
  },
  plpaste(x, { at, text }, { state, m, change }) {
    const [kind, id, month] = at.split('.'), order = ordered(LINES).map((l) => l.id), from = order.indexOf(id), rows = text.replace(/[\r\n]+$/, '').split(/\r?\n/).map((r) => r.split('\t')), now = kind === 'pl' ? m.rows : state.real, lists = {}; let n = 0;
    for (const [r, cells] of rows.entries()) { const to = order[from + r]; if (!to) break; for (const [c, raw] of cells.entries()) { const i = Number(month) + c, s = raw.trim(); if (i > 11 || s === '') continue; if (kind === 'real' && i < state.closed) return `T${i + 1} đã đóng sổ nên chưa dán gì.`; const v = typedCell(state, kind, to, i, fromExcel(s)); if (v === null || v < 0 || v > 1000) return `Ô “${s.slice(0, 30)}” không phải số tiền hợp lệ nên chưa dán gì.`; (lists[to] ??= [...now[to]])[i] = v; n += 1; } }
    if (!n) return 'Chưa có số nào để dán.';
    if (kind === 'real') Object.assign(state.real, lists); else { const next = editMany(state, lists); if (!next) return outOf(); change(next); }
    return `Đã dán ${n} ô vào ${Object.keys(lists).length} dòng.`;
  },
};
export const UI = { grain: 'm', fold: '', oe: '' };
