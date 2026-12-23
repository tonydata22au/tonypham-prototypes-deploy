import { PLAN, actuals, CAP_NAMES } from './model.js';
import { turnedOff } from './settings.js';
import { fmt, MONTHS, PATHS, rampChart, cashChart, thermometer, pathsChart, balanceChart, spark } from './charts.js';
import { pct, signed, delta, tone, list, card, title, legend, callout, stat, table, field, badge, quarters, sum } from './ui.js';
import { EXTRA, MODULES } from './modules.js';

// num, menu name, icon, colour, step title, step subtitle, menu group, tabs
// A number is one of the seven tasks, a word is a module.
export const MENU = [
  ['📋 Lập kế hoạch', [1, 5, 'nhieu-nam', 'cung-ung', 6, 4, 'du-an']],
  ['✅ Thực hiện & kiểm soát', ['thuc-dat', 3]],
  ['📊 Phân tích hiệu quả', ['tong-quan', 'dashboard', 'kpi', 'hoa-von']],
  ['💵 Dòng tiền & vốn lưu động', [2, 'von-luu-dong', 7]],
  ['📤 Báo cáo & nhận xét', ['bao-cao', 'canh-bao']],
  ['❓ Trợ giúp', ['cai-dat', 'huong-dan']],
];
export const SCREENS = [
  { n: 1, menu: 'Dự báo P&L', icon: '🎯', ico: '📈', color: '#d97706', step: 'Đặt mục tiêu 2027', sub: 'Doanh thu & lợi nhuận đích', group: 'plan', check: ['Mục tiêu doanh thu & lợi nhuận', 'Đặt đích cho cả năm 2027'], tabs: ['Đặt đích', 'Phân bổ 12 tháng', 'Theo dõi thực đạt', 'Bảng P&L 12 tháng', 'Các bản kế hoạch'] },
  { n: 2, menu: 'Dòng tiền', icon: '💧', ico: '💵', color: '#0284c7', step: 'Dự báo dòng tiền 2027', sub: 'các sếp cần làm ngay cho 2027', group: 'cash', check: ['Dự báo dòng tiền', 'Biết trước lúc thiếu / thừa tiền'], tabs: ['💧 Dự báo 12 tháng', '📅 Theo quý', '📈 Thực đạt', '💵 Dự báo dòng tiền', '🌊 Báo cáo quản trị', '⚖️ So sánh KH ↔ TĐ'] },
  { n: 3, menu: 'Định mức', icon: '⚖️', ico: '🎯', color: '#0d9488', step: 'Hòa vốn & định mức 2027', sub: 'việc các sếp cần làm ngay cho 2027', group: 'control', check: ['Hòa vốn & định mức', 'Bán bao nhiêu thì bắt đầu lãi'], tabs: ['⚖️ Hòa vốn & trần chi', '📊 Kiểm soát định mức'] },
  { n: 4, menu: 'Chiến lược & KPI nhân sự', icon: '📋', ico: '🗺️', about: 'Ba tầng nối liền: <b>Bản đồ chiến lược</b> (khía cạnh BSC → mục tiêu → mũi tên nhân-quả) → mỗi mục tiêu gắn <b>KPI từ Thư viện</b> → KPI <b>giao xuống từng nhân viên theo tháng</b>. Nhập Thực đạt hàng tháng là % đạt tự cuộn ngược lên bản đồ; KPI tài chính chỉ LINK từ tab 📌 KPI Tài chính, không nhập lại.', color: '#6d28d9', step: 'Giao KPI 2027', sub: 'giao mục tiêu cho từng phòng ban', group: 'plan', check: ['Giao KPI phòng ban', 'Chốt chỉ tiêu từng bộ phận'], tabs: ['🌳 Cây phân rã mục tiêu', '📋 Phiếu giao KPI', '📈 Theo dõi đạt', '🗺️ Bản đồ chiến lược', '📚 Thư viện KPI', '👥 Nhân sự & Phòng ban', '🧑‍💼 Giao KPI', '📈 Theo dõi'] },
  { n: 5, menu: 'Giả định & Kịch bản', icon: '🔮', ico: '🎚️', color: '#0d9488', step: 'Dựng kịch bản 2027', sub: 'chủ động ứng phó mọi tình huống', group: 'plan', check: ['Dựng kịch bản', 'Thử phương án tốt / xấu trước'], tabs: ['🔮 Kịch bản', '📈 Dự báo', '⚖️ So sánh', '🎚️ Thiết lập giả định', '🎬 Kịch bản tài chính'] },
  { n: 6, menu: 'Kế hoạch vận hành', icon: '📅', ico: '📐', color: '#0d9488', step: 'Kế hoạch vận hành 2027', sub: 'mỗi phòng một kế hoạch 12 tháng', group: 'plan', check: ['Kế hoạch vận hành', 'Lịch triển khai từng tháng'], tabs: ['🏢 Theo phòng ban', '📅 Lịch 12 tháng', '🎯 Mục tiêu năm', '📐 Kế hoạch phòng ban', '📒 Thư viện chỉ số', '📊 Dashboard vận hành'] },
  { n: 7, menu: 'Tình hình tài chính', icon: '🏦', ico: '🧾', color: '#0d9488', step: 'Dự báo tài chính 2027', sub: 'nhìn trước độ vững tài chính năm mới', group: 'cash', check: ['Dự báo tài chính tổng thể', 'Lãi lỗ · dòng tiền · cân đối'], tabs: ['🏦 Cân đối', '📊 Tài sản · Nguồn vốn', '📈 So sánh năm', '📐 Chỉ số & cảnh báo', '📅 Dự báo tổng thể'] },
];

