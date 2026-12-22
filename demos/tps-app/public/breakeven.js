// Break-even: how much revenue covers every cost, by month, by cost line and by label. Also two small charts the scenario pages share.
import { LINES, FEED_LINES, TAX, totals } from './model.js';
import { fmt, MONTHS, combo, donut, costVolume, niceStep } from './charts.js';
import { pct, signed, tone, card, title, legend, sum, tile, grid, esc } from './ui.js';
import { ALL, LABEL_COLOR, on, range, dong, basis, contextCard, compare, onlyLabel } from './common.js';

// ---------- Charts ----------
/** Names cut into at most two lines of about `n` letters. */
const wrap = (s, n) => { const out = ['']; for (const word of s.split(' ')) { if (out.at(-1) && (out.at(-1) + word).length >= n && out.length < 2) out.push(word); else out[out.length - 1] = `${out.at(-1)} ${word}`.trim(); } return out; };
/** Grouped columns, or shares of 100% when stacked. series: [name, colour, values]; tags writes each figure above its column. */
export function columns(w, { names, series, label, show = (v) => fmt(v, 0), h = 230, stacked = false, tags = false }) {
  const l = 46, r = 8, t = tags ? 22 : 12, b = 40, wide = Math.max(w, l + r + names.length * Math.max(56, tags ? series.length * 30 : 0)), slot = (wide - l - r) / names.length;
  const all = series.flatMap((s) => s[2]), top = stacked ? 1 : Math.max(0, ...all), low = stacked ? 0 : Math.min(0, ...all), step = stacked ? 0.25 : niceStep((top - low || 1) / 4, [1, 1.25, 2.5, 5, 10]), min = Math.floor(low / step + 1e-9) * step, max = Math.max(min + step, Math.ceil(top / step - 1e-9) * step);
  const Y = (v) => t + (h - t - b) * (1 - (v - min) / (max - min)), bw = Math.min(stacked ? 42 : 30, (slot * 0.8) / (stacked ? 1 : series.length));
  let o = ''; for (let v = min; v <= max + step / 9; v += step) o += `<path d="M${l} ${Y(v)}H${wide - r}" class="grid"/><text x="${l - 6}" y="${Y(v) + 3}" class="ax end">${stacked ? pct(v, 0) : show(v)}</text>`;
  names.forEach((name, i) => {
    const mid = l + slot * (i + 0.5), whole = sum(series.map((s) => Math.max(0, s[2][i]))); let at = 0;
    series.forEach(([n, c, vals], k) => {
      const v = stacked ? (whole ? Math.max(0, vals[i]) / whole : 0) : vals[i], x = stacked ? mid - bw / 2 : mid + (k - series.length / 2) * bw + 0.5, y0 = stacked ? at : 0, from = Y(y0 + v), size = Math.abs(from - Y(y0));
      if (stacked && !v) return;
      o += `<rect class="bar" x="${x}" y="${Math.min(from, Y(y0))}" width="${bw - 1}" height="${size}" rx="${stacked ? 0 : 2.5}" fill="${c}"><title>${esc(n)} · ${esc(name)}: ${stacked ? pct(v, 0) : show(v)}</title></rect>`;
      if (stacked && size > 14) o += `<text x="${mid}" y="${(from + Y(y0)) / 2 + 3}" class="pt mid" style="fill:${c === '#f59e0b' ? '#422006' : '#fff'}">${pct(v, 0)}</text>`;
      if (tags) o += `<text x="${x + bw / 2}" y="${Math.min(from, Y(y0)) - 5}" class="pt mid" style="fill:${c}">${show(v)}</text>`;
      at += v;
    });
    wrap(name, 13).forEach((s, k) => (o += `<text x="${mid}" y="${h - 24 + k * 11}" class="ax mid strong">${esc(s)}</text>`));
  });
  return `<div class="scroll wide-chart" tabindex="0" role="region" aria-label="${label}"><svg class="chart" viewBox="0 0 ${wide} ${h}" width="${wide}" height="${h}" style="max-width:none" role="img" aria-label="${label}">${o}</svg></div>`;
}

// ---------- The page ----------
const METRIC = [['gm', 'Biên lợi nhuận gộp %'], ['rev', 'Doanh thu'], ['gross', 'Lợi nhuận gộp'], ['ebit', 'EBIT (LN hoạt động)'], ['net', 'Lợi nhuận ròng'], ['nm', 'Biên lợi nhuận ròng %']];
const figure = (t) => (id, idx) => (id === 'gm' || id === 'nm' ? (on(t.rev, idx) > 0 ? on(t[id === 'gm' ? 'gross' : 'net'], idx) / on(t.rev, idx) : null) : on(t[id], idx));
const RISK = (x) => (x >= 0.25 ? ['Vùng an toàn', '#0f9f75'] : x >= 0.1 ? ['Tín hiệu rủi ro thấp', '#d97706'] : x >= 0 ? ['Tín hiệu rủi ro cao', '#dc2626'] : ['Đang dưới hòa vốn', '#b91c1c']);
const ty = (x) => `${fmt(x)} tỷ`, h3 = (text, c) => `<h3 class="be-h" style="--c:${c}">${text}</h3>`;

