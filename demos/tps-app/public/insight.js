// Alerts and written remarks. Both are fixed rules over the live plan (m), the actuals (st.a) and the modules' own numbers (st.x). No A.I. is involved, and the pages say so.
import { PLAN, LINES, INCOME } from './model.js';
import { fmt, MONTHS } from './charts.js';
import { pct, signed, list, card, title, sum, tile, chips, money, esc } from './ui.js';
import { capital } from './cash.js';
import { limits } from './pnl.js';
import { operate } from './plans.js';
import { projectsOf } from './teams.js';
import { team } from './strategy.js';

const ALL = MONTHS.map((_, i) => i), on = (a, idx) => sum(idx.map((i) => a[i]));
export const months = (idx) => (!idx.length ? 'chưa có tháng nào' : idx.length > 1 && idx.at(-1) - idx[0] === idx.length - 1 ? `T${idx[0] + 1}–T${idx.at(-1) + 1}` : list(idx));
export const seenIn = (st, idx = ALL) => idx.filter((i) => st.a.has[i]);
const COST = () => LINES.filter((l) => !INCOME.includes(l.group)), REV = () => LINES.filter((l) => l.group === 'rev'); // read each time: the owner can add, rename and merge lines
/** Lines over (cost) or under (revenue) plan in the given months, largest gap first: [name, gap in tỷ, ratio]. */
const gaps = (lines, m, st, seen) => lines.map((l) => { const p = on(m.rows[l.id], seen), a = on(st.a.rows[l.id], seen); return [l.name, a - p, p > 0 ? a / p : a > 0 ? Infinity : null, l.id]; }).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));

