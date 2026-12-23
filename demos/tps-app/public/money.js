// The overview: one card per question, each answered from one module. Everything reads the live plan (m) and the actuals (st.a).
import { PLAN, flows } from './model.js';
import { fmt, MONTHS, spark } from './charts.js';
import { ALL, on, range, basis, cash, unitBar } from './common.js';
import { capital } from './cash.js';
import { board, level } from './kpi.js';
import { breakFigures } from './breakeven.js';
import { forecast, accuracy, supply, tr } from './supply.js';
import { projectsOf } from './projects.js';
import { position, warnings } from './position.js';
import { pct, signed, sum, esc, list } from './ui.js';

const STATE = { ok: ['Tốt', '#059669'], warn: ['Theo dõi', '#d97706'], bad: ['Cảnh báo', '#dc2626'], info: ['Có số', '#4f46e5'], off: ['Chưa có số', '#94a3b8'] };
const worst = (kinds) => ['bad', 'warn', 'ok'].find((k) => kinds.includes(k)) ?? 'off';

/** The answers: { id: module address, kind, tiles: [label, value, note, colour], say: [bold, text], line, unitless }. */
export function answers(m, st) {
  const b = basis(m, { ...st, ui: { ...st.ui, ctx: 'now' } }), all = st.ui.label === 'all', seen = ALL.filter((i) => st.a.has[i]), $ = (x) => cash(st, x), S = st.x.sup, of = (x, y) => (y > 0 ? pct(x / y) : '—'), out = [];
  const add = (id, icon, group, ask, open, kind, tiles, say, line = null) => out.push({ id, icon, group, ask, open, kind, tiles, say, line });
  const G = '#059669', R = '#dc2626', V = '#4338ca', K = '#1e293b', A = '#d97706';

  const T = Object.fromEntries(['rev', 'cogs', 'gross', 'opex', 'net'].map((k) => [k, sum(b.t[k])])), nm = T.rev > 0 ? T.net / T.rev : 0;
  add('dashboard', '📈', 'Lãi/lỗ & biên', 'Doanh nghiệp lãi hay lỗ?', 'Dashboard P&L', !T.rev ? 'off' : T.net < 0 ? 'bad' : nm < 0.03 ? 'warn' : 'ok',
    [['Doanh thu', $(T.rev), 'Kế hoạch · Cả năm 2027', V], ['Giá vốn (COGS)', $(T.cogs), `${of(T.cogs, T.rev)} doanh thu`, K], ['Biên gộp', of(T.gross, T.rev), 'Lợi nhuận gộp / Doanh thu', G], ['Chi phí HĐ (OPEX)', $(T.opex), `${of(T.opex, T.rev)} doanh thu`, K]],
    !T.rev ? ['Chưa có doanh thu', 'cho nhãn đang chọn.'] : T.net < 0 ? ['Đang lỗ:', `kế hoạch lỗ ${fmt(-T.net)} tỷ trong kỳ.`] : [nm < 0.03 ? 'Lãi mỏng' : 'Hiệu quả tốt', `— biên ròng ${pct(nm)}, LN ròng kế hoạch ${fmt(T.net)} tỷ trong kỳ.`], b.t.rev);

  const F = flows(m.cash, m.t.rev), low = Math.min(...m.cash);
  add('2', '💵', 'Dòng tiền', 'Tiền có đủ để vận hành không?', 'Dòng tiền', low < 0 ? 'bad' : m.needMonths.length ? 'warn' : 'ok',
    [['Tổng thu', $(sum(F.in)), 'Cả năm', G], ['Tổng chi', $(sum(F.out)), 'Cả năm', R], ['Dòng tiền thuần', `${sum(F.net) > 0 ? '+' : ''}${$(sum(F.net))}`, 'Thu − Chi · Cả năm', sum(F.net) < 0 ? R : G], ['Số dư cuối kỳ', $(m.cash[11]), 'Cuối T12 · lũy kế từ đầu năm', V]],
    m.needMonths.length ? [low < 0 ? 'Âm quỹ:' : 'Tồn quỹ mỏng:', `số dư dưới ngưỡng tối thiểu ${PLAN.threshold} tỷ ở ${list(m.needMonths)}.`] : ['Đủ tiền', `— không tháng nào dưới ngưỡng ${PLAN.threshold} tỷ, thấp nhất ${fmt(low)} tỷ ở T${m.lowMonth + 1}.`], m.cash);

  const W = capital(m, st), days = (x) => `${fmt(x, 0)} ngày`;
  add('von-luu-dong', '🔄', 'Vốn lưu động', 'Vốn đang kẹt ở đâu?', 'Vốn lưu động', W.has ? 'info' : 'off',
    [['Chu kỳ tiền mặt (CCC)', days(W.ccc), 'DIO + DSO − DPO', V], ['Vốn lưu động', $(W.net), 'Tồn + Phải thu − Phải trả', V], ['Tồn kho (DIO)', days(W.dio), `${fmt(W.stock)} tỷ`, K], ['Phải thu (DSO)', days(W.dso), `${fmt(W.receivable)} tỷ`, K]],
    [`CCC = ${days(W.ccc)}:`, 'số ngày tiền bị giam trong vốn lưu động. Càng ngắn càng tốt.']);

  const B = board(m, st), marks = st.kpis.filter((k) => k.on).map((k) => { const { r } = B.at(k, seen); return { k, r, s: level(k, r) }; }), had = marks.filter((x) => x.r !== null), good = had.filter((x) => x.s === 'ok').length, near = had.filter((x) => x.s === 'warn').length, avg = had.length ? sum(had.map((x) => Math.max(0, Math.min(x.r, 2)))) / had.length : null, bad = had.length - good - near;
  add('kpi/1', '🎯', 'Mục tiêu', 'Có đạt mục tiêu KPI không?', 'KPI Tài chính', !had.length ? 'off' : bad * 2 > had.length ? 'bad' : bad + near ? 'warn' : 'ok',
    [['Tổng KPI', String(marks.length), had.length === marks.length ? 'Đều đã có số' : `${had.length} chỉ số có số`, V], ['Đạt mục tiêu', `${good}/${had.length}`, had.length ? `Tỷ lệ đạt ${pct(good / had.length, 0)}` : 'Chưa có thực đạt', G], ['Tỷ lệ đạt trung bình', avg === null ? '—' : pct(avg), 'Bình quân % đạt các chỉ số', avg !== null && avg < 0.85 ? R : G], ['Cần chú ý (85–99%)', String(near), 'Tiệm cận mục tiêu', A]],
    !had.length ? ['Chưa chấm được KPI:', 'nhập thực đạt để có số so sánh.'] : bad ? ['KPI chưa đạt:', `${bad}/${had.length} chỉ số dưới mức cần chú ý, xem ${had.filter((x) => x.s === 'bad').slice(0, 2).map((x) => esc(x.k.name)).join(', ')}.`] : near ? ['Gần đạt:', `${near} chỉ số tiệm cận mục tiêu.`] : ['Đạt toàn bộ', `— ${good} chỉ số đều đạt mục tiêu.`]);

  const E = breakFigures(m, b), act = on(st.a.t.rev, seen), ahead = act - E.be; let run = 0; const pass = b.t.rev.findIndex((v) => (run += v) >= E.be);
  if (all) add('hoa-von', '⚖️', 'Hòa vốn', 'Đã vượt điểm hòa vốn chưa?', 'Điểm hòa vốn', E.safety < 0 ? 'bad' : E.safety * 100 < st.x.set.safe || (seen.length && ahead < 0) ? 'warn' : 'ok',
    [['Doanh thu hòa vốn', $(E.be), `FC ${fmt(E.fixed)} tỷ / CM ${pct(m.contribution, 0)}`, V], ['Tỷ suất số dư đảm phí', pct(m.contribution), '(Doanh thu − Biến phí) / Doanh thu', G], ['Biên an toàn (MOS)', pct(E.safety), E.safety < 0 ? 'Nguy cơ rủi ro cao' : 'Doanh thu kế hoạch so mốc', E.safety < 0 ? R : G], ['Doanh thu thực đạt − mốc', `${ahead > 0 ? '+' : ''}${$(ahead)}`, seen.length ? `Thực đạt ${fmt(act)} tỷ · ${range(seen)}` : 'Chưa có thực đạt', ahead < 0 ? R : G]],
    E.safety < 0 ? ['Dưới điểm hòa vốn:', `kế hoạch ${fmt(E.rev)} tỷ còn thiếu ${fmt(E.be - E.rev)} tỷ.`] : ahead >= 0 && seen.length ? ['Đã vượt điểm hòa vốn', `— thực đạt hơn mốc ${fmt(ahead)} tỷ.`] : ['Chưa tới mốc hòa vốn:', `thực đạt còn thiếu ${fmt(-ahead)} tỷ; theo kế hoạch sẽ vượt trong ${pass < 0 ? 'năm sau' : MONTHS[pass]}.`]);
  else out.push({ id: 'hoa-von', icon: '⚖️', group: 'Hòa vốn', ask: 'Đã vượt điểm hòa vốn chưa?', open: 'Điểm hòa vốn', kind: 'off', tiles: [], say: ['Chỉ tính cho toàn công ty:', 'chọn “Tất cả Nhãn” ở thanh trên để xem.'] });

  const next = S.fcs.find((f) => f.span !== 'past' && f.id === S.sent?.fc) ?? S.fcs.find((f) => f.span !== 'past' && f.lock) ?? S.fcs.find((f) => f.span !== 'past'), past = S.fcs.find((f) => f.span === 'past' && f.lock) ?? S.fcs.find((f) => f.span === 'past'), N1 = next && forecast(S, next), Q = past && accuracy(forecast(S, past)), hit = Q?.wape == null ? null : Math.max(0, 1 - Q.wape);
  add('cung-ung/0', '🔮', 'Dự báo bán', 'Bán được bao nhiêu? Dự báo có chuẩn?', 'Dự báo bán', !N1 && hit === null ? 'off' : hit === null ? 'info' : hit >= 0.85 ? 'ok' : hit >= 0.7 ? 'warn' : 'bad',
    [['Doanh thu dự báo', N1 ? $(N1.rev / 1000) : '—', next ? `${esc(next.name)} · 12 kỳ` : 'Chưa có bản dự báo', V], ['Sản lượng dự báo', N1 ? fmt(N1.qty, 0) : '—', 'Mọi mặt hàng — đơn vị bán', K], ['Độ chính xác dự báo', hit === null ? '—' : pct(hit), hit === null ? 'Chưa có kỳ để đối chiếu' : '100% − sai số bình quân', hit !== null && hit < 0.7 ? R : G], ['Lệch dự báo vs thực tế', Q?.bias == null ? '—' : `${signed(Q.bias * 100)}%`, Q?.bias == null ? '' : Q.bias > 0 ? 'Dự báo CAO hơn bán thật' : 'Dự báo THẤP hơn bán thật', Q?.bias != null && Math.abs(Q.bias) <= 0.1 ? G : K]],
    hit === null ? ['Chưa đối chiếu:', 'cần một bản dự báo cho các kỳ đã bán.'] : [hit >= 0.85 ? 'Dự báo bám sát thực tế' : 'Dự báo còn lệch', `— độ chính xác bình quân ${pct(hit)}.`]);

  const O = S.orders.length ? supply(S) : null, late = O ? O.rows.filter((r) => sum(r.lost) > 0) : [], risk = sum(late.map((r) => r.risk)), stuck = O ? O.rows.filter((r) => r.tied > 0) : [];
  add('cung-ung/1', '📦', 'Cung ứng', 'Cần mua gì? Có thiếu hàng không?', 'Kế hoạch Bán & Cung ứng', !O ? 'off' : !late.length ? 'ok' : risk > O.rev * 0.05 ? 'bad' : 'warn',
    !O ? [] : [['Tiền mua hàng', tr(O.buy), '12 kỳ tới', V], ['Phải trả nhà cung cấp', tr(sum(O.pay)), 'Theo hạn thanh toán', K], ['Mặt hàng có thể thiếu', String(late.length), risk ? `Nguy cơ mất ${tr(risk)} doanh thu` : 'Không mặt hàng nào', late.length ? R : G], ['Hàng tồn thừa', tr(sum(stuck.map((r) => r.tied))), `${stuck.length} mặt hàng`, stuck.length ? A : G]],
    !O ? ['Chưa có đơn mua:', 'tạo đơn mua từ một bản dự báo.'] : late.length ? ['Có thể thiếu hàng:', `${late.slice(0, 2).map((r) => esc(r.name)).join(', ')}${late.length > 2 ? ` và ${late.length - 2} mặt hàng nữa` : ''}.`] : ['Đủ hàng', '— lượng đặt mua đáp ứng hết nhu cầu dự báo.']);

  const P = projectsOf(st.x.prj.task).filter((p) => p.status !== 'done'), slow = sum(P.map((p) => p.late)), high = sum(P.map((p) => p.high.length)), risky = P.filter((p) => p.health[1] === 'bad');
  add('du-an', '🗂️', 'Dự án', 'Dự án có đúng tiến độ và ngân sách?', 'Dự án', P.length ? worst(P.map((p) => p.health[1])) : 'off',
    !P.length ? [] : [['Dự án đang theo dõi', String(P.length), `${P.filter((p) => p.health[1] === 'ok').length} dự án tốt`, V], ['Tiến độ bình quân', pct(sum(P.map((p) => p.prog)) / P.length, 0), 'Theo khối lượng việc', K], ['Việc trễ hạn', String(slow), slow ? 'Cần đôn đốc' : 'Không việc nào', slow ? R : G], ['Rủi ro cao', String(high), high ? 'Đang mở' : 'Không có', high ? A : G]],
    !P.length ? ['Chưa có dự án nào', 'đang chạy.'] : risky.length ? ['Cần xem ngay:', `${esc(risky[0].name)} có điểm sức khỏe ${fmt(risky[0].points, 0)}/100.`] : slow || high ? ['Theo dõi thêm:', `${slow} việc trễ hạn, ${high} rủi ro cao đang mở.`] : ['Đúng tiến độ', '— không việc trễ, không rủi ro cao.']);

  const p = position(m, st), lev = p.equity[11] > 0 ? p.debt[11] / p.equity[11] : null, hot = warnings(m, st).filter((w) => w.off.length);
  add('7', '🧾', 'Tình hình tài chính', 'Nợ và vốn có an toàn không?', 'Tình hình tài chính', lev === null || lev >= 1 ? 'bad' : hot.length ? 'warn' : 'ok',
    [['Tổng tài sản', $(p.assets[11]), 'Cuối T12/2027', V], ['Nợ phải trả', $(p.debt[11]), 'Cuối T12/2027', A], ['Vốn chủ sở hữu', $(p.equity[11]), 'Cuối T12/2027', p.equity[11] < 0 ? R : G], ['Nợ / Vốn chủ', lev === null ? '—' : `${fmt(lev, 2)} lần`, 'Ngưỡng 1 lần', K]],
    lev === null ? ['Vốn chủ âm:', 'cần bổ sung vốn hoặc giảm nợ.'] : hot.length ? ['Có chỉ số vượt ngưỡng:', `${hot.slice(0, 2).map((w) => `${w.name.toLowerCase()} (${range(w.off)})`).join(', ')}.`] : ['An toàn', '— năm chỉ số tài chính đều trong ngưỡng.'], p.equity);

  // A module that is switched off shows how to turn it on instead of its figures.
  return out.map((x) => (st.x.set.off[x.id.split('/')[0]] ? { ...x, kind: 'off', tiles: [], line: null, id: 'cai-dat', open: 'Quản lý mô-đun', say: ['Mô-đun đang tắt.', 'Bật lại để thẻ này có số.'] } : x));
}