/** Break-even figures of the plan picked in the context card. `fixed` is what revenue has to cover, `extra` the part of it that is not a fixed cost line. */
export function breakFigures(m, b) {
  const CM = m.contribution, t = b.t, rev = sum(t.rev), ebt = sum(t.ebt), fixed = rev * CM - ebt, be = t === m.t ? m.breakEven : Math.max(0, rev - ebt / CM);
  const costs = [...LINES, ...FEED_LINES].filter((l) => ['cogs', 'opex', 'fc'].includes(l.group)), year = (l) => sum(b.rows[l.id] ?? []), part = (v) => costs.filter((l) => l.vary === v && Math.abs(year(l)) > 1e-9);
  const vary = sum(part(true).map(year)), flat = sum(part(false).map(year)), income = sum(t.fi);
  return { rev, ebt, fixed, be, safety: rev > 0 ? (rev - be) / rev : 0, vary: rev * (1 - CM), lines: { fixed: part(false), vary: part(true) }, year, sumVary: vary, income, extra: fixed - flat + income };
}

function breakEven(m, st, tab, w) {
  const b = basis(m, st), F = breakFigures(m, b), CM = m.contribution, half = w > 700 ? w / 2 - 24 : w, label = st.ui.label;
  const act = label === 'all' ? st.a.t : totals(onlyLabel(st.a.rows, label)), actRows = onlyLabel(st.a.rows, label), seen = ALL.filter((i) => st.a.has[i]), when = range(seen);
  const got = on(act.rev, seen), passed = seen.length > 0 && got >= F.be, build = (f) => { let run = 0; return ALL.map((i) => (run += f(i))); }, plan = build((i) => b.t.rev[i]), real = build((i) => (st.a.has[i] ? act.rev[i] : b.t.rev[i]));
  const cross = plan.findIndex((v) => v >= F.be), [risk, hue] = RISK(F.safety);
  const banner = `<section class="card be-banner ${passed ? '' : 'no'}"><h2><i>${passed ? '✔' : '!'}</i>${passed ? 'ĐÃ VƯỢT ĐIỂM HÒA VỐN' : 'CHƯA VƯỢT ĐIỂM HÒA VỐN'}</h2><p><span>📈 DT thực đạt${seen.length ? ` (${when})` : ''}: <b>${dong(got)}</b></span><span>🏁 Mốc hòa vốn: <b>${dong(F.be)}</b></span><span>💰 Chênh lệch: <b class="gap">${got >= F.be ? '+' : ''}${dong(got - F.be)}</b></span></p><small>${cross < 0 ? 'Theo kế hoạch, cả năm chưa tới mốc hòa vốn.' : `Theo kế hoạch, doanh thu lũy kế qua mốc trong ${MONTHS[cross]}.`}</small></section>`;
  const mos = `<section class="card tile be-mos" style="--c:${hue}"><h3 class="label">🔒 BIÊN AN TOÀN (MOS)</h3><strong>${pct(F.safety)}</strong><span class="pill" style="--c:${hue}">${risk}</span><p>${F.safety >= 0 ? `Doanh thu kế hoạch có thể giảm tối đa <b>${pct(F.safety)}</b> trước khi lỗ.` : `Doanh thu kế hoạch còn thiếu <b>${ty(F.be - F.rev)}</b> để hòa vốn.`}</p></section>`;
  const byMonth = grid(['Thời gian', 'Doanh số lũy kế', 'Mức hòa vốn', 'Chênh lệch', '<span title="Doanh thu tháng cần có để riêng tháng đó không lỗ">Ngưỡng có lãi trong tháng</span>'], ALL.map((i) => [`Tháng ${i + 1}${st.a.has[i] ? '' : ' <small class="est">ước theo KH</small>'}`, `<span class="good">${ty(real[i])}</span>`, `<span class="bad">${ty(F.be)}</span>`, `<span class="${tone(real[i] - F.be)}">${signed(real[i] - F.be)} tỷ</span>`, ty(Math.max(0, b.t.rev[i] - b.t.ebt[i] / CM))]), 'be-table');
  const side = (name, c, rows, total, heads, colors) => `<section class="card">${h3(name, c)}<div class="be-cost">${donut(rows.filter((r) => r[1] > 0).map((r, i) => [esc(r[0]), r[1], colors[i % colors.length]]), name)}${grid(heads, [...rows.map(([n, v, cd, a]) => [`${esc(n)}${cd ? ` <span class="bdcd">${cd}</span>` : ''}`, `${fmt(v, 2)} tỷ`, a === null ? '—' : `${fmt(a, 2)} tỷ`, total > 0 ? pct(v / total) : '—']), { cls: 'sum', cells: ['Tổng', `${fmt(total, 2)} tỷ`, `${fmt(sum(rows.map((r) => r[3] ?? 0)), 2)} tỷ`, total > 0 ? '100%' : '—'] }])}</div></section>`;
  const actual = (l) => (seen.length ? on(actRows[l.id] ?? [], seen) : null), scale = F.sumVary > 0 ? (F.be * (1 - CM)) / F.sumVary : 0, desc = (x, y) => y[1] - x[1];
  const fixedRows = [...F.lines.fixed.map((l) => [l.name, F.year(l), 'CĐ', actual(l)]).sort(desc), ...(F.income ? [['Trừ thu nhập tài chính', -F.income, '', seen.length ? -on(act.fi, seen) : null]] : []), ...(Math.abs(F.extra) > 5e-4 ? [['Phần sửa tay, trần chi và dự án không theo tỷ lệ chung', F.extra, '', null]] : [])];
  const tags = Object.keys(LABEL_COLOR), pool = [...LINES, ...FEED_LINES], per = (rows, name, f, idx) => sum(pool.filter((l) => l.label === name && f(l)).map((l) => on(rows[l.id] ?? [], idx)));
  const isRev = (l) => l.group === 'rev', cost = (vary) => (l) => ['cogs', 'opex', 'fc'].includes(l.group) && l.vary === vary, revTags = tags.filter((n) => per(b.rows, n, isRev, ALL) > 0 || per(actRows, n, isRev, seen) > 0), costTags = tags.filter((n) => per(b.rows, n, (l) => cost(true)(l) || cost(false)(l), ALL) > 0);
  // What-if on this page only: price, unit cost and fixed cost move; the number of units sold stays the same.
  const s = st.ui.sim, fixed = m.rev * CM - sum(m.t.ebt), bend = m.breakEven > 0 ? m.breakEven - fixed / CM : 0; // bend is not zero only when edited cells stop at zero
  const rev = m.rev * (1 + s.p / 100), vary = m.rev * (1 - CM) * (1 + s.v / 100), fix = fixed * (1 + s.f / 100), cm = 1 - vary / rev, be = cm > 0 ? Math.max(0, fix / cm + bend) : null, net = (rev - vary - fix) * (1 - TAX), moved = s.p || s.v || s.f;
  const knob = (k, name, lo, hi) => `<label class="knob"><span>${name}<b>${signed(s[k], 0)}%</b></span><input type="range" min="${lo}" max="${hi}" step="1" value="${s[k]}" data-k="sim.${k}" aria-valuetext="${signed(s[k], 0)}%"></label>`;
  return `${contextCard(m, st, b)}
    <div class="g3 be-tiles">${tile('Doanh thu hòa vốn dự kiến', dong(F.be), `Tỷ suất số dư đảm phí (CM): <b>${pct(CM)}</b>`, '#db2777')}${tile('Chi phí cố định dự kiến', dong(F.fixed), 'Kế hoạch (cả năm 2027), đã trừ thu nhập tài chính', '#2563eb')}${tile('Chi phí biến đổi dự kiến', dong(F.vary), 'Kế hoạch (cả năm 2027)', '#d97706')}</div>
    <div class="be-top">${banner}${mos}</div>
    <div class="g2"><section class="card">${h3('I. Tương Quan Doanh Thu Lũy Kế & Điểm Hòa Vốn', '#db2777')}${byMonth}</section>
    ${card(title('Mức Độ Tương Quan & Điểm Giao Cắt') + legend([['#3b82f6', 'DT lũy kế KH'], ['#10b981', 'DT lũy kế TT'], ['#ef4444', 'Mốc hòa vốn']]) + combo(half, { labels: MONTHS, h: 300, axis: (v) => `${fmt(v, 0)} tỷ`, limit: [F.be, `Hòa vốn ${fmt(F.be)}`, '#ef4444'], label: 'Doanh thu lũy kế so với mốc hòa vốn', lines: [['DT lũy kế KH', '#3b82f6', plan], ['DT lũy kế TT', '#10b981', real.map((v, i) => (i < seen.length && st.a.has[i] ? v : null))]] }))}</div>
    <div class="g2">${side('II. Chi Phí Cố Định (FC)', '#2563eb', fixedRows, F.fixed, ['Hạng mục', 'Chi phí ước tính', `Thực đạt${seen.length ? ` ${when}` : ''}`, 'Tỷ trọng'], ['#1e40af', '#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe', '#64748b', '#94a3b8'])}
    ${side('III. Chi Phí Biến Đổi (VC) Tại Mức Điểm Hòa Vốn', '#d97706', F.lines.vary.map((l) => [l.name, F.year(l) * scale, 'BĐ', actual(l)]).sort(desc), F.be * (F.sumVary > 0 ? 1 - CM : 0), ['Hạng mục', 'CP tại điểm hòa vốn', `Thực đạt${seen.length ? ` ${when}` : ''}`, 'Tỷ trọng'], ['#92400e', '#b45309', '#d97706', '#f59e0b', '#fbbf24', '#fde68a'])}</div>
    <div class="g2">${card(title('Doanh thu theo nhãn') + legend([['#3b82f6', 'Kế hoạch cả năm'], ['#10b981', `Thực đạt${seen.length ? ` ${when}` : ''}`]]) + (revTags.length ? columns(half, { names: revTags, label: 'Doanh thu theo nhãn, kế hoạch và thực đạt', show: (v) => `${fmt(v, 0)} tỷ`, series: [['Kế hoạch', '#3b82f6', revTags.map((n) => per(b.rows, n, isRev, ALL))], ['Thực đạt', '#10b981', revTags.map((n) => per(actRows, n, isRev, seen))]] }) : '<p class="fine">Nhãn này không có doanh thu.</p>'))}
    ${card(title('Cơ cấu định phí và biến phí theo nhãn') + legend([['#2563eb', 'Chi phí cố định (CĐ)'], ['#f59e0b', 'Chi phí biến đổi (BĐ)']]) + (costTags.length ? columns(half, { names: costTags, label: 'Cơ cấu chi phí cố định và biến đổi theo nhãn', stacked: true, series: [['Cố định', '#2563eb', costTags.map((n) => per(b.rows, n, cost(false), ALL))], ['Biến đổi', '#f59e0b', costTags.map((n) => per(b.rows, n, cost(true), ALL))]] }) : '<p class="fine">Nhãn này không có chi phí.</p>'))}</div>
    <div class="g2">${card(title('🎚️ Thử “nếu … thì”', 'Tính trên kế hoạch đang làm, chỉ thử ở màn này. Số lượng bán giữ nguyên.', moved ? '<button type="button" class="btn" data-k="sim.reset">↺ Về 0%</button>' : '') + knob('p', 'Giá bán', -20, 20) + knob('v', 'Chi phí biến đổi', -20, 20) + knob('f', 'Chi phí cố định', -30, 30)
      + `<dl class="result"><div><dt>Hòa vốn mới</dt><dd>${be === null ? 'Không có' : ty(be)}<small class="${!moved ? '' : be === null || be > m.breakEven ? 'bad' : 'good'}">${!moved ? 'như kế hoạch' : be === null ? 'bán càng nhiều càng lỗ' : `${signed(be - m.breakEven)} tỷ`}</small></dd></div><div><dt>Lợi nhuận ròng mới</dt><dd>${fmt(net, 2)} tỷ<small class="${moved ? tone(net - m.profit) : ''}">${moved ? `${signed(net - m.profit, 2)} tỷ` : 'như kế hoạch'}</small></dd></div></dl>`)}
    ${card(title('⚖️ Doanh thu gặp chi phí ở đâu', 'Vùng đỏ là lỗ, vùng xanh là lãi trước thuế (tỷ đồng)') + legend([['#0d9488', 'Doanh thu', 'line'], ['#d97706', 'Tổng chi phí', 'line'], ['#64748b', 'Chi phí cố định', 'dash']]) + costVolume(half, m, fixed + bend * CM))}</div>
    ${compare(w, st, { key: 'becmp', list: METRIC, rows: ['rev', 'gross', 'gm', 'ebit', 'net', 'nm'], plan: figure(b.t), act: figure(act), has: st.a.has, show: (id, v) => (id === 'gm' || id === 'nm' ? pct(v) : ty(v)) })}`;
}

export const UI = { becmp: 'gm' };
export const MODULES = {
  'hoa-von': { menu: 'Điểm hòa vốn', icon: '⚖️', color: '#4f46e5', tabs: [], labels: true, h1: 'Điểm Hòa Vốn', about: 'Doanh thu hòa vốn · biên an toàn (MOS) · cơ cấu định phí/biến phí. Dựa trên phân loại CĐ/BĐ ở tab Dự báo P&L.', view: breakEven },
};