/** Everything that needs a look, worst first. Each: id, level, area, title, why, what to do, page. */
export function alerts(m, st) {
  const out = [], add = (id, level, area, name, why, todo, href) => out.push({ id, level, area, name, why, todo, href });
  const { over, safe, reach } = st.x.set, seen = seenIn(st), when = months(seen), wc = capital(m, st), low = Math.min(...m.cash);
  if (m.profit < 0) add('loss', 'bad', 'Lợi nhuận', `Kế hoạch đang lỗ ${fmt(-m.profit, 2)} tỷ`, `Doanh thu ${fmt(m.rev)} tỷ thấp hơn mốc hòa vốn ${fmt(m.breakEven)} tỷ.`, 'Tăng doanh thu đích hoặc giảm trần chi phí.', '#/hoa-von');
  else if (m.safety * 100 < safe) add('safe', 'warn', 'Lợi nhuận', `Biên an toàn chỉ còn ${pct(m.safety)}`, `Doanh thu chỉ cần hụt ${fmt(m.rev - m.breakEven)} tỷ là hết lãi.`, 'Thử giá, giá vốn và chi phí cố định ở Điểm hòa vốn.', '#/hoa-von');
  if (m.needMonths.length) add('cash', low < 0 ? 'bad' : 'warn', 'Dòng tiền', `${m.needMonths.length} tháng dưới ngưỡng tiền ${PLAN.threshold} tỷ`, `${list(m.needMonths)}. Thấp nhất ${fmt(low)} tỷ vào T${m.lowMonth + 1}.`, `Có thêm tiền từ T${m.needMonths[0] + 1}. Lúc thiếu nhất cần ${fmt(PLAN.threshold - low)} tỷ. Hoặc dời khoản đầu tư.`, '#/2');
  if (seen.length) {
    const r = on(m.t.rev, seen) > 0 ? on(st.a.t.rev, seen) / on(m.t.rev, seen) : 1, net = on(st.a.t.net, seen), due = on(m.t.net, seen);
    if (r * 100 < reach) add('rev', 'bad', 'Doanh thu', `Doanh thu mới đạt ${pct(r)} kế hoạch`, `${when}: thực đạt ${fmt(on(st.a.t.rev, seen))} tỷ, kế hoạch ${fmt(on(m.t.rev, seen))} tỷ.`, 'Xem kênh nào hụt nhiều nhất ở Dashboard P&L.', '#/dashboard');
    if (due > 0 && (net / due) * 100 < reach) add('net', net < 0 ? 'bad' : 'warn', 'Lợi nhuận', `Lãi ròng đạt ${pct(net / due)} kế hoạch`, `${when}: thực đạt ${fmt(net, 2)} tỷ, kế hoạch ${fmt(due, 2)} tỷ.`, 'Xem khoản chi vượt ở Định mức.', '#/dashboard');
    if (due <= 0 && due - net > Math.max(-due * (1 - reach / 100), 0.005)) add('net', 'bad', 'Lợi nhuận', `Lỗ nhiều hơn kế hoạch ${money(due - net)}`, `${when}: thực đạt ${fmt(net, 2)} tỷ, kế hoạch ${fmt(due, 2)} tỷ.`, 'Xem khoản chi vượt ở Định mức.', '#/dashboard');
    for (const [name, gap, q, id] of gaps(REV(), m, st, seen)) if (q !== null && q * 100 < reach) add(`r-${id}`, 'warn', 'Doanh thu', `${name} đạt ${pct(q)} kế hoạch`, `${when}: hụt ${money(-gap)}.`, 'Kiểm tra giá, sản lượng và chương trình bán của kênh này.', '#/dashboard');
    for (const [name, gap, q, id] of gaps(COST(), m, st, seen)) if (q !== null && (q - 1) * 100 > over) add(`c-${id}`, (q - 1) * 100 > over * 2 ? 'bad' : 'warn', 'Chi phí', q === Infinity ? `${name}: chi khi kế hoạch bằng 0` : `${name} vượt ${pct(q - 1)} kế hoạch`, `${when}: chi thêm ${money(gap)}.`, 'Hỏi người phụ trách lý do, rồi giữ mức chi các tháng còn lại.', '#/3/1');
  }
  if (m.ratio === null || m.ratio >= 1) add('debt', 'bad', 'Tài chính', m.ratio === null ? 'Vốn chủ sở hữu đang âm' : `Nợ bằng ${fmt(m.ratio, 2)} lần vốn chủ`, `Nợ ${fmt(m.debt)} tỷ, vốn chủ ${fmt(m.equity)} tỷ. Ngưỡng là 1.`, 'Giữ lại lợi nhuận hoặc giảm vay.', '#/7');
  if (st.goal.over !== null && wc.overdue * 100 > st.goal.over) add('debtors', 'warn', 'Công nợ', `${pct(wc.overdue)} công nợ đã quá hạn`, `Mục tiêu tối đa ${fmt(st.goal.over, 0)}%. Tổng khách nợ ${money(wc.receivable)}.`, 'Gọi các khách nợ quá hạn lâu nhất trước.', '#/von-luu-dong');
  const caps = limits(m, st).filter((x) => x.kind === 'bad' || x.kind === 'warn'), spentOut = caps.some((x) => x.kind === 'bad');
  if (caps.length) add('cap', spentOut ? 'bad' : 'warn', 'Chi phí', `${caps.length} nhãn ${spentOut ? 'vượt' : 'có nguy cơ vượt'} hạn mức năm`, `${caps.map((x) => `${x.label} (ước ${x.cap > 0 ? pct(x.end / x.cap) : 'vượt'})`).join(', ')}.`, 'Giảm chi các tháng còn lại hoặc xin thêm hạn mức.', '#/3/1');
  const wait = st.a.has.filter((h, i) => h && i >= st.closed).length;
  if (wait) add('close', 'info', 'Sổ sách', `${wait} tháng đủ số nhưng chưa đóng sổ`, 'Tháng chưa đóng vẫn sửa được, nên báo cáo có thể thay đổi.', 'Kiểm tra số rồi đóng sổ.', '#/thuc-dat');
  const off = st.x.set.off;
  if (!off['du-an']) for (const p of projectsOf(st.x.prj.task)) if (p.cpi < 0.9 || p.late) add(`p-${p.k}`, p.cpi < 0.7 ? 'bad' : 'warn', 'Dự án', `${p.short}: ${p.late ? `${p.late} việc trễ hạn` : 'chi nhiều hơn phần việc đã làm'}`, `Xong ${pct(p.prog, 0)}, đã chi ${p.bac > 0 ? pct(p.ac / p.bac, 0) : '—'} ngân sách (CPI ${fmt(p.cpi, 2)}).`, 'Mở dự án để xem việc nào đang giữ tiến độ.', '#/du-an');
  const weak = team(st.x.hr).person.filter((x) => x !== null && x < 80).length;
  if (weak) add('staff', 'info', 'Nhân sự', `${weak} người có điểm KPI dưới 80%`, 'Điểm trung bình các tháng đã chấm.', 'Trao đổi với từng người ở tab Theo dõi.', '#/4/7');
  const o = operate(m, st), kd = o.revkd.year;
  if (kd !== null && m.rev > 0 && Math.abs(kd / 1e9 / m.rev - 1) > 0.1) add('kd', 'info', 'Vận hành', 'Kế hoạch phòng kinh doanh lệch với P&L', `Phòng cộng được ${money(kd / 1e9)}, P&L là ${fmt(m.rev)} tỷ.`, 'Thống nhất một con số giữa hai kế hoạch.', '#/6/3');
  const rank = { bad: 0, warn: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}
const mark = (a) => `${a.name}|${a.why}`;
/** Not yet marked as read. A changed number makes an alert new again. */
export const unread = (m, st) => alerts(m, st).filter((a) => st.x.seen[a.id] !== mark(a));

/** Written remarks for some months, in four parts. Each line: [tone, text]. */
export function remarks(m, st, idx = ALL) {
  const seen = seenIn(st, idx), when = months(seen), P = (k) => on(m.t[k], seen), A = (k) => on(st.a.t[k], seen), rev = [], cost = [], net = [], cash = [];
  rev.push(['', `Kế hoạch ${months(idx)}: doanh thu ${fmt(on(m.t.rev, idx))} tỷ${idx.length === 12 ? `, ${m.revGrowth < 0 ? 'giảm' : 'tăng'} ${pct(Math.abs(m.revGrowth))} so năm 2026` : ''}.`]);
  net.push([on(m.t.net, idx) < 0 ? 'bad' : '', `Kế hoạch lãi ròng ${fmt(on(m.t.net, idx), 2)} tỷ, bằng ${pct(on(m.t.net, idx) / on(m.t.rev, idx))} doanh thu.`]);
  if (seen.length) {
    const r = P('rev') > 0 ? A('rev') / P('rev') : 1, [up] = gaps(REV(), m, st, seen).filter((x) => x[1] > 0), [down] = gaps(REV(), m, st, seen).filter((x) => x[1] < 0);
    rev.push([r >= 1 ? 'good' : 'bad', `${when} thực đạt ${fmt(A('rev'))} tỷ, bằng ${pct(r)} kế hoạch cùng tháng.`]);
    if (up) rev.push(['good', `Kênh vượt nhiều nhất là ${up[0]}, thêm ${money(up[1])}.`]);
    if (down) rev.push(['bad', `Kênh hụt nhiều nhất là ${down[0]}, thiếu ${money(-down[1])}.`]);
    const c = gaps(COST(), m, st, seen), more = c.filter((x) => x[1] > 5e-4), less = c.filter((x) => x[1] < -5e-4), total = sum(c.map((x) => x[1]));
    cost.push([total > 0 ? 'bad' : 'good', `${when} tổng chi phí ${total > 0 ? 'cao' : 'thấp'} hơn kế hoạch ${money(Math.abs(total))}. ${more.length} khoản vượt, ${less.length} khoản tiết kiệm.`]);
    if (more[0]) cost.push(['bad', `Vượt nhiều nhất: ${more.slice(0, 3).map((x) => `${x[0]} (+${money(x[1])})`).join(', ')}.`]);
    if (less[0]) cost.push(['good', `Tiết kiệm nhiều nhất: ${less[0][0]} (${money(-less[0][1])}).`]);
    net.push([A('net') >= P('net') ? 'good' : 'bad', `${when} lãi ròng ${fmt(A('net'), 2)} tỷ, ${A('net') >= P('net') ? 'cao' : 'thấp'} hơn kế hoạch ${money(Math.abs(A('net') - P('net')))}.`]);
    const g = (D) => D('rev') ? D('gross') / D('rev') : 0;
    net.push(['', `Biên gộp thực đạt ${pct(g(A))}, kế hoạch ${pct(g(P))}.`]);
  } else { rev.push(['', 'Chưa có thực đạt trong kỳ này.']); cost.push(['', 'Chưa có thực đạt trong kỳ này.']); }
  net.push([m.safety * 100 < st.x.set.safe ? 'bad' : 'good', m.profit < 0 ? `Cả năm đang dưới mốc hòa vốn ${fmt(m.breakEven)} tỷ.` : `Cả năm: doanh thu có thể hụt ${pct(m.safety)} trước khi hết lãi.`]);
  const need = m.needMonths.filter((i) => idx.includes(i)), low = idx.reduce((a, i) => (m.cash[i] < m.cash[a] ? i : a), idx[0]);
  cash.push([need.length ? 'bad' : 'good', need.length ? `${need.length} tháng dưới ngưỡng ${PLAN.threshold} tỷ: ${list(need)}.` : `Không tháng nào dưới ngưỡng ${PLAN.threshold} tỷ.`]);
  cash.push(['', `Số dư thấp nhất trong kỳ là ${fmt(m.cash[low])} tỷ, cuối T${low + 1}.`]);
  const last = idx.filter((i) => st.act.cash[i] !== null).at(-1);
  if (last !== undefined) { const d = st.act.cash[last] - m.cash[last]; cash.push([d < 0 ? 'bad' : 'good', `Tiền thật cuối T${last + 1} là ${fmt(st.act.cash[last])} tỷ, ${Math.abs(d) < 0.05 ? 'bằng dự báo' : `${d < 0 ? 'thấp' : 'cao'} hơn dự báo ${fmt(Math.abs(d))} tỷ`}.`]); }
  return { rev, cost, net, cash };
}
export const PARTS = [['rev', '📈 Doanh thu'], ['cost', '🧾 Chi phí'], ['net', '💰 Lợi nhuận & biên'], ['cash', '💧 Dòng tiền']];
export const bullets = (lines) => `<ul class="remarks">${lines.map(([t, x]) => `<li class="${t}">${x}</li>`).join('')}</ul>`;

const LEVEL = { bad: ['Cần xử lý', 'bad'], warn: ['Chú ý', 'warn'], info: ['Để biết', ''] };
function alertPage(m, st) {
  const all = alerts(m, st), isNew = (a) => st.x.seen[a.id] !== mark(a), pick = st.ui.al, n = (l) => all.filter((a) => a.level === l).length;
  const rows = all.filter((a) => (pick === 'new' ? isNew(a) : pick === 'all' || a.level === pick));
  return `<div class="tiles">${tile('Cần xử lý', String(n('bad')), 'nên xem hôm nay', '#dc2626')}${tile('Chú ý', String(n('warn')), 'theo dõi trong tháng', '#b45309')}${tile('Để biết', String(n('info')), 'không gấp', '#0369a1')}${tile('Chưa xem', String(all.filter(isNew).length), 'số đổi thì cảnh báo hiện lại', '#4f46e5')}</div>
    ${chips('Hiện', [['ui.al.new', 'Chưa xem', pick === 'new'], ['ui.al.all', 'Tất cả', pick === 'all'], ['ui.al.bad', 'Cần xử lý', pick === 'bad'], ['ui.al.warn', 'Chú ý', pick === 'warn'], ['ui.al.info', 'Để biết', pick === 'info']], `${rows.length} cảnh báo`)}
    ${rows.length ? `<ul class="alerts">${rows.map((a) => `<li class="${a.level}"><div><p><span class="pill ${LEVEL[a.level][1]}">${LEVEL[a.level][0]}</span><small>${a.area}</small></p><h3>${esc(a.name)}</h3><p>${esc(a.why)}</p><p class="todo"><b>Nên làm:</b> ${a.todo}</p></div><div class="row-actions"><a class="btn" href="${a.href}" data-k="al${a.id}">Mở màn liên quan</a><button type="button" class="btn" data-k="do.seen.${a.id}" aria-label="${isNew(a) ? 'Đánh dấu đã xem' : 'Đánh dấu chưa xem'}: ${esc(a.name)}" ${st.locked ? 'disabled' : ''}>${isNew(a) ? '✓ Đã xem' : '↺ Chưa xem'}</button></div></li>`).join('')}</ul>` : card('<p class="empty">Không có cảnh báo nào ở nhóm này.</p>')}
    <p class="note">Cảnh báo được tính bằng quy tắc cố định từ số trong app, không dùng A.I. Đổi ngưỡng ở <a href="#/cai-dat/1">Cài đặt</a>.</p>`;
}
function remarkPage(m, st) {
  const r = remarks(m, st);
  return `<div class="g2">${PARTS.map(([k, name]) => card(title(name, 'Tự viết lại mỗi khi số thay đổi') + bullets(r[k]) + `<label class="say"><b>Nhận định của bạn</b><textarea data-k="text.say.${k}" rows="3" maxlength="600" placeholder="Viết lý do, việc cần làm, người phụ trách…" ${st.locked ? 'disabled' : ''}>${esc(st.x.say[k])}</textarea></label>`)).join('')}</div>
    <p class="note">Phần tự viết dùng quy tắc cố định từ số trong app, không dùng A.I. Cả hai phần đều vào khối “Nhận xét điều hành” của báo cáo.</p>`;
}
export const ACTIONS = { seen: (x, id, { m, st }) => { const a = alerts(m, st).find((v) => v.id === id); if (!a) return; if (x.seen[id] === mark(a)) delete x.seen[id]; else x.seen[id] = mark(a); } };
export const MODULES = { 'canh-bao': { menu: 'Nhận xét & cảnh báo', icon: '🧠', color: '#4f46e5', tabs: ['🚨 Cảnh báo', '✍️ Nhận xét'], eyebrow: 'Báo cáo & nhận xét', h: 'Nhận xét & cảnh báo 2027', sub: 'Điều gì đang lệch, vì sao và nên làm gì', view: (m, st, tab) => (tab ? remarkPage : alertPage)(m, st) } };