function overall(m, st) {
  const cards = answers(m, st), n = (k) => cards.filter((c) => c.kind === k).length, all = n('bad') ? 'bad' : n('warn') ? 'warn' : n('ok') ? 'ok' : 'off', TEXT = { bad: 'Cần xử lý ngay', warn: 'Cần theo dõi', ok: 'Đang khỏe', off: 'Chưa có số' };
  const count = (k, text) => (n(k) ? `<span class="ov-chip"><i style="background:${STATE[k][1]}"></i>${n(k)} ${text}</span>` : '');
  return `<section class="card ov-health" style="--c:${STATE[all][1]}"><div><small>Sức khỏe doanh nghiệp</small><strong>${TEXT[all]}</strong></div><p>${count('ok', 'tốt')}${count('warn', 'theo dõi')}${count('bad', 'cảnh báo')}${count('off', 'chưa có số')}</p><em>📅 2027 · 🏷️ ${st.ui.label === 'all' ? 'Tất cả nhãn' : esc(st.ui.label)} · 💲 ${{ ty: 'tỷ', trieu: 'triệu' }[st.ui.du] ?? 'đồng'}</em></section>
    ${unitBar(st)}
    <div class="ov-grid">${cards.map((c) => `<section class="card ov-card ${c.kind}" style="--c:${STATE[c.kind][1]}"><header><span class="ov-ico" aria-hidden="true">${c.icon}</span><div><small>${c.group}</small><h3>${c.ask}</h3></div><span class="ov-tag">${STATE[c.kind][0]}</span></header>
      ${c.tiles.length ? `<dl>${c.tiles.map(([t, v, note, color]) => `<div><dt title="${t}">${t}</dt><dd title="${v}" style="color:${color}">${v}</dd><small title="${note}">${note}</small></div>`).join('')}</dl>` : ''}<p class="ov-say"><b>${c.say[0]}</b> ${c.say[1]}</p>
      <footer>${c.line ? spark(c.line, '#4f46e5', `${c.group} theo tháng`) : '<span></span>'}<a class="btn" href="#/${c.id}">Mở ${c.open} →</a></footer></section>`).join('')}</div>`;
}

/** Modules beyond the seven tasks, keyed by their address. */
export const MODULES = {
  'tong-quan': { menu: 'Tổng quan', icon: '🏠', color: '#4f46e5', labels: true, tabs: [], eyebrow: 'Phân tích', h: 'Tổng quan sức khỏe doanh nghiệp', h1: 'Tổng quan sức khỏe doanh nghiệp', sub: 'Một màn trả lời nhanh: <b>doanh nghiệp đang khỏe hay yếu?</b> Mỗi thẻ gom số từ một mô-đun và trả lời đúng một câu hỏi. Đọc lướt dải màu bên trái để thấy ngay điểm nóng. Số cập nhật theo <b>Nhãn</b> đang chọn ở thanh trên; mô-đun đang tắt hoặc chưa có số sẽ hiện thẻ hướng dẫn.', view: overall },
};
