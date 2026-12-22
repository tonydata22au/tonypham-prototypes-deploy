// The overview: one page that points to whatever needs attention first. Everything reads the live plan (m) and the actuals (st.a).
import { PLAN, LINES } from './model.js';
import { fmt, MONTHS, combo } from './charts.js';
import { ALL, on } from './common.js';
import { capital } from './cash.js';
import { pct, delta, list, card, title, legend, tile, money, share } from './ui.js';

const KH = '#a5b4fc', TD = '#4f46e5';
const reach = (act, plan) => (plan > 0 && act > 0 ? act / plan : null);
const mark = (r) => (r === null ? '<span class="pill">—</span>' : `<span class="pill ${r >= 1 ? 'ok' : r >= 0.85 ? 'warn' : 'bad'}">${share(r)}</span>`);

// ---------- Overview ----------
function overall(m, st, tab, w) {
  const a = st.a, seen = ALL.filter((i) => a.has[i]), later = ALL.filter((i) => !a.has[i]), half = w > 700 ? w / 2 - 28 : w;
  const f = (k) => on(a.t[k], seen) + on(m.t[k], later), r = (k) => (seen.length ? reach(on(a.t[k], seen), on(m.t[k], seen)) : null);
  const over = LINES.filter((l) => l.group === 'cogs' || l.group === 'opex').map((l) => [l.name, on(a.rows[l.id], seen) - on(m.rows[l.id], seen)]).filter((x) => x[1] > 0.0005).sort((x, y) => y[1] - x[1]);
  const wait = a.has.filter((h, i) => h && i >= st.closed).length, wc = capital(m, st);
  const signals = [
    [m.profit < 0 ? 'bad' : m.safety * 100 < st.x.set.safe ? 'warn' : 'ok', 'Biên an toàn', m.profit < 0 ? `Kế hoạch đang lỗ ${fmt(-m.profit, 2)} tỷ` : `Doanh thu có thể giảm ${pct(m.safety)} trước khi lỗ`, '#/hoa-von'],
    [m.needMonths.length ? 'bad' : 'ok', 'Dòng tiền', m.needMonths.length ? `${m.needMonths.length} tháng dưới ngưỡng ${PLAN.threshold} tỷ: ${list(m.needMonths)}` : 'Không tháng nào dưới ngưỡng an toàn', '#/2'],
    [!seen.length ? '' : on(a.t.net, seen) >= on(m.t.net, seen) ? 'ok' : r('net') >= 0.85 ? 'warn' : 'bad', 'Lợi nhuận thực đạt', seen.length ? `${fmt(on(a.t.net, seen), 2)} tỷ, kế hoạch cùng kỳ ${fmt(on(m.t.net, seen), 2)} tỷ` : 'Chưa có thực đạt', '#/dashboard'],
    [over.length ? 'warn' : seen.length ? 'ok' : '', 'Chi phí vượt kế hoạch', over.length ? `${over.length} khoản, nhiều nhất: ${over[0][0]} (+${money(over[0][1])})` : seen.length ? 'Không khoản nào vượt' : 'Chưa có thực đạt', '#/3/1'],
    [m.ratio !== null && m.ratio < 1 ? 'ok' : 'bad', 'Nợ / Vốn chủ', m.ratio === null ? 'Vốn chủ âm' : `Hệ số ${fmt(m.ratio, 2)}, ngưỡng 1`, '#/7'],
    [st.goal.over !== null && wc.overdue * 100 > st.goal.over ? 'warn' : 'ok', 'Công nợ quá hạn', `${pct(wc.overdue)} tổng phải thu${st.goal.over === null ? '' : `, mục tiêu tối đa ${fmt(st.goal.over, 0)}%`}`, '#/von-luu-dong'],
    [wait ? 'warn' : 'ok', 'Đóng sổ', wait ? `${wait} tháng đã đủ số, chờ đóng` : 'Không có tháng chờ đóng', '#/thuc-dat/1'],
  ];
  const NAME = { ok: 'Tốt', warn: 'Chú ý', bad: 'Cần xử lý', '': 'Chưa có số' };
  return `<div class="tiles">${tile('Doanh thu', `${fmt(m.rev)} tỷ`, `${delta(m.revGrowth * 100)} so 2026`, '#0f766e', mark(r('rev')))}${tile('Lợi nhuận ròng', `${fmt(m.profit, 2)} tỷ`, `biên ${pct(m.margin)}`, '#4f46e5', mark(r('net')))}${tile('Dự báo cả năm', `${fmt(f('net'), 2)} tỷ lãi`, `doanh thu ${fmt(f('rev'))} tỷ`, '#7c3aed')}${tile('Hòa vốn', `${fmt(m.breakEven)} tỷ`, `biên an toàn ${pct(m.safety)}`, '#b45309')}${tile('Tiền thấp nhất', `${fmt(m.cash[m.lowMonth])} tỷ`, `Tháng ${m.lowMonth + 1}`, '#dc2626')}${tile('Vốn lưu động', money(wc.net), `vòng tiền ${fmt(wc.ccc)} ngày`, '#0369a1')}</div>
    ${card(title('🚦 Điều cần xem trước', 'Mỗi dòng mở màn chi tiết. Phần trăm cạnh doanh thu và lợi nhuận là mức đạt của các tháng đã có thực đạt.') + `<ul class="signals">${signals.map(([k, name, text, href]) => `<li><a href="${href}"><span class="pill ${k}">${NAME[k]}</span><b>${name}</b><span>${text}</span><i aria-hidden="true">→</i></a></li>`).join('')}</ul>`)}
    <div class="g2">${card(title('Doanh thu theo tháng', 'Kế hoạch và thực đạt (tỷ đồng)') + legend([[KH, 'Kế hoạch'], [TD, 'Thực đạt']]) + combo(half, { labels: MONTHS, label: 'Doanh thu theo tháng', bars: [['Kế hoạch', KH, m.t.rev], ['Thực đạt', TD, a.t.rev.map((v, i) => (a.has[i] ? v : null))]] }))}
    ${card(title('Số dư tiền cuối tháng', 'Dự báo và thực đạt (tỷ đồng)') + legend([['#0369a1', 'Dự báo', 'line'], ['#ea580c', 'Thực đạt', 'line']]) + combo(half, { labels: MONTHS, area: true, limit: [PLAN.threshold, `Ngưỡng ${PLAN.threshold} tỷ`], label: 'Số dư tiền theo tháng', lines: [['Dự báo', '#0369a1', m.cash], ['Thực đạt', '#ea580c', st.act.cash]] }))}</div>`;
}

/** Modules beyond the seven tasks, keyed by their address. */
export const MODULES = {
  'tong-quan': { menu: 'Tổng quan', icon: '🏠', color: '#4f46e5', tabs: [], eyebrow: 'Phân tích hiệu quả', h: 'Tổng quan điều hành 2027', sub: 'Tình hình chung và những điều cần xem trước', view: overall },
};
