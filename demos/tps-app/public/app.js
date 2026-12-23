import { setLines, readCats, setTax, compute, start, FEEDS, FEED_LINES, feedRev, revForProfit, parseNum, parseMoney, actuals, sampleActuals, sampleCash, emptyActuals, editCell, LINES, LIMITS, everyLine } from './model.js';
import { fmt } from './charts.js';
import { SCREENS, MENU, screen, overview, checklist } from './views.js';
import { sampleKpis, readKpis } from './kpi.js';
import { LABEL_COLOR, approve, budget, isBudget } from './common.js';
import { seg, esc, btn } from './ui.js';
import { typedCell, samplePlans } from './pnl.js';
import { MODULES, EXTRA, BADGE, ACTIONS, DIALOGS, OPEN, IMPORTS, EXPORTS, firstUi, readExtra, rangeOf, mayBeEmpty } from './modules.js';
import { unread } from './insight.js';
import { fitActual } from './position.js';
import { current, paper, tablesOf, upTo, clean, goodLogo } from './reports.js';
import { xlsx, csv, html, readSheet } from './export.js';
import { pdf, shots } from './pdf.js';

const $ = (id) => document.getElementById(id);
const KEY = 'tps-app-2027', BASE = compute(start());
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const MON = Array.from({ length: 12 }, (_, i) => i);
const inside = (x, [lo, hi]) => typeof x === 'number' && x >= lo && x <= hi;
/** Sample cash balances: the starting forecast plus the profit difference so far. */
const fresh = () => (setLines(), { ...start(), act: { cash: sampleCash(), kpi: Array(6).fill(null) }, real: sampleActuals(), closed: 8, plans: samplePlans(), approved: [{ id: 'goc', from: 0, at: '' }, { id: 'p2', from: 0, at: '' }], trail: [], kpis: sampleKpis(), goal: { dso: 45, dpo: 40, over: 20, recv: 35, dio: 60, turn: 6, inv: 30 }, done: Array(7).fill(true), locked: false, x: readExtra() }); // x: the planning modules' own numbers
const ui = firstUi(); // view choices, not saved
try { ui.rep = sessionStorage.getItem(KEY) ?? ui.rep; } catch { /* storage blocked */ } // the report being edited survives a refresh

// Everything read from storage is checked, because a damaged value would break every screen.
const year = (a, ok = Number.isFinite) => Array.isArray(a) && a.length === 12 && a.every(ok);
const pick = (list) => (rev) => list().filter((l) => rev === undefined || (l.group === 'rev') === rev).map((l) => l.id), lineIds = pick(() => LINES), allIds = pick(everyLine);
function readPlan(o) {
  if (!inside(o?.rev, LIMITS.rev) || !Array.isArray(o.caps) || o.caps.length !== 6 || !o.caps.every((c) => inside(c, LIMITS.cap))) return null;
  const good = (id) => year(o.rw[id], (v) => Number.isFinite(v) && v >= 0), revs = allIds(true), rw = o.rw && revs.some((id) => good(id)) && revs.every((id) => good(id) || o.rw[id] === undefined) ? Object.fromEntries(revs.map((id) => [id, o.rw[id] ?? Array(12).fill(0)])) : null; // a line merged when the plan was saved may be missing
  const feed = Object.fromEntries(Object.entries(FEEDS).filter(([k, parts]) => parts.every((p) => year(o.feed?.[k]?.[p]))).map(([k, parts]) => [k, Object.fromEntries(parts.map((p) => [p, o.feed[k][p]]))]));
  return { rev: o.rev, caps: o.caps, rw, feed, cx: Object.fromEntries(allIds(false).filter((id) => year(o.cx?.[id])).map((id) => [id, o.cx[id]])) };
}
function load(text) { // text: a backup file; without it, this browser's own save
  const s = fresh();
  try {
    const o = JSON.parse(text ?? localStorage.getItem(KEY)) || {};
    setLines(readCats(o.x?.pl?.cat)); Object.assign(s, readPlan(o));
    if (Array.isArray(o.done) && o.done.length === 7) s.done = o.done.map(Boolean);
    s.locked = o.locked === true;
    s.x = readExtra(o.x);
    if (Array.isArray(o.act?.kpi)) s.act.kpi = s.act.kpi.map((_, i) => (Number.isFinite(o.act.kpi[i]) ? o.act.kpi[i] : null));
    const typed = (list) => Array.isArray(list) && list.some(Number.isFinite);
    if (!o.real && (typed(o.act?.rev) || typed(o.act?.cash))) { // a save from before the P&L existed: keep what was typed, not the samples
      const m = compute(s), num = (list, i) => (Number.isFinite(list?.[i]) ? list[i] : null);
      s.real = emptyActuals(); s.closed = 0; s.act.cash = MON.map((i) => num(o.act.cash, i));
      for (const id of lineIds(true)) s.real[id] = MON.map((i) => (num(o.act.rev, i) === null ? null : (m.rows[id][i] / m.t.rev[i]) * o.act.rev[i]));
    }
    if (o.real) {
      s.real = Object.fromEntries([...LINES, ...FEED_LINES.filter((l) => o.real[l.id])].map((l) => [l.id, MON.map((i) => (Number.isFinite(o.real[l.id]?.[i]) ? o.real[l.id][i] : null))]));
      s.act.cash = MON.map((i) => (Number.isFinite(o.act?.cash?.[i]) ? o.act.cash[i] : null));
      const { has } = actuals(s.real);
      s.closed = MON.findIndex((i) => i >= o.closed || !has[i]); if (s.closed < 0) s.closed = 12;
    }
    if (o.real && !o.x?.bs?.real) s.x.bs.real = fitActual({ ...s, a: actuals(s.real) }); // a save from before the actual balance sheet: sample lines that balance with its own results
    if (Array.isArray(o.plans)) s.plans = o.plans.map((p) => ({ ...readPlan(p), id: String(p?.id), name: String(p?.name).slice(0, 60), at: String(p?.at).slice(0, 30), type: ['sua', 'du', 'uoc'].includes(p?.type) ? p.type : 'sua', note: String(p?.note ?? '').slice(0, 160), due: MON.includes(p?.due) ? p.due : null, src: String(p?.src ?? 'Dự báo P&L').slice(0, 30) })).filter((p) => p.rev && /^p\d+$/.test(p.id));
    const real = (id) => id === 'goc' || s.plans.some((p) => p.id === id), short = (v, n) => String(v ?? '').slice(0, n);
    if (typeof o.approved === 'string' && real(o.approved)) s.approved = [{ id: o.approved, from: 0, at: '' }]; // a save from before approvals had a start month
    if (Array.isArray(o.approved)) s.approved = o.approved.filter((a) => a && real(a.id) && MON.includes(a.from)).map((a) => ({ id: a.id, from: a.from, at: short(a.at, 30) })).sort((a, b) => a.from - b.from);
    if (s.approved[0]?.from !== 0) s.approved = fresh().approved;
    if (Array.isArray(o.trail)) s.trail = o.trail.filter((t) => t && typeof t.text === 'string').slice(-60).map((t) => ({ at: short(t.at, 30), text: short(t.text, 200) }));
    if (o.kpis) s.kpis = readKpis(o.kpis);
    if (o.x?.wc?.v !== 2 && o.goal?.recv === 0.8 && o.goal?.inv === 1) o.goal = { ...o.goal, recv: s.goal.recv, inv: s.goal.inv }; // untouched goals from the time the sample debts were tiny
    for (const k of Object.keys(s.goal)) if (o.goal?.[k] === null || (Number.isFinite(o.goal?.[k]) && o.goal[k] >= 0)) s.goal[k] = o.goal[k];
    for (const id of lineIds()) s.real[id] ??= Array(12).fill(null);
  } catch (e) { if (!(e instanceof SyntaxError || e instanceof DOMException)) console.error(e); /* storage blocked or damaged: start from the original plan */ }
  return s;
}
const planOf = ({ rev, caps, rw, cx, feed }) => ({ rev, caps: [...caps], rw, cx, feed });
let state = load();
setTax(state.x.pl.tax / 100);
let shown = planOf(state); // what is on screen; glides toward state
let frame = 0, saved = true;
const save = () => { setTax(state.x.pl.tax / 100); try { localStorage.setItem(KEY, JSON.stringify(state)); saved = true; } catch { saved = false; } };

