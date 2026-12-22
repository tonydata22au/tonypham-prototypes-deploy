// Module manager, settings, backup and the user guide.
import { fmt } from './charts.js';
import { card, title, field, esc, table } from './ui.js';

export const sampleSettings = () => ({ company: 'Công ty mẫu', over: 5, safe: 10, reach: 95, off: {} });
const TASKS = ['Mục tiêu doanh thu & lợi nhuận', 'Dự báo dòng tiền', 'Hòa vốn & định mức', 'Giao KPI phòng ban', 'Dựng kịch bản', 'Kế hoạch vận hành', 'Dự báo tài chính tổng thể'];
// key, icon, name, what it does, how to use it
const PAGES = [
  ['nhieu-nam', '📆', 'Kế hoạch nhiều năm', 'Tính tiếp doanh thu và lợi nhuận 3, 5, 7 hoặc 10 năm.', 'Chọn số năm, rồi sửa % tăng trưởng từng năm.'],
  ['cung-ung', '🧭', 'Kế hoạch Bán & Cung ứng', 'Kế hoạch mua hàng, tồn kho và thanh toán nhà cung cấp.', 'Sửa số lượng cần bán. Đơn đặt hàng và tồn kho tính lại ngay.'],
  ['du-an', '🗂️', 'Dự án', 'Tiến độ, chi phí và rủi ro của bốn dự án mẫu.', 'Mở một dự án, bấm vào công việc để đổi trạng thái.'],
  ['thuc-dat', '✅', 'Thực đạt & Đóng sổ', 'Nhập số thật từng tháng và khóa tháng đã xong.', 'Nhập đủ các ô của một tháng, rồi bấm Đóng sổ.'],
  ['tong-quan', '🧭', 'Tổng quan', 'Các con số chính và điều cần xem trước.', 'Bấm một dòng để mở màn chi tiết.'],
  ['dashboard', '📊', 'Dashboard P&L', 'So kế hoạch với thực đạt theo tháng, quý hoặc năm.', 'Chọn các tháng ở thanh trên, rồi xem khoản nào lệch nhiều.'],
  ['kpi', '🎯', 'KPI Tài chính', 'Bảng điểm KPI tính từ P&L.', 'Bật, tắt, đặt mục tiêu hoặc tự ghép KPI mới.'],
  ['hoa-von', '⚖️', 'Điểm hòa vốn', 'Doanh thu phải đạt để không lỗ.', 'Kéo ba thanh giá, chi phí biến đổi và cố định để thử.'],
  ['von-luu-dong', '🔄', 'Vốn lưu động', 'Phải thu, tồn kho, phải trả và vòng quay tiền.', 'Sửa mục tiêu số ngày để xem đã đạt chưa.'],
  ['bao-cao', '📤', 'Báo cáo & Xuất', 'Ghép báo cáo và tải về.', 'Tạo báo cáo từ một mẫu, kéo để đổi thứ tự các phần, rồi bấm Xuất PDF.'],
  ['canh-bao', '🧠', 'Nhận xét & cảnh báo', 'Điều đang lệch và việc nên làm.', 'Xem từng cảnh báo, bấm Đã xem khi đã xử lý.'],
];
export const canTurnOff = (k) => PAGES.some((p) => p[0] === k);
export const readSettings = (o) => {
  const s = sampleSettings(), num = (k, hi) => { if (Number.isFinite(o?.[k]) && o[k] >= 0 && o[k] <= hi) s[k] = o[k]; };
  if (typeof o?.company === 'string' && o.company.trim()) s.company = o.company.slice(0, 80);
  num('over', 100); num('safe', 100); num('reach', 100);
  for (const [k] of PAGES) if (o?.off?.[k] === true) s.off[k] = true;
  return s;
};
export const turnedOff = (k, locked) => card(`<h3>Mô-đun này đang tắt</h3><p>Số liệu vẫn còn nguyên. Bật lại để xem tiếp.</p><p><button type="button" class="btn main" data-k="do.modul.${k}" ${locked ? 'disabled' : ''}>Bật lại</button></p>`);

