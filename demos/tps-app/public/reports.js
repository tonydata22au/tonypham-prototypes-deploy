// Report library, editor, templates and the paper itself. What each part shows lives in blocks.js.
import { ALL, LABEL_COLOR, budget, isBudget, planOf, unitBar } from './common.js';
import { btn, esc, drop, search, line, input } from './ui.js';
import { BLOCKS, PERIODS, CHARTS, TOPICS, GRAINS, monthsOf, look, against, scene, sheet, titleOf, metricsOf, merged, useUnit } from './blocks.js';
import { months, seenIn } from './insight.js';
export { BLOCKS, PERIODS, monthsOf } from './blocks.js';

export const COLORS = ['#16294d', '#4338ca', '#0f766e', '#334155', '#9f1239'], COLOR_NAMES = ['Xanh đậm', 'Chàm', 'Lam ngọc', 'Xám đá', 'Đỏ rượu'];
const MAX = 30, MAXT = 40, FULL = `Đã có ${MAX} báo cáo. Hãy xóa bớt trước khi thêm.`, FULLT = `Đã có ${MAXT} mẫu. Hãy xóa bớt trước khi thêm.`;

/** Heading font and page tint of a report. */
export const FONTS = { serif: 'Có chân (trang trọng)', sans: 'Không chân (hiện đại)' }, PAPERS = { kem: 'Kem', trang: 'Trắng', xanh: 'Xanh nhạt', xam: 'Xám nhạt' };

// ---------- Shape and samples ----------
const block = (id, k, o = {}) => ({ id, k, t: '', o: '', c: 'revnet', c2: '', ix: 'rev', gr: 'q', md: 'in', ac: true, pl: true, rt: true, tp: 'all', run: false, text: '', own: [], ...o });
/** A short list such as ['toc', ['cmp', { ix: 'gm', gr: 'm' }]] as full blocks. */
const blocks = (list) => list.map((x, i) => (Array.isArray(x) ? block(`b${i + 1}`, x[0], x[1]) : block(`b${i + 1}`, x)));
const C = (ix, gr = 'q') => ['cmp', { ix, gr }];
/** Name, note (its first sentence becomes the cover line), blocks, starting comparison, accent colour. */
const SEED = [
  ['So sánh liên kỳ — Vận hành & KPI', 'Các chỉ số vận hành chính và KPI trên Dashboard theo từng quý. Kèm nhận định vận hành.', ['toc', ...['ops_lead', 'ops_revkd', 'ops_mcost'].map((ix, i) => ['cmp', { ix, t: `Vận hành — chỉ số ${i + 1} (theo quý)` }]), ...['k0', 'k3', 'k1'].map((ix, i) => ['cmp', { ix, t: `KPI Dashboard — chỉ số ${i + 1} (theo quý)` }]), ['say', { t: 'Nhận định vận hành & KPI' }]], 'prev'],
  ['So sánh liên kỳ — TOÀN DIỆN', 'Bản bao quát nhất: mỗi nguồn 1–2 khối So sánh liên kỳ theo Quý — P&L (Doanh thu, LN ròng), Định mức (Giá vốn, Chi phí HĐ), Dòng tiền (thuần, số dư), Vốn lưu động (DSO, CCC), Vận hành và KPI.', [C('rev'), C('net'), C('cogs'), C('opex'), C('cash_net'), C('cash_end'), C('dso'), C('ccc'), C('ops_revkd'), C('k0'), 'say']],
  ['Tăng trưởng YoY (liên năm)', 'Kế hoạch 2027 so với năm 2026, cùng doanh thu và lãi ròng cả năm. Kèm nhận định.', ['yoy', C('rev', 'y'), C('net', 'y'), 'say']],
  ['Báo cáo điều hành tổng thể', 'Bức tranh điều hành toàn diện: tổng quan, P&L, nhận định & giả định.', ['toc', 'exec', 'dpl', ['say', { t: 'Nhận định tình hình' }], ['assume', { t: 'Giả định & độ nhạy' }]], 'base', 0],
  ['Dashboard Dòng tiền', 'Sức khỏe dòng tiền: số dư, thu–chi, đối soát & cơ cấu trong 1 khối dày.', ['dcash', ['say', { t: 'Nhận định dòng tiền', tp: 'cash' }]], 'none', 2],
  ['Kiểm soát Định mức', 'Hạn mức chi phí theo nhãn, giá vốn và chi phí hoạt động theo tháng. Kèm nhận định chi phí.', ['limit', C('cogs', 'm'), C('opex', 'm'), ['say', { tp: 'cost' }]]],
  ['Sức khỏe & Hòa vốn', 'Bảng cân đối, chỉ số an toàn, mốc hòa vốn và cảnh báo. Kèm nhận định.', ['bs', 'dbep', 'warn', 'say']],
  ['Kịch bản & Nhiều năm', 'Tầm nhìn dài hạn qua 2 khối: So sánh kịch bản và Kế hoạch nhiều năm (thẻ chỉ số, biểu đồ xu hướng, bảng dày) kèm nhận định.', ['scn', 'long', 'say']],
  ['Scorecard KPI & Vận hành', 'Thẻ điểm qua 2 khối: KPI Tài chính và Kế hoạch vận hành (thẻ chỉ số, % đạt, biểu đồ, bảng dày) kèm nhận định.', ['dkpi', 'ops', 'say']],
  ['Báo cáo HĐQT đầy đủ', 'Bản đầy đủ cho HĐQT: mục lục, khối Tổng quan điều hành, khối Dòng tiền, khối KPI Tài chính, nhận định và giả định.', ['toc', 'exec', 'dcash', 'dkpi', 'say', 'assume']],
  ['Báo cáo Tình hình tài chính đầy đủ', 'Tài sản, nguồn vốn, vốn lưu động và chỉ số an toàn. Kèm cảnh báo và nhận định.', ['toc', 'bs', 'dwc', 'dcash', 'warn', 'say']],
  ['Báo cáo Chiến lược & KPI đầy đủ', 'KPI tài chính, kế hoạch vận hành, dự án và kế hoạch nhiều năm. Kèm nhận định.', ['toc', 'dkpi', 'ops', 'prj', 'long', 'say']],
  ['Dự báo bán & Cung ứng', 'Dự báo bán theo mặt hàng, kế hoạch mua, tồn kho và công nợ.', ['sal', 'sup', 'inv', 'ar', ['txt', { t: 'Ghi chú' }]]],
  ['So sánh liên kỳ — Tài chính', 'Loạt khối So sánh liên kỳ trên P&L: Doanh thu, Lợi nhuận gộp, EBIT, Lợi nhuận ròng theo Quý; Biên gộp % và Biên ròng % theo Tháng. Kèm nhận định xu hướng.', [C('rev'), C('gross'), C('ebit'), C('net'), C('gm', 'm'), C('nm', 'm'), 'say']],
  ['So sánh liên kỳ — Dòng tiền & Vốn lưu động', 'Loạt khối So sánh liên kỳ trên Dòng tiền (thu, chi, thuần, số dư cuối kỳ) và Vốn lưu động (DSO, DPO, DIO, CCC) theo Quý. Kèm nhận định thanh khoản.', [C('cash_in'), C('cash_out'), C('cash_net'), C('cash_end'), C('dso'), C('dpo'), C('dio'), C('ccc'), ['say', { tp: 'cash' }]]],
];
export const sampleTemplates = () => SEED.map(([name, note, list, cmp = 'none', ink = 1], i) => ({ id: `t${i + 1}`, name, note, ed: '', cmp, color: COLORS[ink], blocks: blocks(list) }));
const report = (id, name, sub, list, at = '') => ({ id, name, sub, color: COLORS[1], logo: '', font: 'serif', bg: 'kem', period: 'year', role: 'now', label: 'all', cmp: 'none', dir: 'auto', m: 'vua', at, ed: at, blocks: list });
export const sampleReports = () => ({ list: [report('r1', 'Báo cáo tài chính mẫu 2027', 'Báo cáo mẫu nạp sẵn: bìa, mục lục, chỉ số tổng quan, P&L và nhận xét.', blocks(['toc', 'fig', 'chart', 'pl', 'say']), '1/12/2026')], tpl: sampleTemplates() });