const HEADS = {
  1: ['Lập kế hoạch 2027 · Đặt đích năm', 'Mục tiêu Doanh thu & Lợi nhuận 2027', 'Năm mới cần một con số đích rõ ràng cho cả bộ máy', '#b45309'],
  2: ['Dòng tiền · Dự báo cả năm', 'Dự báo dòng tiền 2027', 'Thấy trước tháng nào, quý nào cần tiền — để lo vốn từ bây giờ', '#0369a1'],
  3: ['Kế hoạch 2027 · Hòa vốn & định mức chi phí', 'Chốt ngưỡng an toàn & trần chi 2027', 'Bán bao nhiêu mới có lãi — và trần ngân sách cho từng khoản chi', '#1d4ed8'],
  4: ['Chiến lược · Giao mục tiêu & KPI', 'Cây mục tiêu 2027 — giao tới từng người', 'Một đích chung → chia tới từng phòng ban → tới từng nhân sự', '#6d28d9'],
  5: ['Kế hoạch tài chính · Giả định & kịch bản', 'Kịch bản Lợi nhuận 2027', 'Từ hiện tại, lợi nhuận tỏa ra ba hướng — mỗi tình huống một đường đi đã chuẩn bị sẵn', '#1d4ed8'],
  6: ['Vận hành · Kế hoạch theo phòng ban', 'Kế hoạch vận hành 2027', 'Mỗi phòng ban một lộ trình 12 tháng cụ thể — để cả bộ máy chạy đều, không ai lạc nhịp', '#1d4ed8'],
  7: ['Kế hoạch tài chính · Dự báo tình hình tài chính tổng thể', 'Bảng cân đối Dự báo 2027', 'Nhìn trước tài sản, nợ và vốn chủ năm mới — doanh nghiệp bước vào 2027 đủ vững hay chưa', '#1d4ed8'],
};

function actualCard(kind, plan, st, heading, note, mode) {
  const got = kind === 'rev' ? st.a.t.rev.map((v, i) => (st.a.hasRev[i] ? v : null)) : st.act[kind], seen = got.flatMap((v, i) => (v === null ? [] : [i]));
  // Flows add up over months; a balance is only true at its own month.
  const a = mode === 'sum' ? sum(seen.map((i) => got[i])) : got[seen.at(-1)], p = mode === 'sum' ? sum(seen.map((i) => plan[i])) : plan[seen.at(-1)];
  const foot = seen.length ? [mode === 'sum' ? `Cộng ${seen.length} tháng đã nhập` : `Mới nhất: ${MONTHS[seen.at(-1)]}`, fmt(p), fmt(a), signed(a - p), p > 0 ? badge(a / p) : '—'] : ['Chưa nhập tháng nào', '', '', '', ''];
  return card(title(heading, note) + table(['Tháng', 'Kế hoạch (tỷ)', 'Thực đạt (tỷ)', 'Chênh lệch', '% đạt'],
    MONTHS.map((m, i) => [m, fmt(plan[i]), field(`act.${kind}.${i}`, got[i], `Thực đạt ${m}, tỷ đồng`, st.locked || i < st.closed), got[i] === null ? '—' : `<span class="${tone(got[i] - plan[i])}">${signed(got[i] - plan[i])}</span>`, got[i] === null ? badge(null) : plan[i] > 0 ? badge(got[i] / plan[i]) : '—']), foot));
}