/** Update el to match html while keeping its elements, so clicks, focus and half-typed numbers survive each animation frame. */
function patch(el, html) { const next = el.cloneNode(false); next.innerHTML = html; morph(el, next); }
function morph(a, b) {
  const from = [...a.childNodes], to = [...b.childNodes];
  to.forEach((n, i) => {
    const o = from[i];
    if (!o) return a.append(n);
    if (o.nodeName !== n.nodeName) return o.replaceWith(n);
    if (n.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
    for (const { name } of [...o.attributes]) if (!n.hasAttribute(name) && name !== 'data-dirty' && !(name === 'open' && o.nodeName === 'DETAILS')) o.removeAttribute(name);
    for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
    if (o.type === 'checkbox') { o.checked = n.hasAttribute('checked'); return; }
    if (o.nodeName === 'SELECT') queueMicrotask(() => { const pick = [...o.options].find((x) => x.hasAttribute('selected')); if (pick) o.value = pick.value; });
    if ((o.nodeName === 'TEXTAREA' || (o.nodeName === 'INPUT' && !['password', 'file'].includes(o.type))) && o.dataset.dirty !== '1' && o.value !== n.value) o.value = n.value;
    if (o.dataset?.rich && o.closest('.rword')?.contains(document.activeElement)) return; // someone is writing here
    morph(o, n);
  });
  from.slice(to.length).forEach((n) => n.remove());
}

let toastTimer;
function say(msg) { $('toast').textContent = msg; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 4000); }

const route = () => {
  const [, a, b] = location.hash.split('/');
  if (a === 'checklist') return { n: 8, tab: 0 };
  const n = Object.hasOwn(MODULES, a) ? a : Number(a), s = MODULES[n] ?? SCREENS[n - 1];
  return s ? { n, tab: s.tabs[Number(b)] ? Number(b) : 0 } : { n: 0, tab: 0 };
};