function manager(m, st) {
  const off = st.x.set.off;
  return `${card(title('🧩 Bật hoặc tắt mô-đun', 'Mô-đun đã tắt sẽ ẩn khỏi menu. Số liệu không bị xóa.') + `<ul class="mods">${PAGES.map(([k, icon, name, what]) => `<li class="${off[k] ? 'off' : ''}"><span>${icon}</span><div><b>${name}</b><small>${what}</small></div><button type="button" role="switch" aria-checked="${!off[k]}" aria-label="${name}" class="switch" data-k="do.modul.${k}" ${st.locked ? 'disabled' : ''}><i></i></button></li>`).join('')}</ul>`)}
    ${card(title('Luôn bật') + `<p>7 việc cần làm, Checklist 2027, Quản lý mô-đun và Hướng dẫn sử dụng.</p>`)}`;
}
function general(m, st) {
  const row = (k, name, note) => `<li><div><b>${name}</b><small>${note}</small></div><span>${field(`x.set-${k}`, st.x.set[k], name, st.locked, 0)} %</span></li>`;
  return `<div class="g2">${card(title('🏢 Thông tin chung') + `<label class="line">Tên công ty<input type="text" data-k="text.set.company" value="${esc(st.x.set.company)}" maxlength="80" ${st.locked ? 'disabled' : ''}></label><p class="fine">Hiện trên bìa báo cáo.</p>`)}
    ${card(title('🚨 Khi nào thì cảnh báo') + `<ul class="limits">${row('over', 'Chi phí vượt kế hoạch hơn', 'Gấp đôi mức này là “Cần xử lý”.')}${row('reach', 'Doanh thu, lợi nhuận đạt dưới', 'So với kế hoạch cùng các tháng.')}${row('safe', 'Biên an toàn dưới', 'Phần doanh thu có thể hụt trước khi hết lãi.')}</ul><p class="fine">Ngưỡng tiền 10 tỷ và nợ trên vốn chủ là 1 không đổi được. Mục tiêu công nợ quá hạn sửa ở Vốn lưu động.</p>`)}</div>`;
}
function data(m, st) {
  const f = st.ui.file, off = st.locked ? 'disabled' : '';
  return `<div class="g2">${card(title('💾 Sao lưu') + '<p>Số liệu chỉ nằm trên trình duyệt này. Tải bản sao lưu để giữ lại hoặc chuyển sang máy khác.</p><p><button type="button" class="btn main" data-k="out.json.all">Tải bản sao lưu</button></p>')}
    ${card(title('📂 Khôi phục') + (f ? `<p>Tệp <b>${esc(f.name)}</b>: doanh thu đích ${fmt(f.rev)} tỷ, ${f.reports} báo cáo.</p><p>Khôi phục sẽ thay toàn bộ số đang có.</p><p class="row-actions"><button type="button" class="btn main" data-k="data.load" ${off}>Thay bằng bản này</button><button type="button" class="btn" data-k="data.drop">Bỏ qua</button></p>` : `<label class="line">Chọn tệp sao lưu (.json)<input type="file" accept=".json,application/json" data-k="restore" ${off}></label><p class="fine">App cho bạn xem trước khi thay số.</p>`))}
    ${card(title('↺ Về số mẫu ban đầu') + `<p>Xóa mọi thay đổi, kịch bản, báo cáo và cài đặt trên trình duyệt này. Hãy sao lưu trước.</p><p><button type="button" class="btn danger" data-k="data.reset" ${off}>${st.ui.del === 'reset' ? 'Bấm lần nữa để xóa hết' : 'Xóa và về số mẫu'}</button></p>`)}</div>`;
}

const begin = () => `${card(title('🚀 Bắt đầu trong 5 bước') + `<ol class="how">${[
  ['Đặt mục tiêu', 'Ở thanh trên cùng của màn 1, sửa doanh thu đích hoặc lợi nhuận đích. Mọi màn liên quan đổi theo.', '#/1', 'Mở mục tiêu năm'], ['Kiểm tra dòng tiền', 'Xem tháng nào tiền xuống dưới 10 tỷ và cần chuẩn bị vốn.', '#/2', 'Mở dòng tiền'],
  ['Thử kịch bản', 'Đổi giá, sản lượng và chi phí để xem kết quả trước khi chốt.', '#/5', 'Mở kịch bản'], ['Nhập thực đạt', 'Mỗi tháng nhập số thật, rồi đóng sổ để không ai sửa nhầm.', '#/thuc-dat', 'Mở thực đạt'], ['Gửi báo cáo', 'Chọn mẫu, viết nhận định, rồi lưu PDF hoặc Excel.', '#/bao-cao', 'Mở báo cáo'],
].map(([h, t, href, go]) => `<li><div><b>${h}</b><p>${t}</p></div><a class="btn" href="${href}">${go}</a></li>`).join('')}</ol>`)}
  <div class="g2">${card(title('⌨️ Cách nhập số') + '<ul class="remarks"><li>Dùng dấu phẩy cho số lẻ, ví dụ 208,5.</li><li>Nhấn Enter hoặc bấm ra ngoài để lưu ô.</li><li>Nút 🔒 Khóa ở góc trên chặn mọi thay đổi. Khi khóa vẫn in và tải báo cáo được.</li></ul>')}
  ${card(title('📌 Số nào nối với nhau') + '<ul class="remarks"><li>P&L, thực đạt, dòng tiền, hòa vốn, KPI tài chính và báo cáo dùng chung một bộ số.</li><li>Cung ứng, dự án và KPI nhân sự có số mẫu riêng, không đổi theo doanh thu đích.</li><li>Muốn đưa số cung ứng hoặc dự án vào P&L và dòng tiền, bấm nút chuyển số ở màn đó. App cho xem trước, và hoàn tác được.</li></ul>')}</div>`;