const V = {
  1(m, st, tab, w) {
    if (tab === 1) return card(title('📅 Phân bổ 12 tháng — 2027', 'Đích cả năm chia theo nhịp bán từng tháng (tỷ đồng)')
      + table(['Tháng', 'Doanh thu tháng', 'Lũy kế', '% đích năm'], MONTHS.map((t, i) => [t, fmt(m.monthly[i]), fmt(m.cum[i]), pct(m.cum[i] / m.rev)]), ['Cả năm', fmt(m.rev), fmt(m.rev), '100,0%']));
    if (tab === 2) return actualCard('rev', m.monthly, st, '📈 Theo dõi thực đạt doanh thu', 'Nhập doanh thu thật mỗi tháng để so với kế hoạch', 'sum');
    const point = (x) => Math.round(x * 1000) / 10, lift = point(m.margin) - point(m.margin2026); // from the rounded figures shown, so the two agree on screen
    const hero = (cls, icon, label, value, d, chips, foot) => `<section class="hero ${cls}"><span class="ghost" aria-hidden="true">${icon}</span><span class="chip">${icon} ĐÍCH 2027</span><h3>${label}</h3><strong>${fmt(value, d)}<small> tỷ</small></strong><p>${chips}</p><footer>${foot}</footer></section>`;
    return `<div class="g2">${hero('teal', '🎯', 'Doanh thu mục tiêu', m.rev, 1, `<b class="${tone(m.revGrowth)}">${delta(m.revGrowth * 100)}</b><span>so với 2026</span>`, `Năm 2026: 181,0 tỷ · ${m.revGrowth >= 0.1 ? 'tăng trưởng hai chữ số' : m.revGrowth >= 0 ? 'tăng trưởng một chữ số' : 'thấp hơn năm trước'}`)}
      ${hero('green', '💰', 'Lợi nhuận mục tiêu', m.profit, 2, `<b class="${tone(m.profitGrowth)}">${delta(m.profitGrowth * 100)}</b><span>biên ${pct(m.margin)}</span>`, `Năm 2026: 8,40 tỷ · ${m.profit < 0 ? 'kế hoạch đang lỗ' : lift >= 0 ? 'biên ròng cải thiện' : 'biên ròng giảm'}`)}</div>
      ${callout('🏁', 'Cả bộ máy biết chạy tới đâu', 'Lộ trình 12 tháng xây dần lên đích', 'amber')}
      ${card(title('🏁 Lộ trình chạm đích 2027', 'Doanh thu lũy kế 12 tháng — xây dần lên tới con số đích', `<span class="flag">🏁 ĐÍCH ${fmt(m.rev)} tỷ</span>`) + legend([['#0d9488', 'Doanh thu lũy kế / tháng'], ['#d97706', 'Đường mục tiêu (ramp)', 'line'], ['#0b1b3b', `Đích cả năm ${fmt(m.rev)} tỷ`, 'dash']]) + rampChart(w, m), 'focus-amber')}
      <div class="g3">${stat('Doanh thu đích', `${fmt(m.rev)} tỷ`, `${delta(m.revGrowth * 100)} so 2026`, `181,0 → ${fmt(m.rev)} tỷ`, '#0f766e', tone(m.revGrowth))}
      ${stat('Lợi nhuận đích', `${fmt(m.profit, 2)} tỷ`, `${delta(m.profitGrowth * 100)} so 2026`, `8,40 → ${fmt(m.profit, 2)} tỷ`, '#15803d', tone(m.profitGrowth))}
      ${stat('Biên lợi nhuận', pct(m.margin), `${delta(lift, ' điểm %')} so 2026`, `4,6% → ${pct(m.margin)}`, '#b45309', tone(lift))}</div>`;
  },

  2(m, st, tab, w) {
    if (tab === 1) return card(title('📅 Số dư tiền theo quý — 2027', 'Số dư cuối quý và tháng thấp nhất trong quý (tỷ đồng)')
      + table(['Quý', 'Số dư cuối quý', 'Thấp nhất trong quý', 'Tháng cần vốn'], quarters(m.cash).map((q, i) => { const lo = Math.min(...q), need = m.needMonths.filter((x) => Math.floor(x / 3) === i); return [`Quý ${i + 1}`, fmt(q[2]), `${fmt(lo)} (${MONTHS[i * 3 + q.indexOf(lo)]})`, need.length ? `<span class="pill bad">${list(need)}</span>` : '<span class="pill ok">Không có</span>']; })));
    if (tab === 2) return actualCard('cash', m.cash, st, '📈 Thực đạt số dư tiền', 'Nhập số dư tiền cuối mỗi tháng để so với dự báo', 'last');
    const need = m.needMonths, NAME = { ok: 'Đủ dư', tight: 'Căng', need: 'Cần vốn' };
    const why = m.extra ? {} : { 1: ' — sát đáy', 2: ' so với ngưỡng', 8: ' — vào mùa nhập hàng' };
    const order = need.includes(m.lowMonth) ? [m.lowMonth, ...need.filter((i) => i !== m.lowMonth)] : need;
    return `<div class="g3">${stat('Số dư thấp nhất', `${fmt(m.cash[m.lowMonth])} tỷ`, `Tháng ${m.lowMonth + 1} · đáy tiền của năm`, '', '#dc2626')}
      ${stat('Tháng cần chuẩn bị vốn', `${need.length} tháng`, need.length ? `${list(need)} (dưới ngưỡng)` : 'Không tháng nào dưới ngưỡng', '', '#b45309')}
      ${stat('Ngưỡng an toàn', '10 tỷ', 'Dưới mức này phải huy động vốn', '', '#0369a1')}</div>
      ${card(title('Số dư tiền cuối mỗi tháng — 2027 (tỷ đồng)', 'Đường tiền tụt dưới ngưỡng an toàn = tháng cần chuẩn bị vốn') + legend([['#0369a1', 'Số dư tiền', 'line'], ['#0284c7', 'Đủ dư'], ['#d97706', 'Căng'], ['#dc2626', 'Cần vốn'], ['#d97706', 'Ngưỡng an toàn 10 tỷ', 'dash']]) + cashChart(w, m, PLAN.threshold))}
      ${need.length ? callout('🔎', 'Tháng nào cần tiền?', `${list(need)} tụt dưới ngưỡng an toàn`, 'red') : callout('✅', 'Không tháng nào thiếu tiền', 'Cả 12 tháng đều trên ngưỡng an toàn')}
      ${card(title('Lịch tiền 12 tháng — mức dư theo màu', 'Xanh: dư thoải mái · Hổ phách: căng · Đỏ: cần huy động vốn') + `<ol class="months">${m.cash.map((c, i) => `<li class="${m.cashStatus[i]}"><b>${MONTHS[i]}</b><span>${fmt(c)}</span><small>${NAME[m.cashStatus[i]]}</small></li>`).join('')}</ol>`)}
      ${card(title('🗓️ Tháng cần chuẩn bị vốn — 2027', 'Lên kế hoạch vốn trước 2–3 tháng, đừng để đầu năm đã hụt tiền') + (need.length ? `<div class="g3">${order.map((i) => `<div class="fund"><b>Tháng ${i + 1}</b><strong>${fmt(m.cash[i])} tỷ</strong><small>Thiếu ${fmt(PLAN.threshold - m.cash[i])} tỷ${why[i] || ''}</small></div>`).join('')}</div><p class="early"><b>💧 Lo vốn SỚM</b> Vay / huy động trước các mốc ${list(need)} để không nghẽn dòng tiền</p>` : '<p class="early">Với đích này, không tháng nào cần huy động thêm vốn.</p>'), 'warm')}`;
  },

  3(m, st) {
    const loss = m.profit < 0, names = CAP_NAMES;
    const full = Math.max(...m.caps, 1) * 1.095;
    const big = (label, value, sub, tag, color, bg) => `<div class="big" style="--c:${color}"><div><h4>${label}</h4><strong>${value}</strong><small>${sub}</small></div><span style="background:${bg};color:${color}">${tag}</span></div>`;
    return `${card(title('<span class="part amber">PHẦN 1</span> Ngưỡng hòa vốn 2027', 'Doanh thu phải vượt mốc hòa vốn mới bắt đầu có lãi') + `<div class="thermo">${thermometer(m)}<div class="bigs">
      ${big('Doanh thu mục tiêu', `${fmt(m.rev)} tỷ`, 'Kế hoạch doanh thu cả năm 2027', 'MỤC TIÊU', '#15803d', '#dcfce7')}
      ${big('Ngưỡng hòa vốn', `${fmt(m.breakEven)} tỷ`, 'Bán dưới mức này là lỗ', 'ĐIỂM HÒA VỐN', '#b45309', '#fef3c7')}
      ${loss ? big('Biên an toàn', pct(m.safety), `Còn thiếu ${fmt(m.breakEven - m.rev)} tỷ mới hòa vốn`, 'ĐANG LỖ', '#b91c1c', '#fee2e2') : big('Biên an toàn', pct(m.safety), `Đệm ${fmt(m.rev - m.breakEven)} tỷ trước khi chạm hòa vốn`, 'AN TOÀN', '#0f766e', '#ccfbf1')}</div></div>`, 'focus-amber')}
      ${callout('👉', 'Mỗi khoản có trần — không tiêu vượt', `Vạch 🔒 chặn chi · tổng trần ${fmt(m.capTotal)} tỷ`)}
      ${card(title('<span class="part">PHẦN 2</span> Định mức chi phí 2027', 'Trần ngân sách từng khoản — vạch 🔒 là trần, không được tiêu vượt. Sửa số trần ở cột bên phải.') + `<ul class="caps">${names.map(([icon, name], i) => { const c = m.caps[i], use = PLAN.capUse[i]; return `<li><span class="ico">${icon}</span><div class="cap-name"><b>${name}</b><small>dự chi ${pct(use, 0)} trần</small></div><div class="track"><i style="width:${(c * use / full) * 100}%"></i><em style="left:${(c / full) * 100}%"><span>🔒</span></em></div><label><span class="cap-in">${field(`cap.${i}`, st.caps[i], `Trần ngân sách ${name}, tỷ đồng`, st.locked)} tỷ</span><small>Trần ngân sách</small></label></li>`; }).join('')}</ul><div class="total"><span>Tổng trần chi phí vận hành 2027</span><strong>${fmt(m.capTotal)} tỷ</strong></div>`, 'focus-teal')}`;
  },

  4(m, st, tab, w) {
    const D = [
      { name: 'Kinh doanh', unit: 'Phòng Sales', icon: '🧭', c: '#2563eb', bg: '#eaf2fb', kpi: 'Doanh thu 2027', v: `${fmt(m.rev)} tỷ`, p: [['MQ', 'Minh Quân', 'Quản lý vùng A', m.kpi.sellerA, 'tỷ'], ['TH', 'Thu Hà', 'Quản lý vùng B', m.kpi.sellerB, 'tỷ']] },
      { name: 'Marketing', unit: 'Phòng MKT', icon: '📣', c: '#0f766e', bg: '#e8f6f4', kpi: 'Khách hàng mới', v: fmt(m.kpi.customers, 0), p: [['GH', 'Gia Huy', 'CV Digital', m.kpi.digital, 'khách'], ['KL', 'Khánh Linh', 'CV Content', m.kpi.content, 'khách']] },
      { name: 'Nhân sự', unit: 'Phòng HR', icon: '🤝', c: '#6d28d9', bg: '#f2effe', kpi: 'Giữ chân nhân tài', v: '92%', p: [['HĐ', 'Hải Đăng', 'CV Tuyển dụng', 45, 'vị trí'], ['MC', 'Mai Chi', 'CV Đào tạo', 60, 'eNPS']] },
    ];
    const show = (v, u) => (u === 'tỷ' ? `${fmt(v, Number.isInteger(+v.toFixed(1)) ? 0 : 1)} tỷ` : u === 'vị trí' ? `${v} vị trí` : u === 'eNPS' ? `eNPS ${v}` : fmt(v, 0));
    const people = D.flatMap((d) => d.p.map((p) => ({ d, p })));
    if (tab === 1) return `<div class="g3">${people.map(({ d, p }) => card(`<div class="who"><i style="background:${d.c}">${p[0]}</i><div><b>${p[1]}</b><small>${p[2]} · ${d.name}</small></div></div><dl><dt>Chỉ tiêu</dt><dd>${{ 'tỷ': 'Doanh thu 2027', 'khách': 'Khách hàng mới', 'vị trí': 'Vị trí tuyển được', eNPS: 'Điểm gắn kết eNPS' }[p[4]]}</dd><dt>Giao cho năm 2027</dt><dd class="num" style="color:${d.c}">${show(p[3], p[4])}</dd><dt>Bình quân mỗi quý</dt><dd>${p[4] === 'eNPS' ? 'Giữ cả năm' : p[4] === 'tỷ' ? `${fmt(p[3] / 4)} tỷ` : fmt(p[3] / 4, p[4] === 'vị trí' ? 1 : 0)}</dd></dl>`, 'slip', `--c:${d.c}`)).join('')}</div>`;
    if (tab === 2) return card(title('📈 Theo dõi đạt KPI', 'Nhập kết quả tới hôm nay, hệ thống chấm phần trăm đạt cả năm') + table(['Nhân sự', 'Chỉ tiêu năm', 'Kết quả', '% đạt'], people.map(({ p }, i) => [`${p[1]}<small>${p[2]}</small>`, show(p[3], p[4]), field(`act.kpi.${i}`, st.act.kpi[i], `Kết quả của ${p[1]}`, st.locked, 0), badge(st.act.kpi[i] === null ? null : st.act.kpi[i] / p[3])])));
    const W = w + 40, X = [1 / 6, 1 / 2, 5 / 6].map((f) => W * f);
    return `<div class="tree"><div class="root"><span>🎯</span><div><h3>Mục tiêu công ty 2027</h3><strong>${fmt(m.rev)} tỷ</strong><p>Lợi nhuận ròng ${fmt(m.profit, 2)} tỷ · nền tảng mọi KPI</p></div></div>
      <svg class="links" viewBox="0 0 ${W} 74" preserveAspectRatio="none" aria-hidden="true">${X.map((x, i) => `<path class="draw" pathLength="1" d="M${W / 2} 0C${W / 2} 44 ${x} 30 ${x} 70" fill="none" stroke="${D[i].c}" stroke-width="3"/><circle cx="${x}" cy="68" r="6" fill="${D[i].c}"/>`).join('')}</svg>
      <div class="g3 depts">${D.map((d) => `<div class="branch" style="--c:${d.c};--bg:${d.bg}"><section class="dept"><div class="who"><i class="sq">${d.icon}</i><div><b>${d.name}</b><small>${d.unit}</small></div></div><p><span>${d.kpi}</span><strong>${d.v}</strong></p></section>${d.p.map((p) => `<section class="person"><i>${p[0]}</i><div><b>${p[1]}</b><small>${p[2]}</small></div><strong>${show(p[3], p[4])}</strong></section>`).join('')}</div>`).join('')}</div>
      ${callout('📋', 'Một đích → chia tới từng người', 'Mục tiêu 2027 đã được giao tới từng cá nhân', 'violet up')}</div>`;
  },

  5(m, st, tab, w) {
    const K = Object.keys(PATHS), end = (k) => m.paths[k][12], gap = end('base') - m.profit;
    const note = `<p class="note">⚠️ Kịch bản cơ sở (${fmt(end('base'))} tỷ) cao hơn lợi nhuận đích (${fmt(m.profit, 2)} tỷ) là ${fmt(gap, 2)} tỷ. Tiền cuối năm của kịch bản cơ sở (${fmt(m.pathCash.base)} tỷ) cũng khác dự báo dòng tiền tháng 12 (${fmt(m.cash[11])} tỷ). Các số này lấy từ kế hoạch gốc và chưa khớp nhau.</p>`;
    if (tab === 1) return card(title('📈 Lợi nhuận ròng lũy kế từng tháng — 2027', 'Đơn vị: tỷ đồng. Số từng tháng là ước tính.') + table(['Tháng', ...K.map((k) => PATHS[k][0])], MONTHS.map((t, i) => [t, ...K.map((k) => fmt(m.paths[k][i + 1]))])));
    if (tab === 2) return card(title('⚖️ So sánh ba kịch bản', 'Kết quả cuối năm 2027 (tỷ đồng)') + table(['Chỉ tiêu', ...K.map((k) => `${PATHS[k][2]} ${PATHS[k][0]}`)], [['Lãi ròng', ...K.map((k) => fmt(end(k)))], ['Số dư tiền', ...K.map((k) => fmt(m.pathCash[k]))], ['So với lợi nhuận đích', ...K.map((k) => `<span class="${tone(end(k) - m.profit)}">${signed(end(k) - m.profit, 2)}</span>`)], ['So với kịch bản cơ sở', ...K.map((k) => signed(end(k) - end('base')))]])) + note;
    return `${callout('🔮', 'Mỗi tình huống đều có đường đi', 'Chủ động ứng phó thay vì bị động chờ')}
      ${card(title('Lợi nhuận ròng lũy kế theo tháng — 2027 (tỷ đồng)', 'Quạt dự báo tỏa ra từ hôm nay: biên trên = thuận lợi · biên dưới = xấu') + legend(K.map((k) => [PATHS[k][1], PATHS[k][0], 'line'])) + pathsChart(w, m.paths))}
      <div class="g3">${K.map((k) => card(`<h3>${PATHS[k][2]} ${PATHS[k][0]}</h3><p><span>Lãi ròng</span><strong>${fmt(end(k))} tỷ</strong></p><p><span>Số dư tiền</span><b>${fmt(m.pathCash[k], Number.isInteger(+m.pathCash[k].toFixed(1)) ? 0 : 1)} tỷ</b></p>`, 'scen', `--c:${PATHS[k][1]}`)).join('')}</div>${note}`;
  },

  6(m, st, tab) {
    const R = [
      { name: 'Kinh doanh', icon: '💼', sub: 'Doanh số / tháng (tỷ)', a: m.ops.sales, d: 1, from: [228, 238, 247], to: [49, 110, 235], total: 'Doanh số cả năm', unit: 'tỷ', c: '#2563eb', sum: m.opsTotal.sales },
      { name: 'Marketing', icon: '📣', sub: 'Lead / tháng', a: m.ops.leads, d: 0, from: [252, 240, 218], to: [231, 147, 33], total: 'Lead cả năm', unit: '', c: '#b45309', sum: m.opsTotal.leads },
      { name: 'Nhân sự', icon: '🧑‍💼', sub: 'Tuyển & đào tạo (người)', a: m.ops.people, d: 0, from: [237, 232, 254], to: [139, 96, 240], total: 'Tuyển & đào tạo', unit: 'người', c: '#6d28d9', sum: m.opsTotal.people },
    ];
    const cell = (r, i) => { const lo = Math.min(...r.a), t = (r.a[i] - lo) / (Math.max(...r.a) - lo || 1), rgb = r.from.map((f, j) => Math.round(f + (r.to[j] - f) * t)); const lum = rgb.map((c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, j) => s + c * [0.2126, 0.7152, 0.0722][j], 0); return `<td class="heat" style="background:rgb(${rgb});color:${1.05 / (lum + 0.05) > (lum + 0.05) / 0.05 ? '#fff' : '#000'}">${fmt(r.a[i], r.d)}</td>`; };
    const note = `<p class="note">⚠️ Doanh số cả năm ở lưới này là ${fmt(m.opsTotal.sales)} tỷ, bằng khoảng ${pct(m.opsTotal.sales / m.rev, 0)} doanh thu đích ${fmt(m.rev)} tỷ. Tổng lead (${fmt(m.opsTotal.leads, 0)}) cũng ít hơn số khách mới cần có (${fmt(m.kpi.customers, 0)}). Các số này lấy từ kế hoạch gốc và chưa khớp nhau.</p>`;
    if (tab === 1) return `<div class="cal">${MONTHS.map((t, i) => card(`<h3>Tháng ${i + 1}</h3>${R.map((r) => `<p style="--c:${r.c}"><span>${r.icon} ${r.name}</span><b>${fmt(r.a[i], r.d)} ${r.unit || 'lead'}</b></p>`).join('')}`, 'mon')).join('')}</div>`;
    if (tab === 2) return card(title('🎯 Mục tiêu năm theo quý', 'Cộng ba tháng của mỗi quý') + table(['Phòng ban', 'Quý 1', 'Quý 2', 'Quý 3', 'Quý 4', 'Cả năm'], R.map((r) => [`${r.icon} ${r.name}<small>${r.sub.replace(' / tháng', '')}</small>`, ...quarters(r.a).map((q) => fmt(sum(q), r.d)), `<b>${fmt(r.sum, r.d)}</b>`]))) + note;
    return `${callout('📅', 'Mỗi phòng một kế hoạch 12 tháng', 'Cả bộ máy chạy đều — không ai lạc nhịp')}
      ${card(title('Lưới chỉ tiêu 12 tháng — 2027', 'Mỗi hàng là một phòng ban; ô càng đậm, chỉ tiêu càng cao') + `<div class="scroll" tabindex="0" role="region" aria-label="Lưới chỉ tiêu 12 tháng"><table class="grid12"><thead><tr><th scope="col">Phòng ban</th>${MONTHS.map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${R.map((r) => `<tr><th scope="row"><i style="background:${r.c}">${r.icon}</i><div>${r.name}<small>${r.sub}</small></div></th>${MONTHS.map((_, i) => cell(r, i)).join('')}</tr>`).join('')}</tbody></table></div>`)}
      <div class="g3">${R.map((r) => card(`<h3><i style="background:${r.c}">${r.icon}</i>${r.name}</h3><small>${r.total}</small><strong class="num">${fmt(r.sum, r.d)} <em>${r.unit}</em></strong>${spark(r.a, r.c, `${r.name}: xu hướng 12 tháng`)}<small>Mục tiêu 2027</small>`, 'opsum', `--c:${r.c}`)).join('')}</div>${note}`;
  },

  7(m, st, tab, w) {
    const rows = [['Tài sản', m.assets, PLAN.assets2026, '#0d9488'], ['Vốn chủ', m.equity, PLAN.equity2026, '#16a34a'], ['Nợ phải trả', m.debt, PLAN.debt2026, '#df8a1d']];
    if (tab === 1) return card(title('📊 Tài sản · Nguồn vốn 2027', 'Nguồn vốn cho biết tài sản được hình thành từ đâu') + (m.equity > 0 ? `<div class="stack" role="img" aria-label="Nợ ${pct(m.debt / m.assets)}, vốn chủ ${pct(m.equity / m.assets)}"><i style="flex:${m.debt};background:#df8a1d;color:#3b1d00">Nợ ${pct(m.debt / m.assets)}</i><i style="flex:${m.equity};background:#15803d">Vốn chủ ${pct(m.equity / m.assets)}</i></div>` : '') + table(['Khoản mục', 'Số tiền (tỷ)', '% tổng tài sản'], [['Tổng tài sản', fmt(m.assets), '100,0%'], ['Nợ phải trả', fmt(m.debt), m.assets > 0 ? pct(m.debt / m.assets) : '—'], ['Vốn chủ sở hữu', fmt(m.equity), m.assets > 0 ? pct(m.equity / m.assets) : '—']], ['Nợ + Vốn chủ', fmt(m.debt + m.equity), 'Cân đối ✓']));
    if (tab === 2) return card(title('📈 So sánh năm 2026 và 2027', 'Đơn vị: tỷ đồng') + table(['Khoản mục', '2026', '2027', 'Thay đổi', '% thay đổi'], [...rows.map(([n, a, b]) => [n, fmt(b), fmt(a), signed(a - b), delta((a / b - 1) * 100)]), ['Hệ số Nợ / Vốn chủ', fmt(PLAN.debt2026 / PLAN.equity2026, 2), m.ratio === null ? '—' : fmt(m.ratio, 2), m.ratio === null ? '—' : signed(m.ratio - PLAN.debt2026 / PLAN.equity2026, 2), '—']]));
    const g = (m.assets / PLAN.assets2026 - 1) * 100, safe = m.ratio !== null && m.ratio < 1, at = (r) => `${Math.min(100, Math.max(0, (r / 1.5) * 100))}%`;
    const full = Math.max(...rows.flatMap((r) => [r[1], r[2]])) * 1.04;
    return `${card(`<div><h3>Tổng tài sản dự báo 2027</h3><strong>${fmt(m.assets)}<small> tỷ đồng</small></strong><p class="pill ${g < 0 ? 'bad' : 'ok'}">${delta(g)} so 2026 · 140,26 tỷ</p></div><div class="tick ${m.equity > 0 ? '' : 'bad'}"><i>${m.equity > 0 ? '✓' : '!'}</i>${m.equity > 0 ? 'Cân đối' : 'Âm vốn chủ'}</div>`, 'assets')}
      ${card(title('Cân đối kế toán 2027 — Tài sản = Nguồn vốn (tỷ đồng)', 'Hai cột dâng lên bằng nhau: bên trái là tài sản, bên phải là nợ cộng vốn chủ') + legend([['#0d9488', 'Tài sản'], ['#df8a1d', 'Nợ phải trả'], ['#16a34a', 'Vốn chủ sở hữu']]) + balanceChart(w, m), 'focus-teal')}
      ${callout('🏦', 'Nhìn trước độ vững tài chính 2027', m.ratio === null ? 'Vốn chủ âm — cần xem lại kế hoạch' : `Vốn chủ ${safe ? '>' : '≤'} nợ · hệ số ${fmt(m.ratio, 2)} ${safe ? '< 1 = an toàn' : '≥ 1 = cần chú ý'}`, safe ? '' : 'red')}
      <div class="g2">${card(`<h3>⚖️ Hệ số Nợ / Vốn chủ</h3><p class="ratio"><strong style="color:${safe ? '#15803d' : '#b91c1c'}">${m.ratio === null ? '—' : fmt(m.ratio, 2)}</strong><span class="pill ${safe ? 'ok' : 'bad'}">${safe ? 'An toàn < 1' : 'Vượt ngưỡng 1'}</span></p><p>Vốn chủ <b>${fmt(m.equity)} tỷ</b> ${safe ? 'lớn hơn' : 'không lớn hơn'} nợ <b>${fmt(m.debt)} tỷ</b> → ${safe ? 'nền tài chính vững' : 'nền tài chính cần củng cố'}</p><div class="meter"><span class="limit" style="left:${at(1)}">ngưỡng 1,0</span><i class="was" style="left:${at(0.99)}"></i><i style="left:${at(m.ratio ?? 1.5)};background:${safe ? '#16a34a' : '#dc2626'}"></i><span class="then" style="left:${at(0.99)}">2026 · 0,99</span></div><p class="ends"><span>0,0 · rất vững</span><span>1,5 · rủi ro cao</span></p>`)}
      ${card(`<h3>📈 So sánh 2026 → 2027</h3>${rows.map(([n, a, b, c]) => `<div class="cmp"><p><b>${n}</b><span class="${n === 'Nợ phải trả' ? 'amber' : tone(a - b)}">${delta((a / b - 1) * 100)}</span></p><div class="bars"><i style="width:${Math.max(0, b / full) * 82}%;background:${c};opacity:.38"></i><i style="width:${Math.max(0, a / full) * 82}%;background:${c}"></i><b>${fmt(a)} tỷ</b></div></div>`).join('')}`)}</div>`;
  },
};

const tabBar = (href, s, tab, st) => (!s.tabs?.length || s.noTabs ? '' : `<nav class="tabs" aria-label="Các phần của ${s.menu}" style="--c:${s.color}">${s.tabs.map((t, i) => `<a href="#/${href}/${i}" data-k="tab${i}" ${i === tab ? 'aria-current="page"' : ''}>${t}${EXTRA[`${href}/${i}`]?.count ? ` <small class="n">${EXTRA[`${href}/${i}`].count(st)}</small>` : ''}</a>`).join('')}</nav>`);

const group = (n) => MENU.find((g) => g[1].includes(n))[0].replace(/^\S+ /, '');
/** n is 1..7 for the seven tasks, or a module key such as 'dash'. */
export function screen(n, m, state, tab, w) {
  const st = { ...state, a: actuals(state.real) };
  const extra = typeof n === 'number' ? EXTRA[`${n}/${tab}`] : MODULES[n], s = typeof n === 'number' ? SCREENS[n - 1] : MODULES[n];
  if (extra) return `<header class="head"><div class="head-text"><p class="eyebrow" style="color:#4f46e5">${extra.eyebrow ?? group(n)}</p><h1>${extra.h1 ?? `${s.ico ?? s.icon} ${s.title ?? s.menu}`}</h1><p>${extra.about ?? s.about ?? extra.sub}</p></div></header>${extra.noTabs ? '' : tabBar(n, s, tab, st)}<div class="body mod">${st.x.set.off[n] ? turnedOff(n, st.locked) : extra.view(m, st, tab, w)}</div>`;
  const [eyebrow, h, sub, color] = HEADS[n];
  const dots = SCREENS.map((d) => `<a href="#/${d.n}" data-k="dot${d.n}" aria-label="Việc ${d.n}: ${d.step}" ${d.n === n ? 'aria-current="page"' : ''}></a>`).join('');
  return `<header class="head" style="--c:${s.color}"><div class="head-text"><p class="eyebrow" style="color:${color}">${eyebrow}</p><h1>${h}</h1><p>${sub}</p></div>
    <div class="step"><i>${n}</i><div><b>${s.step}</b><small>Việc ${n} / 7 · ${s.sub}</small><nav class="dots" aria-label="7 việc">${dots}</nav></div></div></header>${tabBar(n, s, tab, st)}<div class="body video">${V[n](m, st, tab, w)}</div>`;
}

export const overview = () => `<div class="intro"><p class="stamp">⏳ CUỐI NĂM RỒI</p><h1><span><em>7</em> VIỆC</span><mark>CẦN LÀM NGAY</mark></h1><p>để khởi đầu năm mới vững vàng</p><div class="year"><b>CHUẨN BỊ CHO NĂM</b><strong>2027</strong></div>
  <ol class="seven">${SCREENS.map((s) => `<li><a href="#/${s.n}" data-k="card${s.n}"><i>${s.n}</i><span>${s.icon}</span><b>${['Mục tiêu doanh thu & lợi nhuận', 'Dự báo dòng tiền', 'Hòa vốn & định mức', 'Giao KPI phòng ban', 'Dựng kịch bản', 'Kế hoạch vận hành', 'Dự báo tài chính tổng thể'][s.n - 1]}</b></a></li>`).join('')}</ol></div>`;

export function checklist(st) {
  const done = st.done.filter(Boolean).length;
  return `<div class="intro out"><p class="stamp">🎄 CHUẨN BỊ CHO 2027</p><h1>Chuẩn bị sớm — vào <mark>2027</mark><br><mark>chủ động & vững vàng</mark></h1>
    <section class="card list"><div class="card-head"><div class="who"><i class="sq">✅</i><div><small>VIỆC CẦN LÀM NGAY</small><h3>Checklist chuẩn bị 2027</h3></div></div><span class="pill ${done === 7 ? 'ok' : 'warn'}">● ${done === 7 ? 'Đủ' : 'Xong'} ${done}/7</span></div>
    <ul>${SCREENS.map((s, i) => `<li><i>${s.n}</i><span>${s.icon}</span><a href="#/${s.n}" data-k="go${s.n}"><b>${s.check[0]}</b><small>${s.check[1]}</small></a><button type="button" data-k="done.${i}" aria-pressed="${st.done[i]}" aria-label="Đã xong: ${s.check[0]}">✓</button></li>`).join('')}</ul></section>
    <p class="last"><b>TPS App</b> — làm cả 7 việc<br>trên <b>một phần mềm</b></p></div>`;
}