const VIEWING = [null, 'Kế hoạch: <b>Mục tiêu năm</b>', 'Kỳ: <b>12 tháng</b>', 'Kịch bản: <b>Cơ sở</b>', 'Chi nhánh: <b>🏢 Toàn công ty</b>', 'Mô hình: <b>3 kịch bản</b>', 'Mô-đun: <b>Kế hoạch vận hành</b>', 'Báo cáo: <b>Cân đối</b>'];
const alertCount = () => { const n = unread(compute(state), { ...state, a: actuals(state.real) }).length; return n || ''; };
function drawFrame(n, tab, m) {
  const page = MODULES[n] ?? EXTRA[`${n}/${tab}`];
  patch($('topbar'), `<button type="button" id="menu" data-k="menu" aria-label="Mở menu" aria-controls="side" aria-expanded="${document.body.classList.contains('menu-open')}">☰</button><a class="logo" href="#/" data-k="logo"><i>📊</i><b>TPS</b> App</a><span class="tag">· Hoạch định tài chính & kinh doanh</span>
    <span class="field">Năm: <b>2027</b></span>${page?.labels ? `<label class="field">Nhãn: <select data-k="ui.label"><option value="all" ${ui.label === 'all' ? 'selected' : ''}>Tất cả Nhãn</option>${Object.keys(LABEL_COLOR).map((l) => `<option ${ui.label === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : VIEWING[n] && !page ? `<span class="field">${VIEWING[n]}</span>` : ''}${page?.views ? seg('view', [['both', 'KH & TĐ'], ['plan', 'Kế hoạch'], ['diff', 'Chênh lệch']], ui.view) : ''}${isBudget(m, budget(state)) ? '<span class="field okay">📋 Kế hoạch đã duyệt</span>' : '<a class="field unapproved" href="#/1/4" data-k="toapprove">📋 Chưa phê duyệt kế hoạch</a>'}<span class="status ${state.locked ? '' : 'on'}">${state.locked ? '🔒 Đang khóa' : '● Đã kích hoạt'}</span><a class="gear" href="#/cai-dat" data-k="gear"><span aria-hidden="true">⚙️</span> Cài đặt</a><button type="button" data-k="lock" aria-pressed="${state.locked}">${state.locked ? '🔓 Mở khóa' : '🔒 Khóa'}</button>`);
  const item = (href, k, icon, name, on, num = '') => `<a href="${href}" data-k="${k}" ${on ? 'aria-current="page"' : ''}><span>${icon}</span>${name}${num && `<i class="count" title="${k === 'navcanh-bao' ? 'Cảnh báo chưa xem' : 'Việc cần chú ý'}">${num}</i>`}</a>`;
  patch($('side'), item('#/', 'nav0', '🏁', '7 việc cần làm', n === 0) + item('#/checklist', 'nav8', '✅', 'Checklist 2027', n === 8)
    + MENU.map(([name, items]) => `<h2><span>${name.split(' ')[0]}</span>${name.slice(name.indexOf(' ') + 1)}</h2>${items.filter((k) => !state.x.set.off[k]).map((k) => {
      const s = MODULES[k] ?? SCREENS[k - 1]; return item(k === 7 ? '#/7/4' : `#/${k}`, `nav${k}`, s.ico ?? s.icon, s.menu, n === k, k === 'canh-bao' ? alertCount() : BADGE[k]?.(state) || '');
    }).join('')}`).join(''));
}

function drawTarget() { // built once; later updates only touch values, so typing and dragging are never interrupted
  $('target').innerHTML = `<div class="dial"><label for="rev">🎯 Doanh thu đích</label><span class="big-in"><input id="rev" type="text" inputmode="decimal" data-k="rev"> tỷ</span></div>
    <div class="slide"><input id="slider" type="range" min="120" max="300" step="0.5" data-k="slider" aria-label="Kéo để đổi doanh thu đích"><p><button type="button" data-k="less">−10%</button><button type="button" data-k="base">Kế hoạch gốc</button><button type="button" data-k="more">+10%</button></p></div>
    <div class="dial green"><label for="profit">💰 Lợi nhuận đích</label><span class="big-in"><input id="profit" type="text" inputmode="decimal" data-k="profit"> tỷ</span></div>
    <ul class="impact" id="impact" aria-label="Các màn đổi theo"></ul>`;
}
function syncTarget(m) {
  const set = (id, v) => { if (document.activeElement !== $(id) || $(id).dataset.dirty !== '1') $(id).value = v; };
  set('rev', fmt(m.rev)); set('profit', fmt(m.profit, 2));
  $('slider').value = m.rev; $('slider').setAttribute('aria-valuetext', `${fmt(m.rev)} tỷ`);
  document.querySelectorAll('#target input, #target button').forEach((e) => (e.disabled = state.locked));
  const chip = (n, name, a, b, better) => `<li><a href="#/${n}" data-k="imp${n}" class="${a === b ? '' : better ? 'up' : 'down'}"><small>${name}</small><b>${a === b ? b : `<s>${a}</s> ${b}`}</b></a></li>`;
  const r = (x) => (x === null ? 'âm vốn' : fmt(x, 2)), v = (x) => fmt(x * 100) + '%';
  patch($('impact'), chip(2, 'Tháng cần vốn', String(BASE.needMonths.length), String(m.needMonths.length), m.needMonths.length < BASE.needMonths.length)
    + chip(3, 'Biên an toàn', v(BASE.safety), v(m.safety), m.safety > BASE.safety)
    + chip(4, 'Khách mới', fmt(BASE.kpi.customers, 0), fmt(m.kpi.customers, 0), m.kpi.customers > BASE.kpi.customers)
    + chip(5, 'Lãi cơ sở', fmt(BASE.paths.base[12]), fmt(m.paths.base[12]), m.extra > 0)
    + chip(6, 'Doanh số lưới', fmt(BASE.opsTotal.sales), fmt(m.opsTotal.sales), m.rev > BASE.rev)
    + chip(7, 'Nợ / Vốn chủ', r(BASE.ratio), r(m.ratio), m.ratio !== null && m.ratio < BASE.ratio));
}

function draw() {
  const { n, tab } = route(), m = compute(shown);
  drawFrame(n, tab, m);
  $('target').hidden = n === 0 || n === 8 || !!(MODULES[n] ?? EXTRA[`${n}/${tab}`])?.own;
  if (!$('target').hidden) syncTarget(m);
  document.documentElement.style.setProperty('--stick', `${52 + ($('target').hidden ? 0 : $('target').offsetHeight)}px`);
  const main = $('main');
  const css = getComputedStyle(main), w = Math.floor(main.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)) - 40;
  patch(main, (n === 0 ? overview() : n === 8 ? checklist(state) : screen(n, m, { ...state, ui }, tab, Math.max(260, w)))
    + `<p class="foot">Số liệu minh họa. Công thức liên kết đơn giản, không phải tư vấn kế toán. ${saved ? 'Thay đổi được lưu trên trình duyệt này.' : 'Trình duyệt đang chặn lưu, thay đổi sẽ mất khi đóng trang.'}</p>`);
  drawDialog(m); drawWires();
  try { sessionStorage.setItem(KEY, ui.rep); } catch { /* storage blocked */ }
}
/** The open dialog lives in ui.dlg; a native <dialog> keeps focus inside and closes on Esc. */
function drawDialog(m) {
  const box = $('dlg'), d = ui.dlg;
  if (!d) { if (box.open) box.close(); return box.replaceChildren(); }
  const v = DIALOGS[d.kind](d, m, { ...state, a: actuals(state.real), ui });
  box.className = v.side ? 'side-dlg' : v.wide ? 'wide-dlg' : '';
  box.setAttribute('aria-label', v.name ?? 'Hộp thoại');
  patch(box, `<header><h2>${v.h}</h2><button type="button" data-k="dlg.close" aria-label="Đóng">✕</button></header><div class="dlg-body">${v.body}</div><footer>${d.err ? `<p class="bad" role="alert">${d.err}</p>` : ''}${v.foot ?? ''}</footer>`);
  if (!box.open) box.showModal();
}
$('dlg').addEventListener('close', () => { if (ui.dlg) { ui.dlg = null; draw(); } });
/** Arrows between the cards of the strategy map: they need the cards' real places on screen. */
function drawWires() {
  const svg = $('wires'); if (!svg) return;
  const o = svg.getBoundingClientRect(), at = (id) => $(`goal-${id}`)?.getBoundingClientRect();
  svg.innerHTML = svg.dataset.links.split(' ').filter(Boolean).map((l) => {
    const [a, b] = l.split('>').map(at); if (!a || !b) return '';
    const up = a.top >= b.bottom - 4, down = b.top >= a.bottom - 4, x1 = a.left + a.width / 2 - o.left, x2 = b.left + b.width / 2 - o.left;
    const y1 = (up ? a.top - 2 : down ? a.bottom + 2 : a.top - 2) - o.top, y2 = (up ? b.bottom + 3 : down ? b.top - 3 : b.top - 3) - o.top, s = up ? 1 : down ? -1 : -1;
    const bend = up || down ? (y1 - y2) / 2 : 26, c1 = up || down ? y1 - bend : y1 - 26, c2 = up || down ? y2 + bend : y2 - 26;
    return `<path d="M${x1} ${y1}C${x1} ${c1} ${x2} ${c2} ${x2} ${y2}M${x2 - 4} ${y2 + 5 * s}L${x2} ${y2}L${x2 + 4} ${y2 + 5 * s}"/>`;
  }).join('');
}

/** Save the new plan and glide every number and chart to it. */
function change(next, glide = true) {
  Object.assign(state, next); save();
  $('main').classList.remove('enter');
  cancelAnimationFrame(frame);
  const from = shown, to = planOf(state);
  if (!glide || calm.matches) { shown = to; return draw(); }
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, Math.max(0, (now - t0) / 550)), e = 1 - (1 - p) ** 3, mix = (a, b) => a + (b - a) * e;
    shown = p === 1 ? to : { ...to, rev: mix(from.rev, to.rev), caps: to.caps.map((c, i) => mix(from.caps[i], c)) };
    draw();
    if (p < 1) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
const keep = (x, [lo, hi], name) => { const y = Math.min(hi, Math.max(lo, x)); if (y !== x) say(`${name} chỉ nhận từ ${lo} đến ${hi} tỷ. Đã đổi thành ${fmt(y)} tỷ.`); return y; };

/** Clear or fill one month of revenue actuals, split over the lines the way the plan is. */
function setMonthRevenue(i, x) {
  const m = compute(state);
  for (const id of lineIds(true)) state.real[id][i] = x === null ? null : (m.t.rev[i] > 0 ? m.rows[id][i] / m.t.rev[i] : 1 / 6) * x;
}
/** Store one number of a planning module; the address looks like ops-plan-lead-3. */
function put(address, value) { const path = address.split('-'), last = path.pop(); path.reduce((o, k) => o[k], state.x)[last] = value; save(); }
function commit(el) {
  const k = el.dataset.k, [kind, a, b] = k.split('.');
  el.dataset.dirty = '';
  if (kind === 'ui') { ui[a] = el.value; return draw(); }
  if (kind === 'f') { ui.dlg[a] = el.value; ui.dlg.err = ''; return draw(); }
  if (state.locked) return draw();
  if (kind === 'cell') return act('do', a, { at: b, text: el.value }); // a typed cell that an action checks and stores
  if (kind === 't') { put(a, el.value.trim().slice(0, el.maxLength > 0 ? el.maxLength : 120)); return draw(); }
  if (kind === 'text') {
    const box = a === 'rep' ? current(state.x, ui.rep) : state.x[a], v = el.value.trim().slice(0, el.maxLength);
    box[b] = v || (b === 'name' || b === 'company' ? box[b] : ''); if (a === 'rep') box.ed = stamp(); save(); return draw();
  }
  if (kind === 'pname') { const p = state.plans.find((q) => q.id === a); p.name = el.value.trim().slice(0, 60) || p.name; save(); return draw(); }
  if (kind === 'pnote') { (a === 'goc' ? state.x.pl : state.plans.find((q) => q.id === a)).note = el.value.trim().slice(0, 160); save(); return draw(); }
  if (kind === 'sname') { const s = state.x.scn.find((q) => q.id === a); s.name = el.value.trim().slice(0, 60) || s.name; save(); return draw(); }
  if (kind === 'x' && el.value.trim() === '' && mayBeEmpty(a.split('-'))) { put(a, null); return draw(); }
  if (kind === 'xd') { // a planning number typed in đồng and kept in triệu (b = 'tr') or tỷ
    const path = a.split('-'), empty = el.value.trim() === '', v = empty ? 0 : parseMoney(el.value), n = v === null ? null : Number((v * (b === 'tr' ? 1000 : 1)).toFixed(9)), [lo, hi] = rangeOf(path);
    if (empty && mayBeEmpty(path)) put(a, null); else if (n === null) say('Hãy nhập đủ số đồng, hoặc gõ tắt: 350 tr, 3,5 tỷ.'); else if (n < lo || n > hi) say('Số tiền này nằm ngoài mức cho phép.'); else put(a, n);
    return draw();
  }
  const shut = (kind === 'act' && a === 'rev' && Number(b) < state.closed) || (kind === 'real' && Number(b) < state.closed);
  if (shut) { say('Tháng này đã đóng sổ. Mở lại ở thẻ Đóng sổ tháng để sửa.'); return draw(); }
  if ((kind === 'act' || kind === 'real') && el.value.trim() === '') { if (k.startsWith('act.rev')) setMonthRevenue(b, null); else (kind === 'act' ? state.act : state.real)[a][b] = null; save(); return draw(); }
  if (kind === 'pl' || kind === 'real') {
    const v = typedCell(state, kind, a, Number(b), el.value), row = kind === 'real' ? state.real[a] : compute(state).rows[a];
    if (v === null) { say('Hãy nhập đủ số đồng, hoặc gõ tắt: 350 tr, 3,5 tỷ. Dòng chi phí nhận cả % doanh thu, ví dụ 7%.'); return draw(); }
    if (v < 0 || v > 1000) { say('Hãy nhập số từ 0 đến 1.000 tỷ.'); return draw(); }
    if (row[b] !== null && Math.abs(row[b] - v) < 6e-10) return draw(); // same amount, only shown rounded
    if (kind === 'real') { state.real[a][b] = v; save(); return draw(); }
    const next = editCell(state, a, Number(b), v);
    if (!next) { say(`Doanh thu cả năm phải từ ${LIMITS.rev[0]} đến ${LIMITS.rev[1]} tỷ, nên ô này chưa đổi.`); return draw(); }
    const was = compute(state); change(next); const now = compute(state);
    return say(next.rw ? `Doanh thu đích: ${fmt(was.rev)} → ${fmt(now.rev)} tỷ. Lãi ròng: ${fmt(now.profit, 2)} tỷ.` : `Lãi ròng: ${fmt(was.profit, 2)} → ${fmt(now.profit, 2)} tỷ.`);
  }
  if (kind === 'goal' && el.value.trim() === '') { state.goal[a] = null; save(); return draw(); }
  const x = kind === 'goal' && (a === 'recv' || a === 'inv') ? parseMoney(el.value) : parseNum(el.value);
  if (x === null && kind === 'goal') { say('Hãy nhập một số. Với tiền, gõ đủ số đồng hoặc gõ tắt: 800 tr, 1,5 tỷ.'); return draw(); }
  if (x === null) { say('Hãy nhập một số, ví dụ 208,5'); return draw(); }
  if (Math.abs(x) > 1e9) { say('Số này quá lớn.'); return draw(); }
  if (kind === 'x') {
    const [lo, hi] = rangeOf(a.split('-'));
    if (x < lo || x > hi) say(`Ô này chỉ nhận từ ${fmt(lo, 0)} đến ${fmt(hi, 0)}.`); else put(a, x);
    return draw();
  }
  if (kind === 'goal') { if (x < 0) say('Mục tiêu phải từ 0 trở lên.'); else { state.goal[a] = x; save(); } return draw(); }
  if (k.startsWith('act.rev')) { if (x < 0) say('Hãy nhập số từ 0 trở lên.'); else { setMonthRevenue(b, x); save(); } return draw(); }
  if (k === 'rev') return x === Number(compute(state).rev.toFixed(1)) ? draw() : change({ rev: keep(x - feedRev(state), LIMITS.rev, 'Doanh thu đích') });
  if (k === 'profit') {
    if (x === Number(compute(state).profit.toFixed(2))) return draw();
    const rev = revForProfit(x, state), got = compute({ ...state, rev }).profit;
    say(Math.abs(got - x) > 0.005 ? `Doanh thu chỉ nhận từ ${LIMITS.rev[0]} đến ${LIMITS.rev[1]} tỷ, nên lợi nhuận dừng ở ${fmt(got, 2)} tỷ.` : `Để lãi ${fmt(x, 2)} tỷ, cần doanh thu ${fmt(rev + feedRev(state))} tỷ.`);
    return change({ rev });
  }
  if (kind === 'cap') return change({ caps: state.caps.map((c, i) => (i === Number(a) ? keep(x, LIMITS.cap, 'Trần ngân sách') : c)) });
  if (kind === 'act') { state.act[a][b] = x; save(); draw(); }
}

const menu = (open) => { document.body.classList.toggle('menu-open', open); $('menu')?.setAttribute('aria-expanded', open); };
document.addEventListener('input', (e) => { 
  const el = e.target, [kind, k] = (el.dataset.k ?? '').split('.');
  if (el.id === 'slider') { ui.del = ''; change({ rev: keep(Number(el.value) - feedRev(state), LIMITS.rev, 'Doanh thu đích') }, false); }
  else if (kind === 'x' && el.type === 'range') { ui.del = ''; put(k, Number(el.value)); draw(); }
  else if (kind === 'sim') { ui.sim[k] = Number(el.value); draw(); }
  else if (el.type === 'search') { ui[k] = el.value; ui[`${k[0]}p`] = 0; draw(); }
  else if (el.matches('input[type=text], textarea')) el.dataset.dirty = '1';
});
document.addEventListener('change', (e) => { const kind = e.target.dataset.k; if (e.target.matches('input[type=text], textarea')) commit(e.target); else if (kind === 'restore') readBackup(e.target.files[0]); else if (kind) pickOne(e.target, ...kind.split('.')); });
/** Checkboxes, selects and file boxes. */
function pickOne(el, kind, a, b) {
  if (kind === 'logo') return readLogo(el);
  if (kind === 'ink') return act('do', 'repcolor', el.value);
  if (el.type === 'file') return readTable(a, el);
  if (el.type === 'checkbox') {
    if (kind === 'do') return act('do', a, `${b}=${el.checked ? 1 : 0}`);
    if (kind === 'pick') { const l = (ui.pick[a] ??= {}); for (const id of b.split(',')) if (el.checked) l[id] = true; else delete l[id]; }
    if (kind === 'f') { if (b === undefined) ui.dlg[a] = el.checked; else for (const id of b.split(',')) ui.dlg[a][id] = el.checked; ui.dlg.err = ''; }
    return draw();
  }
  if (!el.matches('select, input[type=date], input[type=month]')) return;
  if (kind === 'do') return act('do', a, `${b}=${el.value}`);
  if (kind === 'f') { ui.dlg[a] = el.value; ui.dlg.err = ''; } else { ui[a] = el.value; ui[`${a[0]}p`] = 0; }
  draw();
}
/** A logo is redrawn at most 320 px wide, so the browser's small storage is not filled by a photo. */
async function readLogo(el) {
  const file = el.files[0], r = current(state.x, ui.rep); if (!file) return;
  try {
    const img = await createImageBitmap(file), z = Math.min(1, 320 / img.width, 160 / img.height), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(img.width * z)), height: Math.max(1, Math.round(img.height * z)) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    if (!(r.logo = goodLogo(c.toDataURL('image/png')))) throw 0;
    r.ed = stamp(); save();
  } catch { say('Không đọc được ảnh này. Hãy dùng ảnh PNG, JPG hoặc WebP.'); }
  el.value = ''; draw();
}
/** The preview of a module's own sample file, so the import can be tried without a file. Null when the sample has no usable row. */
function trySample(name) {
  for (const b of name === 'pnl' || name === 'real' ? ['try'] : ['blank', '']) try {
    const t = EXPORTS[name](state.x, ui, b, context()), { head, rows } = t.tables[0], d = { kind: 'import', name, file: `${t.file}.xlsx`, ...IMPORTS[name].read([head, ...rows], state.x, context()) };
    if (d.rows?.length || d.strange?.length) return d;
  } catch (e) { if (!e.friendly) console.error(e); }
  return null;
}
OPEN.xin = (x, name) => ({ name });
DIALOGS.xin = ({ name }) => {
  const t = EXPORTS[name] && EXPORTS[name](state.x, ui, 'blank', context()).tables[0], heads = (t?.head ?? []).map((h) => esc(h.t ?? h));
  return { h: '⬇ Nhập Excel', body: `${t ? `<p class="in-to">➡️ <b>Sẽ nhập vào:</b> <b>${esc(t.name)}</b></p>` : ''}
    <label class="dropzone" data-dropfile="${name}"><i>📥</i><b>Chọn tệp Excel, hoặc kéo tệp vào đây</b><small>Nhận .xlsx và .csv. Chưa ghi gì cho đến khi bạn xem trước và bấm áp dụng.</small><span class="btn main">Chọn tệp…</span><input type="file" accept=".xlsx,.csv" data-k="in.${name}" aria-label="Chọn tệp Excel"></label>
    ${t ? `<div class="in-help"><p><b>Chưa có tệp?</b><small>Tải tệp mẫu, điền số rồi nhập lại. Cột trong mẫu: ${heads.slice(0, 6).join(', ')}${heads.length > 6 ? `… (${heads.length} cột)` : ''}.</small></p>${btn(`xls.${name}.blank`, '📄 Tải file mẫu', 'blue')}<p><b>Muốn xem trước cách hoạt động?</b><small>Mở cửa sổ xem trước với dữ liệu mẫu có sẵn.</small></p>${btn(`xtry.${name}`, '👁 Xem thử với dữ liệu mẫu')}</div>` : ''}`, foot: btn('dlg.close', 'Hủy') };
};
/** Read a filled-in Excel or CSV file and show what will change; nothing is saved until the person confirms. */
async function readTable(name, el) { // el: a file box, or files dropped on the window
  const file = el.files[0]; if (!file) return;
  try { ui.dlg = { kind: 'import', name, file: file.name, ...IMPORTS[name].read(await readSheet(file), state.x, context()) }; } catch (e) { const t = e.friendly ?? 'Không đọc được tệp này. Hãy dùng file mẫu (.xlsx hoặc .csv).'; if (ui.dlg) ui.dlg.err = t; else say(t); }
  el.value = ''; draw();
}
// Retyping the same number fires no change event, so the mark is also cleared on leaving the box.
document.addEventListener('focusout', (e) => { if (e.target.dataset?.dirty === '1') { e.target.dataset.dirty = ''; draw(); } });
// Writing in a report: saved while typing, cleaned, and drawn again only after leaving the box.
let caret = null;
const writing = () => document.activeElement?.closest?.('[data-rich]');
function keepText(el) { const r = current(state.x, ui.rep), b = r?.blocks.find((x) => x.id === el.dataset.rich); if (!b || state.locked) return; b.text = clean(el.innerHTML).slice(0, 12000); r.ed = stamp(); save(); }
document.addEventListener('input', (e) => { const el = e.target.closest?.('[data-rich]'); if (el) keepText(el); });
document.addEventListener('selectionchange', () => { const el = writing(), s = getSelection(); if (el && s.rangeCount) caret = { el, at: s.getRangeAt(0).cloneRange() }; });
document.addEventListener('focusout', (e) => { const box = e.target.closest?.('.rword'); if (box && !box.contains(e.relatedTarget)) { caret = null; queueMicrotask(draw); } });
document.addEventListener('mousedown', (e) => { if (e.target.closest('[data-cmd]')) e.preventDefault(); }); // keep the selected words selected
document.addEventListener('click', (e) => {
  const cmd = e.target.closest('[data-cmd]')?.dataset.cmd; if (!cmd) return;
  const el = e.target.closest('.rword').querySelector('[data-rich]'), cut = cmd.indexOf(':'), key = !writing();
  if (key) { const at = caret?.el === el && caret.at; el.focus(); if (at) { getSelection().removeAllRanges(); getSelection().addRange(at); } }
  document.execCommand('styleWithCSS', false, true); document.execCommand(cut < 0 ? cmd : cmd.slice(0, cut), false, cut < 0 ? null : cmd.slice(cut + 1)); keepText(el);
});
document.addEventListener('paste', (e) => { if (!e.target.closest?.('[data-rich]')) return; e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
// A row copied from Excel fills the cells to the right of the one it is pasted in, and the lines below it.
document.addEventListener('paste', (e) => {
  const k = e.target.dataset?.k ?? '', text = e.clipboardData?.getData('text/plain') ?? '';
  if (!/^(pl|real|cell\.cfset)\./.test(k) || !/[\t\n]/.test(text.replace(/[\r\n]+$/, ''))) return;
  e.preventDefault(); e.target.dataset.dirty = ''; e.target.blur();
  act('do', k.startsWith('cell') ? 'cfpaste' : 'plpaste', { at: k, text });
});
// A drop-down menu closes after a choice, a click elsewhere or Esc; it stays open while a button asks for a second click.
const shutMenus = (but) => document.querySelectorAll('details.menu[open]').forEach((d) => { if (d !== but) d.open = false; });
document.addEventListener('click', (e) => { const inside = e.target.closest('details.menu'); shutMenus(inside); if (e.target.closest('details.menu button') && !ui.del) shutMenus(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const d = document.querySelector('details.menu[open]'); if (d) { d.open = false; d.querySelector('summary').focus(); } } });
const jump = (id) => { const el = document.querySelector('.rdesk')?.querySelector(`#sec-${id}, .rtoc`); (document.getElementById(`sec-${id}`) ?? el)?.scrollIntoView({ block: 'nearest', behavior: 'auto' }); const box = document.querySelector('.rdesk'), at = document.getElementById(`sec-${id}`) ?? el?.closest('.page'); if (box && at) box.scrollTop += at.getBoundingClientRect().top - box.getBoundingClientRect().top - 12; };
// The first click on a number selects all of it, so typing replaces the old value.
let justFocused = null;
document.addEventListener('focusin', (e) => (justFocused = e.target));
document.addEventListener('click', (e) => { if (e.target === justFocused && e.target.matches('input[type=text]')) e.target.select(); justFocused = null; });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input[type=text]')) e.target.blur(); if (e.key === 'Escape') menu(false); });
document.addEventListener('click', (e) => {
  if (e.target.id === 'scrim') return menu(false);
  if (e.target.matches('.skip')) { e.preventDefault(); return $('main').focus(); }
  const link = e.target.closest('a[data-k^="ui."]'), jump = link?.dataset.k.split('.'); // a link that also picks what the next page shows
  if (jump) { ui[jump[1]] = jump[2]; if (link.hash === location.hash) draw(); } // same page: no hashchange, so draw here
  const tip = e.target.closest('span.tip[title]'); if (tip) return say(tip.title); // a finger cannot hover
  const k = e.target.closest('button')?.dataset.k;
  const was = ui.del;
  if (k !== ui.armed) ui.del = ''; // a second click counts only right after the first one on the same button
  ui.armed = k;
  if (!k) return was && draw();
  if (k === 'menu') return menu(!document.body.classList.contains('menu-open'));
  if (k === 'lock') { state.locked = !state.locked; save(); draw(); return say(state.locked ? 'Đã khóa. Không sửa được số.' : 'Đã mở khóa.'); }
  if (k === 'less' || k === 'more') return change({ rev: keep(Number((state.rev * (k === 'more' ? 1.1 : 0.9)).toFixed(1)), LIMITS.rev, 'Doanh thu đích') });
  if (k === 'base') {
    const typed = state.rw || Object.keys(state.cx).length, fed = Object.keys(state.feed ?? {}).length;
    if ((typed || fed) && !sure('base')) return say(`Bảng P&L đang có ${[typed && 'ô sửa tay', fed && 'số chuyển từ Dự án hoặc Bán & Cung ứng'].filter(Boolean).join(' và ')}. Bấm lần nữa để bỏ hết và về kế hoạch gốc.`);
    change(start()); return say('Đã về kế hoạch gốc: doanh thu 208,5 tỷ, 6 trần chi và bảng P&L ban đầu.');
  }
  if (k.startsWith('done.')) { const i = Number(k.slice(5)); state.done[i] = !state.done[i]; save(); return draw(); }
  act(...k.split('.'));
});
const stamp = () => new Date().toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
/** Delete buttons ask for a second click. */
const sure = (id) => { if (ui.del === id) { ui.del = ''; return true; } ui.del = id; draw(); return false; };
const nextId = (letter, list) => letter + (1 + Math.max(0, ...list.map((x) => Number(x.id.slice(1)))));
const context = () => ({ stamp, planOf, nextId, m: compute(state), st: { ...state, a: actuals(state.real), ui } });
function act(kind, a, b) {
  if (kind === 'ui') { ui[a] = b; return draw(); }
  if (kind === 'jump') return jump(a);
  if (kind === 'dlg') { ui.dlg = a === 'close' ? null : { kind: a, ...OPEN[a]?.(state.x, b, ui) }; ui.del = ''; return draw(); }
  if (kind === 'xtry') { const d = trySample(a); if (d) ui.dlg = d; else ui.dlg.err = 'Phần này chưa có tệp mẫu để xem thử. Hãy chọn tệp của bạn.'; return draw(); }
  if (kind === 'xls') { const t = EXPORTS[a](state.x, ui, b, context()); give(xlsx(t.tables), `${t.file}.xlsx`); return say(`Đã tải tệp ${t.file}.xlsx.`); }
  if (kind === 'mon') { if (a === 'all') ui.months.fill(true); else { ui.months[a] = !ui.months[a]; if (!ui.months.some(Boolean)) { ui.months[a] = true; say('Cần chọn ít nhất một tháng.'); } } return draw(); }
  if (kind === 'sim') { ui.sim = { p: 0, v: 0, f: 0 }; return draw(); }
  if (kind === 'out') return download(a, b);
  if (kind === 'data' && a === 'drop') { ui.file = null; return draw(); }
  if (state.locked) return say('Đang khóa. Mở khóa ở góc trên để sửa.');
  if (kind === 'do') { const msg = ACTIONS[a](state.x, b, { ...context(), ui, sure, change, state, imports: IMPORTS, open: (h) => (location.hash = h) }); save(); draw(); if (msg) say(msg); if (ui.jump) { jump(ui.jump); ui.jump = ''; }
    if (a === 'repup' || a === 'repdown') [a, a === 'repup' ? 'repdown' : 'repup'].map((k) => $('main').querySelector(`[data-k="do.${k}.${b}"]`)).find((x) => x && !x.disabled)?.focus(); // stay on the part that moved
    if (!ui.dlg && document.activeElement === document.body) $('main').focus({ preventScroll: true }); return; }
  if (kind === 'data') {
    if (a === 'reset' && !sure('reset')) return;
    setTax(0.2); // the samples are worked out at the standard rate; save() then sets the loaded one
    state = a === 'reset' ? fresh() : load(ui.file.text); shown = planOf(state); ui.file = null; ui.rep = ''; save(); draw();
    return say(a === 'reset' ? 'Đã về số mẫu ban đầu.' : 'Đã khôi phục từ bản sao lưu.');
  }
  if (kind === 'plan') {
    const p = b === 'goc' ? { name: 'Kế hoạch mẫu 2027', ...start() } : state.plans.find((q) => q.id === b);
    if (a === 'clean') { change({ rw: null, cx: {} }); return say(`Đã bỏ các ô sửa tay. Doanh thu đích vẫn là ${fmt(state.rev)} tỷ.`); }
    if (a === 'unok') { const left = approve(state.approved, b, null); if (!left) return say('Gỡ bản này thì đầu năm không còn ngân sách. Hãy duyệt bản khác từ T1 trước.'); state.approved = left; state.trail.push({ at: stamp(), text: `Gỡ duyệt “${p.name}”` }); save(); draw(); return say(`Đã gỡ duyệt “${p.name}”.`); }
    if (a === 'del' && state.approved.some((q) => q.id === b)) return say('Bản đang được duyệt. Hãy gỡ duyệt trước khi xóa.');
    if (a === 'del' && sure(b)) { state.plans = state.plans.filter((q) => q.id !== b); if (state.x.pl.cur === b) state.x.pl.cur = 'goc'; save(); draw(); return say(`Đã xóa “${p.name}”.`); }
    return;
  }
  if (kind === 'real') {
    if (!sure('real')) return; state.real = emptyActuals(); state.act.cash = Array(12).fill(null);
    state.closed = 0; save(); draw(); return say('Đã xóa thực đạt và số dư tiền thực đạt. Các tháng đã mở lại.');
  }
  if (kind === 'close') { state.closed += a === 'next' ? 1 : -1; save(); draw(); return say(a === 'next' ? `Đã đóng sổ T${state.closed}.` : `Đã mở lại T${state.closed + 1}.`); }
}
/** Check a backup file and show what is in it; nothing changes until the person confirms. */
async function readBackup(file) {
  if (!file) return;
  try {
    if (file.size > 5e6) throw 0;
    const text = await file.text(), o = JSON.parse(text);
    if (!readPlan(o) || !o.x) throw 0;
    ui.file = { text, name: file.name, rev: o.rev, reports: load(text).x.rep.list.length }; draw();
  } catch { say('Tệp này không phải bản sao lưu của TPS App.'); }
}
function give(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
/** Every download works while locked, because nothing changes. */
async function download(kind, id) {
  if (kind === 'json') { give(new Blob([JSON.stringify(state)], { type: 'application/json' }), 'tps-app-sao-luu.json'); return say('Đã tải bản sao lưu.'); }
  const r = current(state.x, id), st = { ...state, a: actuals(state.real), ui }, m = compute(state), file = r.name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'bao-cao';
  const locked = (kind === 'pdf' || kind === 'html') && ui.dlg?.lock, pass = locked ? $('pass')?.value ?? '' : '';
  if (locked && pass.length < 8) { ui.dlg.err = 'Mật khẩu cần ít nhất 8 ký tự.'; draw(); return $('pass')?.focus(); }
  if (locked && kind === 'pdf' && /[^ -~]/.test(pass)) { ui.dlg.err = 'Mật khẩu PDF cần viết không dấu: một số máy không mở được mật khẩu có dấu.'; draw(); return $('pass')?.focus(); }
  if (locked && pass !== $('pass2')?.value) { ui.dlg.err = 'Hai mật khẩu chưa giống nhau.'; draw(); return $('pass2')?.focus(); }
  const styles = async () => (await Promise.all(['styles.css', 'money.css', 'reports.css'].map(async (f) => (await fetch(f)).text()))).join('\n').replace(/@font-face\s*{[^}]*}/g, '');
  if (kind === 'pdf' && !locked) { ui.dlg = null; draw(); $('sheet').innerHTML = paper(r, m, st, { print: true }); const was = document.title; document.title = file; print(); document.title = was; return; }
  if (kind === 'pdf') {
    say('Đang tạo file…');
    try { give(await pdf(await shots(paper(r, m, st, { print: true }), await styles()), pass), 'bao-cao-co-mat-khau.pdf'); ui.dlg = null; draw(); return say('Đã tải file PDF có mật khẩu.'); }
    catch { return say('Trình duyệt này chưa tạo được PDF có mật khẩu. Hãy thử Chrome, hoặc dùng nút HTML.'); }
  }
  if (kind === 'html') {
    say('Đang tạo file…');
    try {
      const css = await styles(), more = upTo(r, m, st);
      const body = `<div class="rtools"><button type="button" id="in">🖨 In / Lưu PDF</button></div>${paper(r, m, st, { links: true }).replace(/<\/div>$/, `${more.html}</div>`)}`;
      give(await html(r.name, body, css, pass, more.script), pass ? 'bao-cao-co-mat-khau.html' : `${file}.html`);
      ui.dlg = null; draw(); return say(pass ? 'Đã tải file HTML có mật khẩu.' : 'Đã tải file HTML.');
    } catch { return say('Chưa tạo được file. Hãy thử lại.'); }
  }
  const tables = tablesOf(r, m, st);
  if (!tables.length) return say('Báo cáo này chưa có bảng số để xuất.');
  give(kind === 'xlsx' ? xlsx(tables) : csv(tables), `${file}.${kind}`); say(`Đã tải file ${kind === 'xlsx' ? 'Excel' : 'CSV'}: ${tables.length} bảng.`);
}
addEventListener('afterprint', () => $('sheet').replaceChildren()); // so Ctrl+P prints the page on screen, not an old report
// data-drag and data-drop hold "action:id"; dropping runs that action with "from>to".
let dragged = '';
const landing = (e) => { const want = `${dragged.split(':')[0]}:`; for (let el = e.target.closest?.('[data-drop]'); el; el = el.parentElement?.closest('[data-drop]')) { const t = el.dataset.drop.split(' ').find((x) => x.startsWith(want)); if (t) return t.slice(want.length); } };
document.addEventListener('dragstart', (e) => { dragged = e.target.closest?.('[data-drag]')?.dataset.drag ?? ''; });
const zone = (e) => e.dataTransfer?.types.includes('Files') && e.target.closest?.('[data-dropfile]');
for (const t of ['dragover', 'dragleave', 'drop']) document.addEventListener(t, (e) => { const z = zone(e); if (!z) return; e.preventDefault(); z.classList.toggle('over', t === 'dragover'); if (t === 'drop') readTable(z.dataset.dropfile, { files: e.dataTransfer.files }); });
document.addEventListener('dragover', (e) => { if (dragged && landing(e)) e.preventDefault(); });
document.addEventListener('drop', (e) => { const to = dragged && landing(e); if (to) { e.preventDefault(); const [a, id] = dragged.split(':'); act('do', a, `${id}>${to}`); } dragged = ''; });
document.addEventListener('dragend', () => (dragged = ''));
function go() {
  menu(false); ui.del = ''; ui.dlg = null;
  const main = $('main');
  const inPage = main.contains(document.activeElement), k = document.activeElement?.dataset.k;
  main.replaceChildren(); // a new page starts clean
  main.classList.add('enter'); setTimeout(() => main.classList.remove('enter'), 1000);
  draw();
  if (inPage) (main.querySelector(`[data-k="${k}"]`) || main).focus({ preventScroll: true });
  const now = $('side').querySelector('[aria-current]'), side = $('side').getBoundingClientRect(), at = now?.getBoundingClientRect();
  if (at && (at.bottom > side.bottom || at.top < side.top)) $('side').scrollTop += at.top - side.top - side.height / 2;
  const { n } = route();
  document.title = `${n === 0 ? '7 việc cần làm' : n === 8 ? 'Checklist 2027' : (MODULES[n] ?? SCREENS[n - 1]).menu} · TPS App`;
}
const pageOf = () => { const { n, tab } = route(); return MODULES[n]?.noTabs ? `${n}/${tab}` : n; };
let last = pageOf();
addEventListener('hashchange', () => { const n = pageOf(); go(); if (n !== last) scrollTo(0, 0); last = n; });
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; draw(); } });
drawTarget(); go();