const screens = (m, st) => `${card(title('7 việc cần làm') + table(['Màn', 'Dùng để'], TASKS.map((t, i) => [`<a href="#/${i + 1}">${i + 1}. ${t}</a>`, ['Đặt doanh thu, lợi nhuận và xem bảng P&L 12 tháng.', 'Xem số dư từng tháng và tháng cần vốn.', 'Biết mốc hòa vốn và đặt trần 6 khoản chi.', 'Chia mục tiêu cho phòng, nhân viên.', 'So ba kịch bản và thử giả định mới.', 'Kế hoạch từng phòng: bán hàng, marketing, nhân sự.', 'Tài sản, vốn và nợ cuối năm.'][i]]), null, 'words'))}
  ${card(title('Các mô-đun') + table(['Mô-đun', 'Dùng để', 'Cách dùng'], PAGES.map(([k, icon, name, what, how]) => [`<a href="#/${k}">${icon} ${name}</a>${st.x.set.off[k] ? ' (đang tắt)' : ''}`, what, how]), null, 'words'))}`;
const FAQ = [
  ['Số của tôi lưu ở đâu?', 'Trên trình duyệt của máy này. App không gửi số liệu đi đâu. Xóa dữ liệu trình duyệt sẽ mất số, nên hãy tải bản sao lưu.'], ['Người khác có thấy số tôi sửa không?', 'Không. Mỗi trình duyệt có bộ số riêng. Muốn chia sẻ, gửi báo cáo hoặc tệp sao lưu.'],
  ['Lưu PDF thế nào?', 'Mở báo cáo, bấm ↥ PDF, rồi chọn “Lưu dưới dạng PDF” trong hộp thoại in.'], ['Phần nhận xét có phải A.I không?', 'Không. App viết bằng quy tắc cố định từ số đang có. Hãy đọc lại trước khi gửi.'],
  ['Vì sao một số con số không khớp nhau?', 'App giữ nguyên số của nguồn mẫu. Chỗ nào lệch, màn đó có ghi chú màu vàng.'], ['Sao tháng đã nhập không sửa được?', 'Tháng đó đã đóng sổ. Mở lại ở Thực đạt & Đóng sổ, tab Đóng sổ.'],
];
const TERMS = [['P&L', 'Bảng lãi lỗ: doanh thu trừ các khoản chi.'], ['Giá vốn (COGS)', 'Tiền mua hoặc làm ra hàng đã bán.'], ['Chi phí hoạt động (OPEX)', 'Chi để vận hành: lương, thuê nhà, quảng cáo.'], ['EBIT', 'Lợi nhuận trước lãi vay và thuế.'], ['Biên an toàn', 'Phần doanh thu có thể mất trước khi hết lãi.'], ['Hòa vốn (BEP)', 'Mức doanh thu mà lãi bằng 0.'], ['Tỷ lệ số dư đảm phí', 'Phần còn lại của mỗi đồng doanh thu sau chi phí biến đổi.'], ['DSO', 'Số ngày trung bình để thu tiền khách.'], ['DIO', 'Số ngày hàng nằm trong kho.'], ['DPO', 'Số ngày trung bình để trả tiền nhà cung cấp.'], ['CCC', 'Vòng quay tiền: DIO + DSO − DPO.'], ['CPI (dự án)', 'Giá trị việc đã làm chia tiền đã chi. Dưới 1 là chi vượt.'], ['SPI (dự án)', 'Giá trị việc đã làm chia việc phải làm. Dưới 1 là chậm.'], ['KPI', 'Chỉ số đo kết quả, có mục tiêu.'], ['YoY', 'So với năm trước.']];
const faq = () => `${card(title('❓ Câu hỏi thường gặp') + `<dl class="faq">${FAQ.map(([q, a]) => `<div><dt>${q}</dt><dd>${a}</dd></div>`).join('')}</dl>`)}${card(title('📖 Thuật ngữ') + `<dl class="faq terms">${TERMS.map(([q, a]) => `<div><dt>${q}</dt><dd>${a}</dd></div>`).join('')}</dl>`)}`;

export const ACTIONS = { modul: (x, k) => { const { off } = x.set, name = PAGES.find((p) => p[0] === k)?.[2]; if (!name) return; if (off[k]) delete off[k]; else off[k] = true; return off[k] ? `Đã tắt “${name}”. Số liệu vẫn còn.` : `Đã bật “${name}”.`; } };
export const MODULES = {
  'cai-dat': { menu: 'Quản lý mô-đun', icon: '🧩', color: '#4f46e5', own: true, tabs: ['🧩 Mô-đun', '⚙️ Cài đặt chung', '💾 Dữ liệu'], eyebrow: 'Trợ giúp', h: 'Quản lý mô-đun & Cài đặt', sub: 'Chọn màn cần dùng, đặt ngưỡng cảnh báo, sao lưu số liệu', view: (m, st, tab) => [manager, general, data][tab](m, st) },
  'huong-dan': { menu: 'Hướng dẫn sử dụng', icon: '📖', color: '#4f46e5', own: true, tabs: ['🚀 Bắt đầu', '🗺️ Từng màn', '❓ Hỏi đáp & thuật ngữ'], eyebrow: 'Trợ giúp', h: 'Hướng dẫn sử dụng', sub: 'Dùng app trong 5 bước, và giải nghĩa các từ khó', view: (m, st, tab) => [begin, screens, faq][tab](m, st) },
};