// ---------- The writer's own text: only simple formatting survives ----------
const PAIRED = new Set(['p', 'div', 'b', 'strong', 'i', 'em', 'u', 'h4', 'ul', 'ol', 'li', 'span', 'font']), HUE = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]{3,20})$/i;
/** HTML with every tag, attribute and stray bracket removed except the short list above, and always balanced. */
export function clean(html) {
  const text = String(html ?? '').slice(0, 12000).replace(/<(script|style|title|template|svg|math)\b[\s\S]*?(<\/\1\s*>|$)/gi, '').replace(/<!--[\s\S]*?(-->|$)/g, ''), open = []; let out = '';
  for (const [all, close, name, attrs = ''] of text.matchAll(/<(\/?)([a-z][a-z0-9]*)((?:\s[^<>]*)?)\/?>|[^<>]+|[<>]/gi)) {
    if (!name) { out += all === '<' ? '&lt;' : all === '>' ? '&gt;' : all.replace(/&(?!(?:[a-z]{2,8}|#\d{1,6}|#x[0-9a-f]{1,5});)/gi, '&amp;'); continue; }
    const tag = name.toLowerCase();
    if (tag === 'br') { if (!close) out += '<br>'; continue; }
    if (!PAIRED.has(tag)) continue;
    const as = tag === 'font' ? 'span' : tag;
    if (close) { const at = open.lastIndexOf(as); if (at >= 0) while (open.length > at) out += `</${open.pop()}>`; continue; }
    const style = /style\s*=\s*("([^"]*)"|'([^']*)')/i.exec(attrs), rules = (style?.[2] ?? style?.[3] ?? '').split(';').map((s) => s.split(':').map((x) => x.trim())), read = (k) => { const v = rules.find((r) => r[0].toLowerCase() === k)?.[1]; return v && HUE.test(v) ? v : ''; };
    const ink = read('color') || (HUE.exec(/color\s*=\s*["']?([^"'\s>]+)/i.exec(tag === 'font' ? attrs : '')?.[1] ?? '')?.[0] ?? ''), back = read('background-color') || read('background'), css = [ink && `color:${ink}`, back && `background-color:${back}`].filter(Boolean).join(';');
    out += `<${as}${css ? ` style="${css}"` : ''}>`; open.push(as);
  }
  while (open.length) out += `</${open.pop()}>`;
  return out.replace(/<[^>]+>|&nbsp;|\s/g, '') ? out : '';
}

// ---------- Reading what was saved ----------
const text = (s, n) => (typeof s === 'string' ? s.slice(0, n) : ''), OLD = { cash: 'dcash', bep: 'dbep', kpi: 'dkpi', wc: 'dwc', qtr: 'cmp' };
function readBlocks(list) {
  if (!Array.isArray(list)) return [];
  const ids = new Set(); let n = 0;
  const fresh = () => { do n++; while (ids.has(`b${n}`) || list.some((b) => b?.id === `b${n}`)); return `b${n}`; };
  return list.slice(0, 40).map((x) => {
    const b = typeof x === 'string' ? { k: x } : x, k = OLD[b?.k] ?? b?.k; if (typeof k !== 'string' || !Object.hasOwn(BLOCKS, k)) return null;
    const id = /^b\d{1,5}$/.test(b.id) && !ids.has(b.id) ? b.id : fresh(), one = (v, all, d) => (all.includes(v) ? v : d); ids.add(id);
    return block(id, k, { t: text(b.t, 90), o: one(b.o, ['doc', 'ngang'], ''), c: Object.hasOwn(CHARTS, b.c ?? '') ? b.c : 'revnet', c2: Object.hasOwn(CHARTS, b.c2 ?? '') ? b.c2 : '', ix: /^\w{1,16}$/.test(b.ix) ? b.ix : 'rev', gr: one(b.gr, ['m', 'q', 'y'], 'q'), md: one(b.md, ['in', 'seq'], 'in'), ac: b.ac !== false, pl: b.pl !== false, rt: b.rt !== false, tp: one(b.tp, TOPICS.map((t) => t[0]), 'all'), run: b.run === true, text: clean(b.text), own: (Array.isArray(b.own) ? b.own : []).filter((v) => typeof v?.t === 'string' && /^\w{2,5}$/.test(v.g)).slice(0, 30).map((v) => ({ g: v.g, t: v.t.slice(0, 300) })) });
  }).filter(Boolean);
}
const LOGO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
export const goodLogo = (s) => (typeof s === 'string' && s.length < 400000 && LOGO.test(s) ? s : '');
const ink = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : COLORS[c] ?? COLORS[1]);
/** Saved reports and templates, checked: unknown parts, colours and choices are dropped, and saves from the first version are converted. */
export function readReports(o) {
  if (!Array.isArray(o?.list)) return sampleReports();
  const uniq = (list, letter, max) => { const seen = new Set(); return list.filter((r) => r && typeof r.id === 'string' && new RegExp(`^${letter}\\d{1,6}$`).test(r.id) && !seen.has(r.id) && seen.add(r.id)).slice(0, max); }, plan = (v, more) => (more.includes(v) || /^p\d{1,6}$/.test(v) || v === 'goc' ? v : more[0]);
  const list = uniq(o.list, 'r', MAX).map((r) => ({ ...report(r.id, text(r.name, 100) || 'Báo cáo', text(r.sub, 160), readBlocks(r.blocks), text(r.at, 30)), ed: text(r.ed, 30), color: ink(r.color), logo: goodLogo(r.logo), period: PERIODS.some((p) => p[0] === r.period) ? r.period : 'year', role: plan(r.role, ['now', 'ok']), cmp: plan(r.cmp, ['none', 'prev', 'ok']), label: Object.hasOwn(LABEL_COLOR, r.label ?? '') ? r.label : 'all', dir: ['doc', 'ngang'].includes(r.dir) ? r.dir : 'auto', m: r.m === 'hep' ? 'hep' : 'vua', font: FONTS[r.font] ? r.font : 'serif', bg: PAPERS[r.bg] ? r.bg : 'kem' }));
  const tpl = Array.isArray(o.tpl) ? uniq(o.tpl, 't', MAXT).map((t) => ({ id: t.id, name: text(t.name, 100) || 'Mẫu', note: text(t.note, 300), ed: text(t.ed, 30), cmp: plan(t.cmp, ['none', 'prev', 'ok', 'base']), color: ink(t.color), blocks: readBlocks(t.blocks) })) : [...sampleTemplates(), ...uniq(Array.isArray(o.mine) ? o.mine : [], 'm', 20).map((t, i) => ({ id: `t${SEED.length + 1 + i}`, name: text(t.name, 100) || 'Mẫu', note: 'Mẫu của bạn.', ed: '', cmp: 'none', color: COLORS[1], blocks: readBlocks(t.blocks) }))];
  return { list, tpl };
}
export const current = (x, id) => x.rep.list.find((r) => r.id === id) ?? x.rep.list[0];
const count = (list) => list.filter((b) => b.k !== 'toc').length;

// ---------- The paper: used on screen, in print and in the HTML file ----------
export const tablesOf = (r, m, st) => r.blocks.filter((b) => BLOCKS[b.k].make).flatMap((b) => BLOCKS[b.k].make(scene(r, b, m, st, { w: 598 })).tables.map((t, i) => ({ name: i || !b.t ? (b.k === 'cmp' && !b.t ? titleOf(b, st) : t.name) : b.t, head: t.head, rows: t.rows, strong: [...(t.strong ?? []), ...(t.group ?? []), ...(t.net ?? [])] })));
const roles = (m, st) => { const live = isBudget(m, budget(st)); return [['now', live ? '📋 Hiện hành' : '✎ Kế hoạch đang làm'], ...(live ? [] : [['ok', '📋 Ngân sách hiện hành']]), ...(st.plans ?? []).map((p) => [p.id, `🗂️ ${p.name}`])]; };
const roleName = (r, m, st) => { const all = roles(m, st), one = all.find((x) => x[0] === r.role); return r.role === 'ok' ? '📋 Ngân sách hiện hành' : (one ?? all[0])[1].replace('📋 Hiện hành', '📋 Ngân sách hiện hành'); };
const perName = (r, st) => { const n = PERIODS.find((p) => p[0] === r.period)[1]; return r.period === 'ytd' ? `${n} ${seenIn(st).length ? `(${months(seenIn(st))})` : '(chưa có thực đạt, tính cả năm)'}` : n; };
/** w: room on screen; edit adds the controls that are left out on paper; links makes the contents list clickable in the HTML file. */
export function paper(r, m, st, { w = 954, edit = false, links = false, print = false } = {}) {
  useUnit(edit ? st.ui.du : 'dong');
  const off = st.locked ? 'disabled' : '', slim = r.m === 'hep', free = edit && r.dir === 'auto', tall = print ? (slim ? 712 : 684) : Math.min(free ? 1100 : slim ? 634 : 598, w - (w < 700 ? 34 : 76)), long = print ? (slim ? 1050 : 1010) : Math.min(free ? 1100 : slim ? 913 : 877, w - (w < 700 ? 34 : 76)), parts = r.blocks.filter((b) => b.k !== 'toc'), no = (b) => parts.indexOf(b) + 1, v = look(r, m, st);
  const wideOf = (b) => (b.o ? b.o === 'ngang' : r.dir === 'auto' ? !!BLOCKS[b.k].wide : r.dir === 'ngang'), gear = (b) => (edit ? `<button type="button" class="rgear" data-k="dlg.repblk.${b.id}" aria-label="Cài đặt phần ${esc(titleOf(b, st))}">⚙️</button>` : '');
  const against_ = against(r, m, st), facts = [['Đơn vị', r.label === 'all' ? 'Toàn công ty' : r.label], ['Năm tài chính', '2027'], ['Kỳ báo cáo', perName(r, st)], ...(r.role === 'now' && isBudget(m, budget(st)) ? [] : [['Ngữ cảnh', roleName(r, m, st)]]), ...(against_ ? [['So sánh', `vs ${against_.name}`]] : [])];
  const cover = `<section class="page cover"><div class="rtop">${r.logo ? `<span class="rlogo"><img src="${r.logo}" alt="Logo">${edit ? `<button type="button" data-k="do.replogo.x" aria-label="Bỏ logo" ${off}>×</button>` : ''}</span>` : edit ? `<label class="rlogo add">＋ Logo<input type="file" accept="image/png,image/jpeg,image/webp" data-k="logo" ${off}></label>` : ''}${edit ? `<span class="rink"><label>Màu nhấn <input type="color" data-k="ink" value="${r.color}" ${off}></label>${COLORS.map((c, i) => `<button type="button" style="background:${c}" data-k="do.repcolor.${c}" aria-label="${COLOR_NAMES[i]}" aria-pressed="${c === r.color}" ${off}></button>`).join('')}<button type="button" class="rstyle" data-k="dlg.repstyle">🎨 Chữ & nền</button></span>` : ''}</div>
    ${edit ? `<input class="rfirm" type="text" data-k="text.set.company" value="${esc(st.x.set.company)}" maxlength="80" placeholder="Tên công ty (tùy chọn)" aria-label="Tên công ty" ${off}><p class="rkind">BÁO CÁO TÀI CHÍNH</p><input class="rname" type="text" data-k="text.rep.name" value="${esc(r.name)}" maxlength="100" aria-label="Tên báo cáo" ${off}><input class="rsub" type="text" data-k="text.rep.sub" value="${esc(r.sub)}" maxlength="160" placeholder="Dòng phụ (tùy chọn)" aria-label="Dòng phụ" ${off}>` : `<p class="rfirm">${esc(st.x.set.company)}</p><p class="rkind">BÁO CÁO TÀI CHÍNH</p><h2 class="rname">${esc(r.name)}</h2><p class="rsub">${esc(r.sub)}</p>`}
    <ul>${facts.map(([k, x]) => `<li><b>${k}</b>: ${esc(x)}</li>`).join('')}</ul><p class="rmade"><span>${new Date().toLocaleDateString('vi-VN')}</span><b>TPS App</b></p></section>`;
  const toc = (b) => `<section class="page"><h3 class="plain">${esc(b.t || 'Mục lục')}</h3><ol class="rtoc">${parts.map((p) => { const t = esc(titleOf(p, st)); return `<li><b>${no(p)}</b>${links ? `<a href="#sec-${p.id}">${t}</a>` : edit ? `<button type="button" data-k="jump.${p.id}">${t}</button>` : `<span>${t}</span>`}<i></i></li>`; }).join('')}</ol></section>`;
  const body = r.blocks.map((b) => {
    if (b.k === 'toc') return toc(b);
    const B = BLOCKS[b.k], wide = wideOf(b), S = scene(r, b, m, st, { w: wide ? long : tall, edit }), made = B.make(S), hints = [B.year && r.period !== 'year' ? 'Phần này luôn tính cả năm 2027.' : '', B.co && v.one ? 'Phần này luôn tính cho toàn công ty.' : ''].filter(Boolean).join(' ');
    return `<section class="page ${wide ? 'wide' : ''}" id="sec-${b.id}"><h3 style="--n:${B.c}"><i>${no(b)}</i><span>${esc(titleOf(b, st))}</span>${edit && wide && !b.o && r.dir === 'auto' ? '<em>⇄ tự ngang</em>' : ''}${gear(b)}</h3>${hints ? `<p class="rfine">${hints}</p>` : ''}${B.wide && !B.free ? `<p class="rper">🧭 Số liệu theo kỳ: ${S.when}</p>` : ''}${made.html}</section>`;
  }).join('');
  return `<div class="paper ${free ? "free " : ""}f-${r.font} b-${r.bg} ${edit ? 'edit' : ''} ${slim ? 'slim' : ''}" style="--c:${r.color}">${cover}${body}</div>`;
}
/** Extra page of the HTML file: P&L and cash added up to any month, worked out by a small script inside the file. */
export function upTo(r, m, st) {
  const v = look(r, m, st), rows = [['Doanh thu', 'rev'], ['Giá vốn', 'cogs'], ['Lợi nhuận gộp', 'gross'], ['Chi phí hoạt động', 'opex'], ['EBIT', 'ebit'], ['Lợi nhuận trước thuế', 'ebt'], ['Lợi nhuận ròng', 'net']], n = (a, ok) => a.map((x, i) => (ok && !ok[i] ? null : Math.round(x * 1e9)));
  const data = rows.map(([name, k]) => [name, n(v.t[k]), n(v.a.t[k], v.a.has)]);
  return { html: `<section class="page" id="luy-ke"><h3 class="plain">Lũy kế theo tháng</h3><p class="rfine">Bấm một tháng để cộng dồn từ T1 đến tháng đó.</p><div class="rup" role="group" aria-label="Cộng dồn đến tháng">${ALL.map((i) => `<button type="button" data-to="${i}">T${i + 1}</button>`).join('')}</div>${sheet({ name: 'Lũy kế theo tháng', head: ['Chỉ tiêu', 'Kế hoạch', 'Thực đạt', '% đạt'], rows: data.map(([name, p]) => [name, p.reduce((a, b) => a + b, 0), null, null]) }).replace('class="rt ', 'id="up" class="rt ')}</section>`,
    script: `const D=${JSON.stringify(data)},F=n=>n.toLocaleString('vi-VN'),B=[...document.querySelectorAll('[data-to]')],R=[...document.querySelectorAll('#up tbody tr')],go=t=>{B.forEach((b,i)=>b.setAttribute('aria-pressed',i===t));D.forEach((d,r)=>{const s=a=>a.slice(0,t+1).reduce((x,y)=>x+y,0),p=s(d[1]),k=d[2].slice(0,t+1),ok=!k.includes(null),a=ok?s(d[2]):null,c=R[r].children;c[1].textContent=F(p);c[2].textContent=ok?F(a):'chưa đủ số';c[3].textContent=ok&&p>0?F(Math.round(a/p*1000)/10)+'%':'—'})};B.forEach((b,i)=>b.onclick=()=>go(i));go(${Math.max(0, seenIn(st).length ? seenIn(st).at(-1) : 11)});document.getElementById('in').onclick=()=>print();` };
}

// ---------- Library ----------
const outs = (r) => [['pdf', '↥ PDF'], ['xlsx', 'Excel'], ['csv', 'CSV']].map(([k, t]) => `<button type="button" class="btn" data-k="${k === 'pdf' ? 'dlg.reppdf' : `out.${k}`}.${r.id}">${t}</button>`).join('');
const icon = (key, sign, label, off) => `<button type="button" class="ricon" data-k="${key}" aria-label="${esc(label)}" title="${esc(label)}" ${off ? 'disabled' : ''}>${sign}</button>`;
const menu = (label, cls, items, heading) => `<details class="menu ${cls}"><summary>${label}</summary><div>${heading ? `<p>${heading}</p>` : ''}${items}</div></details>`;
const ORDER = ['dcash', 'dcc', 'limit', 'dpl', 'dkpi', 'dbep', 'long', 'scn', 'scm', 'ops', 'sal', 'sup', 'exec', 'bs', 'ar', 'inv', 'dwc', 'all', 'prj', 'fig', 'pl', 'act', 'yoy', 'warn', 'kpis', 'cmp', 'assume', 'say', 'txt', 'toc'], LONG = { kpis: 'Hàng thẻ KPI (nhiều thẻ chỉ số)', cmp: 'So sánh liên kỳ (Tháng · Quý · Năm)', say: 'Nhận xét' };
/** Every block and chart that can be added, grouped and narrowed by the search box. */
function addItems(st) {
  const q = (st.ui.bq ?? '').trim().toLowerCase(), all = [...Object.entries(BLOCKS).filter(([k]) => k !== 'chart').sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0])).map(([k, b]) => [k, b.in, LONG[k] ?? b.name, b.note, b.icon, b.c]), ...Object.entries(CHARTS).map(([k, c]) => [`chart:${k}`, 'Biểu đồ', c[0], '', '▪', '#0f9f6e'])].filter((x) => `${x[2]} ${x[3]}`.toLowerCase().includes(q));
  return ['Dashboard nguyên bản (khối dày)', 'Bảng', 'Biểu đồ', 'Khác'].map((g) => [g, all.filter((x) => x[1] === g)]).filter(([, l]) => l.length).map(([g, l]) => `<p>${g.toUpperCase()}</p>${l.map(([k, , n, why, ic, c]) => `<button type="button" data-k="do.repadd.${k}" title="${why}" ${st.locked ? 'disabled' : ''}><span><i style="color:${c}" aria-hidden="true">${ic}</i> ${n}</span></button>`).join('')}`).join('') || '<p>Không có block nào khớp.</p>';
}
const tplItems = (st, action) => st.x.rep.tpl.map((t) => `<button type="button" data-k="do.${action}.${t.id}" ${st.locked ? 'disabled' : ''}>${st.ui.del === `use${t.id}` ? '<b>Bấm lần nữa để thay bố cục</b>' : esc(t.name)}</button>`).join('');
function library(m, st) {
  const off = st.locked, { list } = st.x.rep, q = (st.ui.rq ?? '').trim().toLowerCase(), see = list.filter((r) => r.name.toLowerCase().includes(q));
  return `<div class="bar-top rbar"><div>${search('rq', st.ui.rq, '🔍 Tìm báo cáo theo tên…')}<span>${see.length} báo cáo</span></div><div>${menu('＋ Tạo báo cáo mới ▾', 'dark right', `<button type="button" data-k="do.repnew.blank" ${off ? 'disabled' : ''}>▢ Báo cáo trắng</button><p class="next">MẪU</p>${tplItems(st, 'repnew')}`, 'BẮT ĐẦU MỚI')}${btn('dlg.reptpls', `📁 Quản lý mẫu <span class="rcount">${st.x.rep.tpl.length}</span>`)}</div></div>
    ${see.length ? `<ul class="rlist">${see.map((r) => `<li><div><h3><span>BÁO CÁO</span>${esc(r.name)}</h3><p>${esc(r.sub || r.blocks.map((b) => BLOCKS[b.k].name).slice(0, 5).join(', ') || 'Chưa có phần nào')}</p><p class="rtags"><span>🏢 ${r.label === 'all' ? 'Toàn công ty' : r.label}</span><span>📅 2027</span><span>🧭 Kỳ ${PERIODS.find((p) => p[0] === r.period)[1]}</span><span>👤 ${esc(roles(m, st).find((x) => x[0] === r.role)?.[1].replace(/^\S+ /, '') ?? 'Hiện hành')}</span><small>🧱 ${count(r.blocks)} block${r.at ? ` · 🗓 Tạo ${esc(r.at)}` : ''}${r.ed ? ` · 🕒 Sửa ${esc(r.ed)}` : ''}</small></p></div>
      <div class="rdo"><a class="btn dark" href="#/bao-cao/1" data-k="ui.rep.${r.id}" aria-label="Mở ${esc(r.name)}">Mở</a><i></i>${outs(r)}<i></i>${icon(`dlg.repname.${r.id}`, '✎', `Đổi tên ${r.name}`, off)}${icon(`do.repdup.${r.id}`, '⧉', `Nhân bản ${r.name}`, off)}${st.ui.del === `rep${r.id}` ? btn(`do.repdel.${r.id}`, 'Bấm lần nữa để xóa', 'danger') : icon(`do.repdel.${r.id}`, '🗑', `Xóa ${r.name}`, off)}</div></li>`).join('')}</ul>` : `<p class="note">${list.length ? `Không có báo cáo nào tên “${esc(st.ui.rq)}”.` : 'Chưa có báo cáo. Bấm “Tạo báo cáo mới” để bắt đầu từ một mẫu.'}</p>`}`;
}

// ---------- Editor ----------
function editor(m, st, tab, w) {
  const r = current(st.x, st.ui.rep); if (!r) return library(m, st);
  const off = st.locked, dis = off ? 'disabled' : '', side = w > 900 ? 346 : 0, last = r.blocks.length - 1, plans = [['goc', `vs ${planOf(st, 'goc').name}`], ['ok', 'vs Ngân sách hiện hành'], ...st.plans.map((p) => [p.id, `vs ${p.name}`])];
  const prev = r.period === 'year' ? [['prev', 'vs năm trước']] : ['q2', 'q3', 'q4'].includes(r.period) ? [['prev', 'vs quý trước']] : [], ctx = (k, label, opts) => `<label>${label} ${drop(`do.repctx.${k}`, opts, opts.some((o) => o[0] === r[k]) ? r[k] : opts[0][0], label, off)}</label>`;
  const versus = r.cmp !== 'none' && !r.blocks.some((b) => ['fig', 'pl'].includes(b.k));
  return `<section class="card rctx"><div class="rprof"><b>HỒ SƠ · NIÊN ĐỘ</b><p><span class="rchip">🏢 ${esc(st.x.set.company || 'TPS')}</span><span class="rchip">📅 2027</span></p></div><div class="rfilt"><b>BỘ LỌC BÁO CÁO</b><p>${ctx('label', 'Chi nhánh', [['all', '🏢 Toàn công ty'], ...Object.keys(LABEL_COLOR).map((l) => [l, l])])}${ctx('role', 'Vai trò ngân sách', roles(m, st))}${ctx('period', 'Kỳ báo cáo', PERIODS)}${ctx('cmp', 'Cột so sánh', [['none', 'Không so sánh'], ...prev, ...plans])}</p></div><small>ⓘ Bìa in rõ đơn vị · năm · kỳ · vai trò để tránh gửi nhầm bản.</small>${versus ? `<small class="rtip">ⓘ Cột “So sánh (${esc([...prev, ...plans].find((o) => o[0] === r.cmp)?.[1] ?? 'đang chọn')})” chỉ áp cho bảng P&L và bảng chỉ số — báo cáo chưa có bảng nào áp được. Thêm “Bảng P&L kế hoạch” hoặc “Bảng chỉ số tổng quan” để thấy cột.</small>` : ''}</section>
    <div class="reditor"><section class="card rside"><div class="rtpl"><b>MẪU</b>${menu('Chọn mẫu ▾', '', tplItems(st, 'reptpl'), 'ÁP MẪU (THAY BỐ CỤC BÁO CÁO NÀY)')}${btn('dlg.reptpls', `📁 Quản lý <span class="rcount">${st.x.rep.tpl.length}</span>`)}</div><div class="rsth"><h3>Cấu trúc báo cáo</h3>${menu('＋ Thêm block', 'right plain radds', `${search('bq', st.ui.bq, '🔍 Tìm block…')}${addItems(st)}`, '')}</div>
      <ol class="rblocks"><li class="fixed"><i style="background:#16294d"></i><span>▣ Bìa (tự động)</span><small>cố định</small></li>${r.blocks.map((b, i) => { const B = BLOCKS[b.k], n = titleOf(b, st); return `<li ${off ? '' : 'draggable="true"'} data-drag="repmove:${b.id}" data-drop="repmove:${b.id}"><u aria-hidden="true">⋮⋮</u><i style="background:${B.c}"></i><em aria-hidden="true" style="color:${B.c}">${B.in.startsWith('Dashboard') ? '📊' : B.icon}</em><button type="button" class="rgo" data-k="jump.${b.id}" title="${esc(n)}">${esc(n)}</button>${b.k === 'chart' && !b.c2 ? '<small class="rpairs">có thể ghép đôi</small>' : ''}${icon(`do.repup.${b.id}`, '▲', `Đưa ${n} lên`, off || !i)}${icon(`do.repdown.${b.id}`, '▼', `Đưa ${n} xuống`, off || i === last)}${icon(`do.repcopy.${b.id}`, '⧉', `Nhân bản ${n}`, off)}${icon(`do.repcut.${b.id}`, '×', `Bỏ ${n}`, off)}</li>`; }).join('')}</ol>${st.ui.repcut ? `<p class="rundo">Đã bỏ “${esc(titleOf(st.ui.repcut.b, st))}”. ${btn('do.repback.x', '↶ Hoàn tác', 'tiny', off)}</p>` : ''}</section>
    <div class="rmain"><div class="rhead"><a class="btn rback" href="#/bao-cao" data-k="back">← Danh sách</a><h2>${esc(r.name)}</h2><span class="rsaved">${r.ed ? `Đã lưu ✓ ${esc(r.ed.split(' ').find((x) => x.includes(':')) ?? '')}` : 'Tự lưu khi sửa'}</span>${btn('do.repkeep.x', '💾 Lưu', '', off)}<i></i>${btn('dlg.repprint', '🖨 Trang in')}${btn(`out.xlsx.${r.id}`, 'Excel')}${btn(`out.csv.${r.id}`, 'CSV')}${btn(`dlg.rephtml.${r.id}`, '🌐 HTML')}${btn(`dlg.reppdf.${r.id}`, '↥ Xuất PDF', 'main')}</div>
      <div class="runit">${unitBar(st)}<small>Chỉ đổi cách <b>XEM</b> tờ báo cáo. Mức <b>Đồng = số đầy đủ mọi khối</b> · trục biểu đồ luôn rút gọn cho vừa chỗ. <b>File xuất luôn ghi số đồng</b> (Excel/CSV/PDF/HTML).</small></div>
      <div class="rdesk" tabindex="0" role="region" aria-label="Bản xem trước">${r.blocks.length ? '' : '<p class="note">Báo cáo mới có bìa. Bấm “＋ Thêm block” hoặc chọn một mẫu.</p>'}${paper(r, m, st, { w: Math.max(260, w - side + 40 - (w > 900 ? 34 : 24)), edit: true })}</div></div></div>`;
}

// ---------- Dialogs ----------
const at = (x, ui) => current(x, ui.rep), blockOf = (d, st) => at(st.x, st.ui)?.blocks.find((b) => b.id === d.id);
const gone = { h: 'Phần này không còn', body: '<p>Đóng hộp thoại rồi chọn lại.</p>' };
export const OPEN = {
  repname: (x, id) => { const r = x.rep.list.find((v) => v.id === id); return { id, name: r?.name ?? '', sub: r?.sub ?? '' }; },
  tplname: (x, id) => { const t = x.rep.tpl.find((v) => v.id === id); return { id, name: t?.name ?? '', note: t?.note ?? '' }; },
  repblk: (x, id, ui) => { const b = at(x, ui)?.blocks.find((v) => v.id === id); return { id, t: b?.t ?? '', o: b?.o ?? '' }; },
  repline: (x, arg) => { const [id, g] = arg.split(':'); return { id, g, t: '' }; }, repchart: (x, arg) => { const [id, slot] = arg.split(':'); return { id, slot }; }, repsee: (x, id) => ({ id }), rephtml: (x, id) => ({ id, lock: false }), reppdf: (x, id) => ({ id, lock: false }),
};
/** The same password box for the HTML and the PDF file. */
const lockBox = (d, ask = 'tối thiểu 8 ký tự') => `<label class="tick"><input type="checkbox" data-k="f.lock" ${d.lock ? 'checked' : ''}> 🔒 Đặt mật khẩu mở file (mã hóa AES-256)</label>${d.lock ? `<label class="line">Mật khẩu (${ask})<input type="password" id="pass" data-k="pass" autocomplete="new-password" maxlength="100"></label><label class="line">Nhập lại mật khẩu<input type="password" id="pass2" data-k="pass2" autocomplete="new-password" maxlength="100"></label><p class="fine">💡 Báo mật khẩu cho người nhận qua một kênh KHÁC (điện thoại, tin nhắn), đừng gửi kèm file. Quên mật khẩu = không mở lại được: app không giữ mật khẩu và không thể khôi phục thay bạn.</p>` : ''}`;
export const DIALOGS = {
  reptpls: (d, m, st) => { const off = st.locked, open = st.x.rep.list.length > 0 && !!globalThis.location?.hash.startsWith('#/bao-cao/1'), T = st.x.rep.tpl; return { wide: true, name: 'Quản lý mẫu báo cáo', h: '📁 Quản lý mẫu báo cáo', body: `<div class="rtplbar"><p><b>MẪU BÁO CÁO ${T.length}</b> · sửa, nhân bản, xóa được</p>${open ? btn('do.tplsave.x', '💾 Lưu báo cáo hiện tại thành mẫu', '', off) : ''}</div><ul class="rtpls">${T.map((t) => `<li><div><h4>${esc(t.name)}</h4><p>${esc(t.note)}</p><small>🧱 ${count(t.blocks)} block · 🧭 Kỳ Cả năm${t.ed ? ` · 🕒 Sửa ${t.ed}` : ''}</small></div><div class="rdo">${btn(`do.repnew.${t.id}`, 'Dùng', 'main', off)}${open ? (st.ui.del === `put${t.id}` ? btn(`do.tplput.${t.id}`, 'Bấm lần nữa để thay mẫu', 'danger') : icon(`do.tplput.${t.id}`, '↺', `Thay bố cục mẫu ${t.name} bằng báo cáo đang mở`, off)) : ''}${icon(`dlg.tplname.${t.id}`, '✎', `Sửa tên mẫu ${t.name}`, off)}${icon(`do.tpldup.${t.id}`, '⧉', `Nhân bản mẫu ${t.name}`, off)}${st.ui.del === `tpl${t.id}` ? btn(`do.tpldel.${t.id}`, 'Bấm lần nữa để xóa', 'danger') : icon(`do.tpldel.${t.id}`, '🗑', `Xóa mẫu ${t.name}`, off)}</div></li>`).join('') || '<li>Chưa có mẫu nào.</li>'}</ul>`, foot: `${btn('do.tplback.x', `↺ Khôi phục ${SEED.length} mẫu gốc`, '', off)}${btn('dlg.close', 'Đóng')}` }; },
  repblk: (d, m, st) => { const b = blockOf(d, st); if (!b) return gone; const pick = (k, opts, label) => line(label, drop(`do.repset.${b.id}:${k}`, opts, b[k], label, st.locked)); return { name: 'Cài đặt block', h: `⚙️ ${esc(BLOCKS[b.k].name)}`, body: `${line('Tiêu đề in ra', input('f.t', d.t, 'Tiêu đề in ra', 90, titleOf({ ...b, t: '' }, st)), 'Để trống: dùng tiêu đề tự động.')}${line('Hướng giấy', drop('f.o', [['', 'Tự động'], ['doc', 'Dọc'], ['ngang', 'Ngang']], d.o, 'Hướng giấy'))}${b.k === 'say' ? pick('tp', TOPICS, 'Nhận xét về') : ''}${b.k === 'cmp' ? pick('ix', metricsOf(st).flatMap(([g, l]) => l.map((x) => [x[0], `${g} · ${x[1]}`])), 'Chỉ số') + pick('gr', GRAINS, 'Độ mịn') + pick('md', [['in', 'Trong kỳ'], ['seq', 'Liền kề (tăng trưởng)']], 'Chế độ') : ''}${b.k === 'chart' ? pick('c', Object.entries(CHARTS).map(([k, c]) => [k, c[0]]), 'Biểu đồ thứ nhất') + pick('c2', [['', '— Không ghép —'], ...Object.entries(CHARTS).map(([k, c]) => [k, c[0]])], 'Biểu đồ thứ hai') : ''}`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.repblk.x', '💾 Lưu', 'main', st.locked)}` }; },
  repchart: (d, m, st) => { const b = blockOf(d, st); return b ? { name: 'Chọn biểu đồ', h: d.slot === 'c2' ? '📊 Ghép biểu đồ thứ hai' : '📊 Đổi biểu đồ', body: `<div class="radd one">${Object.entries(CHARTS).map(([k, c]) => `<button type="button" data-k="do.repset.${b.id}:${d.slot}=${k}" aria-pressed="${b[d.slot] === k}" ${st.locked ? 'disabled' : ''}><i aria-hidden="true">📊</i><span><b>${c[0]}</b></span></button>`).join('')}</div>` } : gone; },
  repsee: (d, m, st) => { const b = blockOf(d, st), r = at(st.x, st.ui); return b ? { wide: true, name: 'Bản gộp sẽ in', h: '👁 Bản gộp sẽ in', body: `<div class="paper alone1" style="--c:${r.color}">${merged(scene(r, b, m, st, { w: 760 }))}</div>` } : gone; },
  repname: (d, m, st) => ({ name: 'Đổi tên báo cáo', h: '✎ Đổi tên báo cáo', body: `${line('Tên báo cáo', input('f.name', d.name, 'Tên báo cáo', 100))}${line('Mô tả ngắn', input('f.sub', d.sub, 'Mô tả ngắn', 160))}`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.repname.x', '💾 Lưu', 'main', st.locked)}` }),
  tplname: (d, m, st) => ({ name: 'Sửa mẫu', h: '✎ Sửa tên và mô tả mẫu', body: `${line('Tên mẫu', input('f.name', d.name, 'Tên mẫu', 100))}${line('Mô tả', input('f.note', d.note, 'Mô tả', 300))}<p class="fine">Muốn đổi các block: bấm “Dùng”, sửa báo cáo, rồi mở lại hộp này và bấm ↺.</p>`, foot: `${btn('dlg.reptpls', '← Danh sách mẫu')}${btn('do.tplname.x', '💾 Lưu', 'main', st.locked)}` }),
  repstyle: (d, m, st) => { const r = at(st.x, st.ui); return r ? { name: 'Chữ và nền', h: '🎨 Chữ & nền', body: `${line('Kiểu chữ tiêu đề', drop('do.repctx.font', Object.entries(FONTS), r.font, 'Kiểu chữ tiêu đề', st.locked))}${line('Nền trang bìa', drop('do.repctx.bg', Object.entries(PAPERS), r.bg, 'Nền trang bìa', st.locked))}`, foot: btn('dlg.close', 'Đóng') } : gone; },
  repline: (d, m, st) => (blockOf(d, st) ? { name: 'Thêm dòng nhận xét', h: '＋ Thêm dòng nhận xét', body: line('Nội dung', input('f.t', d.t, 'Nội dung dòng nhận xét', 300, 'Ví dụ: Doanh thu tháng 9 tăng nhờ kênh online')), foot: `${btn('dlg.close', 'Hủy')}${btn('do.repline.x', '💾 Thêm', 'main', st.locked)}` } : gone),
  repprint: (d, m, st) => { const r = at(st.x, st.ui); return r ? { name: 'Trang in', h: '🖨 Trang in', body: `${line('Hướng giấy A4', drop('do.repctx.dir', [['auto', 'Tự động: bảng rộng tự ngang'], ['doc', 'Tất cả trang dọc'], ['ngang', 'Tất cả trang ngang']], r.dir, 'Hướng giấy', st.locked))}${line('Lề', drop('do.repctx.m', [['vua', 'Vừa'], ['hep', 'Hẹp']], r.m, 'Lề', st.locked))}<p class="fine">Trong hộp in của trình duyệt, chọn “Lưu dưới dạng PDF”, khổ A4 và bật “Đồ họa nền” để giữ màu.</p>`, foot: `${btn('dlg.close', 'Đóng')}${btn(`dlg.reppdf.${r.id}`, '↥ Xuất PDF', 'main')}` } : gone; },
  reppdf: (d) => ({ name: 'Xuất báo cáo PDF', h: '⬇ Xuất báo cáo PDF', body: `<p>Tạo file PDF khổ A4 để in hoặc gửi đi. Bạn có thể đặt mật khẩu để bảo vệ nội dung.</p>${lockBox(d, 'tối thiểu 8 ký tự, không dấu')}<p class="fine">${d.lock ? 'File được tải về ngay. Mỗi trang là một ảnh, nên không bôi đen hay tìm chữ trong file được.' : 'Khi không đặt mật khẩu, hộp in của trình duyệt sẽ mở: chọn “Lưu dưới dạng PDF”.'}</p>`, foot: `${btn('dlg.close', 'Hủy')}${btn(`out.pdf.${d.id}`, 'Xuất PDF', 'main')}` }),
  rephtml: (d) => ({ name: 'Xuất báo cáo HTML', h: '🌐 Xuất báo cáo HTML tương tác', body: `<p>Tạo một trang web tự chứa (mở offline trên máy tính/điện thoại): có mục lục, nút In/Lưu PDF và xem lũy kế theo tháng. Bạn có thể đặt mật khẩu để bảo vệ nội dung.</p>${lockBox(d)}`, foot: `${btn('dlg.close', 'Hủy')}${btn(`out.html.${d.id}`, 'Xuất HTML', 'main')}` }),
};

// ---------- Buttons ----------
const next = (letter, list) => letter + (1 + Math.max(0, ...list.map((r) => Number(r.id.slice(1))))), copy = (list) => list.map((b) => ({ ...b }));
const edit = (f) => (x, arg, ctx) => { const r = at(x, ctx.ui); if (!r) return; const msg = f(r, arg, x, ctx); r.ed = ctx.stamp(); return msg; };
const move = (d) => edit((r, id) => { const i = r.blocks.findIndex((b) => b.id === id), j = i + d; if (i >= 0 && r.blocks[j]) [r.blocks[i], r.blocks[j]] = [r.blocks[j], r.blocks[i]]; });
const tpl = (x, id) => x.rep.tpl.find((t) => t.id === id);
export const ACTIONS = {
  repnew: (x, id, { ui, state, open, stamp }) => { const { list } = x.rep; if (list.length >= MAX) return FULL; const t = tpl(x, id) ?? { name: 'Báo cáo mới', note: '', blocks: [] }, r = report(next('r', list), t.name, t.note.split('. ')[0].replace(/\.$/, '').slice(0, 160), copy(t.blocks), stamp()); Object.assign(r, { color: t.color ?? r.color, cmp: t.cmp === 'base' ? state?.plans?.find((p) => p.name.startsWith('Ngân sách gốc'))?.id ?? 'ok' : t.cmp ?? 'none' }); list.unshift(r); ui.rep = r.id; ui.dlg = null; ui.repcut = null; open('#/bao-cao/1'); return `Đã tạo “${r.name}”.`; },
  repdup: (x, id, { stamp }) => { const { list } = x.rep, i = list.findIndex((r) => r.id === id); if (list.length >= MAX) return FULL; const now = stamp(); list.splice(i + 1, 0, { ...list[i], blocks: copy(list[i].blocks), id: next('r', list), name: `${list[i].name.slice(0, 90)} (bản sao)`, at: now, ed: now }); return 'Đã nhân bản báo cáo.'; },
  repdel: (x, id, { sure }) => { if (!sure(`rep${id}`)) return; x.rep.list = x.rep.list.filter((r) => r.id !== id); return 'Đã xóa báo cáo.'; },
  repname: (x, _, { ui, stamp }) => { const d = ui.dlg, r = x.rep.list.find((v) => v.id === d.id); if (!d.name.trim()) { d.err = 'Hãy nhập tên báo cáo.'; return; } Object.assign(r, { name: d.name.trim(), sub: d.sub.trim(), ed: stamp() }); ui.dlg = null; return 'Đã lưu tên báo cáo.'; },
  repkeep: edit(() => 'Đã lưu trên trình duyệt này.'),
  repctx: edit((r, arg) => { const at_ = arg.indexOf('='), k = arg.slice(0, at_), v = arg.slice(at_ + 1); if (!['label', 'role', 'period', 'cmp', 'dir', 'm', 'font', 'bg'].includes(k)) return; r[k] = v; if (k === 'period' && r.cmp === 'prev' && ['ytd', 'q1'].includes(v)) { r.cmp = 'none'; return 'Kỳ này không có kỳ trước để so, nên đã tắt so sánh.'; } }),
  repcolor: edit((r, c) => { if (/^#[0-9a-f]{6}$/i.test(c)) r.color = c; }), replogo: edit((r) => { r.logo = ''; }),
  repup: move(-1), repdown: move(1),
  repmove: edit((r, arg) => { const [a, b] = arg.split('>').map((id) => r.blocks.findIndex((v) => v.id === id)); if (a < 0 || b < 0 || a === b) return; r.blocks.splice(b, 0, r.blocks.splice(a, 1)[0]); }),
  repadd: edit((r, key, x, { ui }) => { const [k, c] = key.split(':'); if (!Object.hasOwn(BLOCKS, k) || (c && !Object.hasOwn(CHARTS, c))) return; if (r.blocks.length >= 40) return 'Một báo cáo có tối đa 40 block.'; const b = block(next('b', r.blocks), k, c ? { c } : {}); if (k === 'toc') r.blocks.unshift(b); else r.blocks.push(b); ui.dlg = null; ui.jump = b.id; return `Đã thêm “${BLOCKS[k].name}”.`; }),
  repcopy: edit((r, id) => { const i = r.blocks.findIndex((b) => b.id === id); if (i < 0) return; if (r.blocks.length >= 40) return 'Một báo cáo có tối đa 40 block.'; r.blocks.splice(i + 1, 0, { ...r.blocks[i], id: next('b', r.blocks) }); return 'Đã nhân bản block.'; }),
  repcut: edit((r, id, x, { ui }) => { const i = r.blocks.findIndex((b) => b.id === id); if (i >= 0) ui.repcut = { rep: r.id, i, b: r.blocks.splice(i, 1)[0] }; }),
  repback: edit((r, _, x, { ui }) => { const u = ui.repcut; ui.repcut = null; if (u && u.rep === r.id) r.blocks.splice(u.i, 0, r.blocks.some((b) => b.id === u.b.id) ? { ...u.b, id: next('b', r.blocks) } : u.b); }),
  repline: edit((r, arg, x, { ui }) => { const b = r.blocks.find((v) => v.id === ui.dlg?.id), t = (ui.dlg?.t ?? '').trim(); if (!b) return; if (!t) { ui.dlg.err = 'Hãy nhập nội dung.'; return; } if (b.own.length >= 30) return 'Tối đa 30 dòng.'; b.own.push({ g: ui.dlg.g, t }); ui.dlg = null; return 'Đã thêm dòng.'; }),
  replinecut: edit((r, arg) => { const [id, i] = arg.split(':'); r.blocks.find((v) => v.id === id)?.own.splice(Number(i), 1); }),
  repset: edit((r, arg, x, { ui }) => {
    const [, id, k, v] = /^(b\d+):(\w+)=(.*)$/.exec(arg) ?? [], b = r.blocks.find((q) => q.id === id); if (!b) return;
    if (k === 'drop') { if (v === 'c') b.c = b.c2; b.c2 = ''; return; }
    b[k] = ['ac', 'pl', 'rt', 'run'].includes(k) ? v === '1' : v; if (ui.dlg?.kind === 'repchart') ui.dlg = null;
  }),
  repblk: edit((r, _, x, { ui }) => { const d = ui.dlg, b = r.blocks.find((v) => v.id === d.id); if (b) Object.assign(b, { t: d.t.trim(), o: d.o }); ui.dlg = null; return 'Đã lưu cài đặt block.'; }),
  reptpl: edit((r, id, x, { sure, ui }) => { const t = tpl(x, id); if (!t || (r.blocks.length && !sure(`use${id}`))) return; r.blocks = copy(t.blocks); ui.repcut = null; return `Đã thay bố cục theo mẫu “${t.name}”. Tên báo cáo giữ nguyên.`; }),
  tplsave: (x, _, { ui, stamp }) => { const r = at(x, ui); if (x.rep.tpl.length >= MAXT) return FULLT; const t = { id: next('t', x.rep.tpl), name: r.name, note: r.sub || 'Mẫu của bạn.', ed: stamp(), cmp: r.cmp, color: r.color, blocks: copy(r.blocks).map((b) => ({ ...b, text: '' })) }; x.rep.tpl.unshift(t); ui.dlg = { kind: 'tplname', ...OPEN.tplname(x, t.id) }; return 'Đã lưu mẫu. Nhận định riêng không đưa vào mẫu.'; },
  tplput: (x, id, { sure, ui, stamp }) => { if (!sure(`put${id}`)) return; const t = tpl(x, id); t.blocks = copy(at(x, ui).blocks).map((b) => ({ ...b, text: '' })); t.ed = stamp(); return `Mẫu “${t.name}” đã theo bố cục báo cáo đang mở.`; },
  tpldup: (x, id, { stamp }) => { const l = x.rep.tpl, i = l.findIndex((t) => t.id === id); if (l.length >= MAXT) return FULLT; l.splice(i + 1, 0, { ...l[i], id: next('t', l), name: `${l[i].name.slice(0, 90)} (bản sao)`, ed: stamp(), blocks: copy(l[i].blocks) }); return 'Đã nhân bản mẫu.'; },
  tpldel: (x, id, { sure }) => { if (!sure(`tpl${id}`)) return; x.rep.tpl = x.rep.tpl.filter((t) => t.id !== id); return 'Đã xóa mẫu.'; },
  tplname: (x, _, { ui, stamp }) => { const d = ui.dlg, t = tpl(x, d.id); if (!d.name.trim()) { d.err = 'Hãy nhập tên mẫu.'; return; } Object.assign(t, { name: d.name.trim(), note: d.note.trim(), ed: stamp() }); ui.dlg = { kind: 'reptpls' }; return 'Đã lưu mẫu.'; },
  tplback: (x) => { const have = new Set(x.rep.tpl.map((t) => t.name)), miss = sampleTemplates().filter((t) => !have.has(t.name)); if (!miss.length) return `Đủ ${SEED.length} mẫu gốc rồi.`; let n = Math.max(0, ...x.rep.tpl.map((t) => Number(t.id.slice(1)))); if (x.rep.tpl.length + miss.length > MAXT) return FULLT; x.rep.tpl.push(...miss.map((t) => ({ ...t, id: `t${++n}` }))); return `Đã thêm lại ${miss.length} mẫu gốc. Mẫu của bạn giữ nguyên.`; },
};
export const UI = { rq: '', repcut: null, jump: '' };
export const MODULES = { 'bao-cao': { menu: 'Báo cáo & Xuất', icon: '📤', color: '#4f46e5', tabs: ['Báo cáo của tôi', 'Soạn báo cáo'], noTabs: true, own: false, h1: 'Báo cáo & Xuất', about: 'Soạn báo cáo từ số liệu kế hoạch, lưu mẫu dùng lại và xuất PDF, Excel hoặc CSV.', view: (m, st, tab, w) => (tab ? editor : library)(m, st, tab, w) } };
