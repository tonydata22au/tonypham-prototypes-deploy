// Hand-drawn SVG charts. Every chart gets its real pixel width, so text never shrinks on phones.
export const fmt = (x, d = 1) =>
  (Math.abs(x) < 0.5 / 10 ** d ? 0 : x + Math.sign(x) * 1e-9).toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
/** Names people typed, made safe to show. Names that are already escaped stay as they are. */
export const safe = (s) => String(s).replace(/&(?!#?\w+;)|[<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const MONTHS = Array.from({ length: 12 }, (_, i) => `T${i + 1}`);

const STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 5.5, 6, 7.5, 8, 10];
const ROUND = [1, 2, 2.5, 5, 10];
export function niceStep(raw, steps = STEPS) {
  const p = 10 ** Math.floor(Math.log10(raw));
  return steps.find((s) => s * p >= raw - 1e-9) * p;
}

const svg = (w, h, label, body) =>
  `<svg class="chart" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${safe(label)}">${body}</svg>`;
const text = (x, y, s, cls = 'ax', extra = '') => `<text x="${x}" y="${y}" class="${cls}" ${extra}>${safe(s)}</text>`;
const line = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
function smooth(pts) { // monotone-looking curve through every point
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const slope = (j) => (j <= 0 || j >= pts.length - 1 ? null : (pts[j + 1][1] - pts[j - 1][1]) / (pts[j + 1][0] - pts[j - 1][0]));
    const s = (y1 - y0) / (x1 - x0), h = (x1 - x0) / 3;
    d += `C${x0 + h} ${y0 + h * (slope(i - 1) ?? s)} ${x1 - h} ${y1 - h * (slope(i) ?? s)} ${x1} ${y1}`;
  }
  return d;
}

export function rampChart(w, { cum, rev }) {
  const h = 300, l = 42, r = 14, t = 34, b = 28;
  const step = niceStep(rev / 4), max = step * 4;
  const Y = (v) => t + (h - t - b) * (1 - v / max), slot = (w - l - r) / 12, bw = Math.min(46, slot * 0.58);
  const X = (i) => l + slot * (i + 0.5);
  let o = '';
  for (let i = 0; i <= 4; i++) o += `<path d="M${l} ${Y(step * i)}H${w - r}" class="grid"/>` + text(l - 8, Y(step * i) + 4, fmt(step * i, step % 1 ? 1 : 0), 'ax end');
  cum.forEach((v, i) => {
    o += `<rect class="bar" style="--i:${i}" x="${X(i) - bw / 2}" y="${Y(v)}" width="${bw}" height="${Y(0) - Y(v)}" rx="4" fill="${i === 11 ? '#f59e0b' : '#0d9488'}"><title>${MONTHS[i]}: ${fmt(v)} tỷ</title></rect>`;
    o += (w < 420 && i % 2 === 0 ? '' : text(X(i), h - 8, MONTHS[i], 'ax mid strong'));
  });
  o += `<path d="M${l} ${Y(rev)}H${w - r}" stroke="#0b1b3b" stroke-width="1.8" stroke-dasharray="7 5"/>`;
  const pts = cum.map((v, i) => [X(i), Y(v)]);
  o += `<path d="${line(pts)}" fill="none" stroke="#d97706" stroke-width="2.6"/>` + pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#d97706" stroke="#fff" stroke-width="1.6"/>`).join('');
  o += text(w - r, Y(rev) - 10, `🎯 Đích ${fmt(rev)} tỷ`, 'lab end');
  return svg(w, h, `Doanh thu lũy kế 12 tháng, tới đích ${fmt(rev)} tỷ`, o);
}

const CASH_COLOR = { ok: '#0284c7', tight: '#d97706', need: '#dc2626' };
export function cashChart(w, { cash, cashStatus }, threshold) {
  const h = 300, l = 38, r = 20, t = 18, b = 28;
  const hi = Math.max(...cash, threshold), lo = Math.min(0, ...cash);
  const step = Math.max(10, niceStep((hi - lo) / 5)), min = Math.floor(lo / step) * step, max = hi * 1.06;
  const Y = (v) => t + (h - t - b) * (1 - (v - min) / (max - min)), X = (i) => l + ((w - l - r) * i) / 11;
  let o = '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38bdf8" stop-opacity=".5"/><stop offset="1" stop-color="#38bdf8" stop-opacity=".04"/></linearGradient></defs>';
  for (let v = min; v <= max; v += step) o += `<path d="M${l} ${Y(v)}H${w - r}" class="grid"/>` + text(l - 8, Y(v) + 4, fmt(v, 0), 'ax end');
  const pts = cash.map((v, i) => [X(i), Y(v)]);
  o += `<path d="${line(pts)}L${X(11)} ${Y(min)}L${X(0)} ${Y(min)}Z" fill="url(#sky)"/>`;
  o += `<path d="M${l} ${Y(threshold)}H${w - r}" stroke="#d97706" stroke-width="1.6" stroke-dasharray="6 4"/>`;
  if (w >= 560) o += text(X(6), Y(threshold) + 16, `Ngưỡng an toàn · ${threshold} tỷ`, 'lab mid', 'style="fill:#b45309"');
  o += `<path d="${line(pts)}" fill="none" stroke="#0369a1" stroke-width="2.6" stroke-linejoin="round"/>`;
  pts.forEach(([x, y], i) => {
    const c = CASH_COLOR[cashStatus[i]], big = cashStatus[i] !== 'ok';
    if (big) o += `<circle cx="${x}" cy="${y}" r="11" fill="${c}" opacity=".28"/>`;
    o += `<circle cx="${x}" cy="${y}" r="${big ? 6 : 4.4}" fill="#fff" stroke="${c}" stroke-width="2.6"><title>${MONTHS[i]}: ${fmt(cash[i])} tỷ</title></circle>` + (w < 420 && i % 2 === 0 ? '' : text(x, h - 8, MONTHS[i], 'ax mid strong'));
  });
  return svg(w, h, `Số dư tiền 12 tháng, thấp nhất ${fmt(Math.min(...cash))} tỷ`, o);
}

export function thermometer({ rev, breakEven }) {
  const w = 280, h = 360, x = 92, top = 16, zero = 292, max = Math.max(rev, breakEven) * 1.12;
  const Y = (v) => zero - (zero - top - 18) * (v / max), step = niceStep(max / 5);
  let o = `<defs><linearGradient id="heat" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${zero + 30}" y2="${Y(Math.max(rev, breakEven))}"><stop offset="0" stop-color="#e2553a"/><stop offset=".45" stop-color="#e59a1d"/><stop offset=".74" stop-color="#eab308"/><stop offset=".84" stop-color="#22c55e"/><stop offset="1" stop-color="#16a34a"/></linearGradient></defs>`;
  for (let v = 0; v <= max; v += step) o += text(x - 32, Y(v) + 4, fmt(v, 0), 'ax end') + `<path d="M${x - 28} ${Y(v)}h8" stroke="#94a3b8"/>`;
  o += `<rect x="${x - 20}" y="${top}" width="40" height="${zero - top + 14}" rx="20" fill="#fff" stroke="#d5dde5" stroke-width="2"/>`;
  o += `<circle cx="${x}" cy="${zero + 26}" r="27" fill="url(#heat)" stroke="#d5dde5" stroke-width="2"/>`;
  o += `<rect x="${x - 15}" y="${Y(rev)}" width="30" height="${zero + 30 - Y(rev)}" rx="15" fill="url(#heat)"/>`;
  const tag = (v, y, name, color, dash) => `<path d="M${x - 20} ${Y(v)}H${x + 24}L${x + 40} ${y}" fill="none" stroke="${color}" stroke-width="2.4" ${dash ? 'stroke-dasharray="5 3"' : ''}/><rect x="${x + 40}" y="${y - 19}" width="112" height="38" rx="8" fill="${color}"/>` + text(x + 96, y - 3, name, 'tag mid') + text(x + 96, y + 12, `${fmt(v)} tỷ`, 'tag mid');
  let a = Y(rev), c = Y(breakEven); // keep the two labels at least 44px apart
  const gap = 44 - Math.abs(a - c);
  if (gap > 0) { const s = a <= c ? 1 : -1; a -= (s * gap) / 2; c += (s * gap) / 2; }
  const up = Math.max(0, 20 - Math.min(a, c)); a += up; c += up;
  o += tag(breakEven, c, 'HÒA VỐN', '#b91c1c', true) + tag(rev, a, 'MỤC TIÊU', '#15803d') + text(x - 32, zero + 20, 'tỷ đồng', 'ax end');
  return svg(w, h, `Mục tiêu ${fmt(rev)} tỷ, hòa vốn ${fmt(breakEven)} tỷ`, o);
}

export const PATHS = { good: ['Thuận lợi', '#15803d', '📈'], base: ['Cơ sở', '#2f6bd8', '🎯'], bad: ['Xấu', '#dc2626', '🛡️'] };
export function pathsChart(w, paths) {
  const h = 340, l = 38, r = w < 560 ? 98 : 126, t = 20, b = 30, all = Object.values(paths).flat();
  const lo = Math.min(0, ...all), step = niceStep((Math.max(...all) * 1.2 - lo) / 4), min = Math.floor(lo / step) * step;
  const max = Math.max(step, Math.ceil((Math.max(...all) * 1.02) / step) * step);
  const Y = (v) => t + (h - t - b) * (1 - (v - min) / (max - min)), X = (i) => l + ((w - l - r) * i) / 12;
  let o = '<defs><linearGradient id="fan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16a34a" stop-opacity=".14"/><stop offset=".5" stop-color="#2f6bd8" stop-opacity=".1"/><stop offset="1" stop-color="#dc2626" stop-opacity=".12"/></linearGradient></defs>';
  for (let v = min; v <= max + 1e-9; v += step) o += `<path d="M${l} ${Y(v)}H${w - r}" class="grid"/>` + text(l - 8, Y(v) + 4, fmt(v, step % 1 ? 1 : 0), 'ax end');
  const P = Object.fromEntries(Object.entries(paths).map(([k, a]) => [k, a.map((v, i) => [X(i), Y(v)])]));
  o += `<path d="${smooth(P.good)}L${P.bad[12].join(' ')}${[...P.bad].reverse().map((p) => `L${p.join(' ')}`).join('')}Z" fill="url(#fan)"/>`;
  o += `<path d="M${X(0)} ${t}V${h - b}" stroke="#94a3b8" stroke-dasharray="4 4"/>` + text(X(0) + 6, t + 12, 'HÔM NAY', 'ax strong');
  const ends = Object.keys(PATHS).map((k) => ({ k, y: P[k][12][1] })).sort((p, q) => p.y - q.y);
  for (let i = 1; i < 3; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 40);
  const over = ends[2].y - (h - 20); if (over > 0) ends.forEach((e) => (e.y -= over));
  for (const { k, y } of ends) {
    const [name, c] = PATHS[k], [ex, ey] = P[k][12];
    o += `<path class="draw" pathLength="1" d="${smooth(P[k])}" fill="none" stroke="${c}" stroke-width="${k === 'good' ? 5 : 3.6}" stroke-linecap="round"/><circle cx="${ex}" cy="${ey}" r="6" fill="${c}" stroke="#fff" stroke-width="2"/>`;
    o += `<rect x="${ex + 11}" y="${y - 18}" width="${r - 14}" height="36" rx="7" fill="${c}"/>` + text(ex + 18, y - 3, name.toUpperCase(), 'tag') + text(ex + 18, y + 11, `${fmt(paths[k][12])} tỷ`, 'tag');
  }
  o += ['Nay', ...MONTHS].map((m, i) => (w < 560 && i % 2 ? '' : text(X(i), h - 8, m, 'ax mid strong'))).join('');
  return svg(w, h, `Lợi nhuận ròng lũy kế: thuận lợi ${fmt(paths.good[12])}, cơ sở ${fmt(paths.base[12])}, xấu ${fmt(paths.bad[12])} tỷ`, o);
}

export function balanceChart(w, { assets, debt, equity }) {
  const small = w < 480, at = small ? 0.25 : 0.31;
  const h = 330, l = 40, r = 14, t = small ? 76 : 56, b = 46, eq = Math.max(0, equity), top = Math.max(assets, debt);
  const Y = (v) => t + (h - t - b) * (1 - v / top), bw = Math.min(130, w * 0.24);
  const a = l + (w - l - r) * at - bw / 2, c = l + (w - l - r) * (1 - at) - bw / 2, step = niceStep(top / 3.1);
  let o = '';
  for (let v = 0; v <= top; v += step) o += `<path d="M${l} ${Y(v)}H${w - r}" class="grid"/>` + (v ? text(l - 8, Y(v) + 4, fmt(v, 0), 'ax end') : '');
  o += `<rect class="bar" x="${a}" y="${Y(Math.max(0, assets))}" width="${bw}" height="${Y(0) - Y(Math.max(0, assets))}" rx="6" fill="#0d9488"/>`;
  o += `<rect class="bar" x="${c}" y="${Y(debt)}" width="${bw}" height="${Y(0) - Y(debt)}" rx="6" fill="#df8a1d"/>`;
  if (eq > 0) o += `<rect class="bar" style="--i:4" x="${c}" y="${Y(debt + eq)}" width="${bw}" height="${Y(debt) - Y(debt + eq)}" rx="6" fill="#16a34a" stroke="#166534" stroke-width="1.5"/>`;
  o += `<path d="M${a - 6} ${Y(Math.max(0, assets))}H${c + bw + 6}" stroke="#166534" stroke-width="1.8" stroke-dasharray="6 4"/>`;
  o += text(a + bw / 2, Y(Math.max(0, assets)) - 10, fmt(assets), 'big mid') + text((a + c + bw) / 2, Y(top / 2) + 12, '=', 'eq mid');
  if (Y(0) - Y(debt) > 24) o += text(c + bw / 2, Y(debt / 2) + 5, (small ? '' : 'Nợ ') + fmt(debt), 'inbar mid', 'style="fill:#3b1d00"');
  if (Y(debt) - Y(debt + eq) > 24) o += text(c + bw / 2, Y(debt + eq / 2) + 5, (small ? '' : 'Vốn chủ ') + fmt(equity), 'inbar mid', 'style="fill:#fff"');
  o += `<rect x="${(a + c + bw) / 2 - 56}" y="8" width="112" height="30" rx="15" fill="${equity > 0 ? '#15803d' : '#b91c1c'}"/>` + text((a + c + bw) / 2, 28, equity > 0 ? 'Cân đối ✓' : 'Âm vốn chủ', 'inbar mid', 'style="fill:#fff"');
  o += text(a + bw / 2, h - 24, 'TÀI SẢN', 'lab mid', 'style="fill:#0f766e"') + text(a + bw / 2, h - 7, 'Tổng tài sản', 'ax mid') + text(c + bw / 2, h - 24, 'NGUỒN VỐN', 'lab mid') + text(c + bw / 2, h - 7, 'Nợ + Vốn chủ', 'ax mid');
  return svg(w, h, `Tài sản ${fmt(assets)} tỷ bằng nợ ${fmt(debt)} cộng vốn chủ ${fmt(equity)} tỷ`, o);
}

export function spark(values, color, label) {
  const has = values.filter((v) => v !== null), w = 280, h = 46, lo = Math.min(...has), hi = Math.max(...has), pts = values.flatMap((v, i) => (v === null ? [] : [[6 + (268 * i) / (values.length - 1), 40 - (34 * (v - lo)) / (hi - lo || 1)]]));
  if (!has.length) return '—';
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><path d="${line(pts)}" fill="none" stroke="${color}" stroke-width="2.2"/>${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${color}"/>`).join('')}</svg>`;
}

/** Bars and lines over shared labels. bars/lines: [name, colour, values, dash?]; null values are gaps. */
export function combo(w, { labels, bars = [], lines = [], h = 260, limit, tag, label, unit = 'tỷ', d = 0, area, axis, fit = [], right, soft, low, room = 0.74 }) {
  const all = [...bars, ...lines].flatMap((s) => s[2]).filter((v) => v !== null).concat(fit, limit ? [limit[0]] : [], bars.length || area ? [0] : []);
  let hi = Math.max(...all), lo = Math.min(...all);
  if (hi - lo < 1e-9) { hi += 1; lo -= lo ? 1 : 0; }
  const step = niceStep((hi - lo) / 5, ROUND), min = Math.floor(lo / step + 1e-9) * step, max = Math.ceil(hi / step - 1e-9) * step;
  const digits = Math.max(d, step % 1 === 0 ? 0 : (step * 10) % 1 < 1e-9 ? 1 : 2);
  const l = axis ? 62 : 50, r = right ? 46 : 12, t = tag || limit ? 24 : 12, b = 28, n = labels.length, slot = (w - l - r) / n;
  const Y = (v) => t + (h - t - b) * (1 - (v - min) / (max - min)), X = (i) => l + slot * (i + 0.5);
  let o = '';
  for (let v = min; v <= max + step / 9; v += step) o += `<path d="M${l} ${Y(v)}H${w - r}" class="grid"/>` + text(l - 8, Y(v) + 4, axis ? axis(v) : fmt(v, digits), 'ax end') + (right ? text(w - r + 7, Y(v) + 4, `${fmt((200 * (v - min)) / (max - min), 0)}%`, 'ax', `style="fill:${right[1]}"`) : '');
  const bw = bars.length ? Math.min(30, (slot * room) / bars.length) : 0;
  bars.forEach(([name, color, vals], s) => vals.forEach((v, i) => {
    if (v !== null) o += `<rect class="bar" style="--i:${i}" x="${X(i) + (s - bars.length / 2) * bw + 0.5}" y="${Math.min(Y(v), Y(0))}" width="${bw - 1}" height="${Math.abs(Y(0) - Y(v))}" rx="2.5" fill="${color}" ${soft ? `fill-opacity=".28" stroke="${color}"` : ''}><title>${safe(name)} ${safe(labels[i])}: ${axis ? axis(v) : `${fmt(v, Math.max(d, 1))} ${unit}`}</title></rect>`;
  }));
  if (min < 0) o += `<path d="M${l} ${Y(0)}H${w - r}" stroke="#94a3b8"/>`;
  if (limit) o += `<path d="M${l} ${Y(limit[0])}H${w - r}" stroke="${limit[2] || '#d97706'}" stroke-width="1.6" stroke-dasharray="6 4"/>` ;
  for (const [at, [name, color, vals, dash, bare]] of lines.entries()) {
    const runs = [[]];
    vals.forEach((v, i) => (v === null ? runs.push([]) : runs.at(-1).push([X(i), Y(v), i, v])));
    for (const run of runs.filter((x) => x.length)) {
      if (area && at === 0) o += `<path d="${line(run)}L${run.at(-1)[0]} ${Y(Math.max(min, 0))}L${run[0][0]} ${Y(Math.max(min, 0))}Z" fill="${color}" opacity=".09"/>`;
      o += `<path d="${line(run)}" fill="none" stroke="${color}" stroke-width="${dash && bare !== undefined ? 1.6 : 2.3}" stroke-linejoin="round" ${dash ? 'stroke-dasharray="6 4"' : ''}/>` + run.map(([x, y, i, v]) => `<circle cx="${x}" cy="${y}" r="${bare === 0 ? 2 : 3}" fill="${low && v < 0 ? low : color}" ${bare ? 'opacity="0"' : ''}><title>${safe(name)} ${safe(labels[i])}: ${axis ? axis(v) : `${fmt(v, Math.max(d, 1))} ${unit}`}</title></circle>`).join('');
    }
  }
  if (limit) { // the label goes to the end where the lines are further away
    const gap = (at) => Math.min(...lines.flatMap((x) => at.map((i) => (x[2].at(i) ?? null) === null ? Infinity : Math.abs(x[2].at(i) - limit[0])))), left = gap([0, 1, 2]) > gap([-1, -2, -3]);
    o += text(left ? l + 4 : w - r, Y(limit[0]) - 6, limit[1], `ax strong halo ${left ? '' : 'end'}`);
  }
  if (right) { // a line in percent, read on the right-hand scale from 0 to 200%
    const pts = right[2].map((v, i) => (v === null ? null : [X(i), t + (h - t - b) * (1 - v / 200), v, i])).filter(Boolean);
    if (pts.length) o += `<path d="${line(pts)}" fill="none" stroke="${right[1]}" stroke-width="2.2"/>` + pts.map(([x, y, v, i]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#fff" stroke="${right[1]}" stroke-width="2"><title>${safe(right[0])} ${labels[i]}: ${fmt(v)}%</title></circle>`).join('');
  }
  labels.forEach((s, i) => { if (slot > 27 || i % 2) o += text(X(i), h - 8, s, 'ax mid strong'); if (tag?.[i]) o += text(X(i), Y(Math.max(0, ...bars.map((x) => x[2][i] ?? 0))) - 6, Array.isArray(tag[i]) ? tag[i][0] : tag[i], 'ax mid strong pt', Array.isArray(tag[i]) ? `style="fill:${tag[i][1]}"` : ''); });
  return svg(w, h, label, o);
}

/** Ring chart with its list. parts: [name, value, colour]; shares are of the positive values. */
export function donut(parts, label, center = '') {
  const shown = parts.filter((p) => p[1] > 0), all = shown.reduce((s, p) => s + p[1], 0), len = 2 * Math.PI * 44;
  let at = 0;
  const ring = shown.map(([name, v, color]) => { const part = (v / all) * len, s = `<circle cx="60" cy="60" r="44" fill="none" stroke="${color}" stroke-width="22" stroke-dasharray="${part} ${len - part}" stroke-dashoffset="${-at}" transform="rotate(-90 60 60)"><title>${safe(name)}: ${fmt((v / all) * 100)}%</title></circle>`; at += part; return s; }).join('');
  return `<div class="donut">${svg(120, 120, label, ring + (center && `<text x="60" y="64" text-anchor="middle" class="ring-sum">${center}</text>`))}<ul>${shown.map(([name, v, color]) => `<li><i style="background:${color}"></i><span>${safe(name)}</span><b>${fmt((v / all) * 100, 0)}%</b></li>`).join('')}</ul></div>`;
}

/** Steps from a first total to a last one. steps: [name, value, note]; the last one is the result. */
export function waterfall(w, steps, label) {
  const h = 290, l = 44, r = 8, t = 26, b = 34, slot = (w - l - r) / steps.length, bw = Math.min(64, slot * 0.62);
  let run = 0;
  const box = steps.map(([, v], i) => { const from = i === 0 || i === steps.length - 1 ? 0 : run; run = from + v; return [from, run]; });
  const hi = Math.max(0, ...box.flat()), lo = Math.min(0, ...box.flat()), step = niceStep(Math.max(hi - lo, 1) / 5, ROUND), min = Math.floor(lo / step + 1e-9) * step, max = Math.max(min + step, Math.ceil(hi / step - 1e-9) * step);
  const Y = (v) => t + (h - t - b) * (1 - (v - min) / (max - min)), X = (i) => l + slot * (i + 0.5);
  let o = '';
  for (let v = min; v <= max + step / 9; v += step) o += `<path d="M${l} ${Y(v)}H${w - r}" class="grid"/>` + text(l - 8, Y(v) + 4, fmt(v, step % 1 ? 1 : 0), 'ax end');
  steps.forEach(([name, v], i) => {
    const [a, c] = box[i], color = i === 0 ? '#4f46e5' : i === steps.length - 1 ? '#0284c7' : v < 0 ? '#dc2626' : '#16a34a';
    if (i) o += `<path d="M${X(i - 1)} ${Y(box[i - 1][1])}H${X(i)}" stroke="#94a3b8" stroke-dasharray="3 3"/>`;
    o += `<rect class="bar" style="--i:${i}" x="${X(i) - bw / 2}" y="${Y(Math.max(a, c))}" width="${bw}" height="${Math.max(1.5, Math.abs(Y(a) - Y(c)))}" rx="3" fill="${color}"/>` + text(X(i), Y(Math.max(a, c)) - 7, (i && v > 0 && i < steps.length - 1 ? '+' : '') + fmt(v), 'ax mid strong');
    o += text(X(i), h - (w < 480 && i % 2 ? 4 : 17), name, 'ax mid strong');
  });
  return svg(w, h, label, o);
}

/** Revenue and total cost against sales volume; they cross at break-even. */
export function costVolume(w, { rev, breakEven, contribution }, fixed) {
  const h = 320, l = 46, r = 14, t = 20, b = 40, max = Math.max(rev, breakEven, 1) * 1.25, step = niceStep(max / 5, ROUND);
  const Y = (v) => t + (h - t - b) * (1 - v / max), X = (v) => l + (w - l - r) * (v / max), cost = (v) => fixed + (1 - contribution) * v;
  const E = breakEven, tight = X(E) + 125 > w; // no room on the right: put the label above the lines
  let o = '';
  for (let v = 0; v <= max; v += step) o += `<path d="M${l} ${Y(v)}H${w - r}" class="grid"/>` + text(l - 8, Y(v) + 4, fmt(v, step % 1 ? 1 : 0), 'ax end') + (w < 420 && Math.round(v / step) % 2 ? '' : text(X(v), h - 20, fmt(v, step % 1 ? 1 : 0), 'ax mid'));
  if (E > 0) o += `<path d="M${X(0)} ${Y(0)}L${X(E)} ${Y(E)}L${X(0)} ${Y(cost(0))}Z" fill="#dc2626" opacity=".1"/><path d="M${X(E)} ${Y(E)}L${X(max)} ${Y(max)}L${X(max)} ${Y(cost(max))}Z" fill="#16a34a" opacity=".12"/>`;
  o += `<path d="M${X(0)} ${Y(fixed)}H${w - r}" stroke="#64748b" stroke-width="1.8" stroke-dasharray="6 4"/><path d="M${X(0)} ${Y(cost(0))}L${X(max)} ${Y(cost(max))}" stroke="#d97706" stroke-width="2.6"/><path d="M${X(0)} ${Y(0)}L${X(max)} ${Y(max)}" stroke="#0d9488" stroke-width="2.6"/>`;
  o += `<path d="M${X(rev)} ${Y(0)}V${Y(rev)}" stroke="#15803d" stroke-dasharray="4 4"/><circle cx="${X(rev)}" cy="${Y(rev)}" r="5.5" fill="#fff" stroke="#15803d" stroke-width="2.6"/>` + text(X(rev) - 9, Y(rev) - 9, `Đích ${fmt(rev)}`, 'lab end');
  if (E > 0) o += `<circle cx="${X(E)}" cy="${Y(E)}" r="6.5" fill="#fff" stroke="#b91c1c" stroke-width="3"/>` + text(X(E) + (tight ? -12 : 10), Y(E) + (tight ? -6 : 26), `Hòa vốn ${fmt(E)}`, `lab halo ${tight ? 'end' : ''}`, 'style="fill:#b91c1c"');
  o += text(l + (w - l - r) / 2, h - 3, 'Doanh thu cả năm (tỷ đồng)', 'ax mid');
  return svg(w, h, `Đường doanh thu cắt đường tổng chi phí ở ${fmt(E)} tỷ`, o);
}

// ---------- Charts drawn like the reference product ----------
const P = (x) => `${x.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
/** One line with a soft fill, a dashed goal and a figure on every point. */
export function trend(w, labels, values, { goal, label, color = '#4f46e5', dot = color, h = 300, show = P }) {
  const has = values.filter((v) => v !== null); if (!has.length) return '';
  const lo = Math.min(...has, goal ?? Infinity), hi = Math.max(...has, goal ?? -Infinity), step = niceStep(Math.max(hi - lo, 1) / 2, ROUND), min = Math.floor((lo - step * 0.4) / step) * step, max = Math.ceil((hi + step * 0.6) / step) * step;
  const l = 44, r = 26, t = 22, b = 44, X = (i) => l + ((w - l - r) * i) / Math.max(1, labels.length - 1), Y = (v) => t + (h - t - b) * (1 - (v - min) / (max - min));
  let o = `<defs><linearGradient id="tint" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".25"/><stop offset="1" stop-color="${color}" stop-opacity=".02"/></linearGradient></defs>`;
  for (let i = 1; i < labels.length - 1; i += 2) o += `<rect x="${X(i)}" y="${t}" width="${X(1) - X(0)}" height="${h - t - b}" fill="#f7fafc"/>`;
  for (let v = min; v <= max + step / 9; v += step) o += `<path d="M${l} ${Y(v)}H${w - r}" class="grid"/>` + text(l - 6, Y(v) + 3, show(v), 'ax end');
  const runs = [[]]; values.forEach((v, i) => (v === null ? runs.push([]) : runs.at(-1).push([X(i), Y(v), v])));
  for (const run of runs.filter((x) => x.length)) o += `<path d="${line(run)}L${run.at(-1)[0]} ${Y(min)}L${run[0][0]} ${Y(min)}Z" fill="url(#tint)"/><path d="${line(run)}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round"/>` + run.map(([x, y, v]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="#fff" stroke="${dot}" stroke-width="2.2"/>${w < 480 ? '' : text(x, y - 11, show(v), 'pt mid')}`).join('');
  if (goal !== undefined) o += `<path d="M${l} ${Y(goal)}H${w - r}" stroke="${color}" stroke-width="1.2" stroke-dasharray="4 3"/>` + text(w - r, Y(goal) - 5, `Mục tiêu ${show(goal)}`, 'pt end', `style="fill:${color}"`);
  labels.forEach((s, i) => { if (w > 420 || i % 2 === 0) o += text(X(i), h - b + 20, s, 'ax mid'); });
  return svg(w, h, label, o + text(l + (w - l - r) / 2, h - 5, 'Tháng', 'ax mid'));
}
/** Ring with a total in the middle and its list beside it. parts: [name, value, colour] */
export function ring(parts, total, unit, label, show = (v) => fmt(v, 0)) {
  const all = parts.reduce((s, p) => s + Math.max(0, p[1]), 0) || 1, len = 2 * Math.PI * 53; let at = 0;
  const arcs = parts.filter((p) => p[1] > 0).map(([name, v, color]) => { const part = (v / all) * len, s = `<circle cx="66" cy="66" r="53" fill="none" stroke="${color}" stroke-width="25" stroke-dasharray="${part} ${len - part}" stroke-dashoffset="${-at}" transform="rotate(-90 66 66)"><title>${safe(name)}: ${show(v)}</title></circle>`; at += part; return s; }).join('');
  return `<div class="ring">${svg(132, 132, label, `${arcs}<text x="66" y="68" class="ring-n mid"${String(total).length > 5 ? ' style="font-size:15px"' : ''}>${total}</text><text x="66" y="83" class="ax mid">${safe(unit)}</text>`)}<ul>${parts.map(([name, v, color]) => `<li><i style="background:${color}"></i><span>${safe(name)}</span><b>${show(v)}</b><small>· ${fmt((v / all) * 100, 0)}%</small></li>`).join('')}</ul></div>`;
}
/** Dot for each row, joined to the 100% goal. rows: [name, value, colour, note] */
export function lolli(w, rows, label, goal = 100) {
  const v = rows.map((r) => r[1]), step = niceStep(Math.max(8, Math.max(...v, goal) - Math.min(...v, goal)) / 4, [1, 2, 4, 5, 10]), min = Math.floor((Math.min(...v, goal) - step * 0.7) / step) * step, max = Math.ceil((Math.max(...v, goal) + step * 0.7) / step) * step;
  const l = Math.min(170, w * 0.36), r = 30, t = 26, rh = 34, h = t + rh * rows.length + 26, X = (x) => l + ((w - l - r) * (x - min)) / (max - min);
  let o = rows.map((_, i) => `<rect x="${l}" y="${t + i * rh}" width="${w - l - r}" height="${rh}" fill="${i % 2 ? '#f5f8fb' : '#fbfcfd'}"/>`).join('');
  for (let x = min + step; x < max; x += step) o += `<path d="M${X(x)} ${t}V${h - 26}" class="grid"/>` + text(X(x), h - 10, P(x), 'ax mid');
  o += `<path d="M${X(goal)} ${t}V${h - 26}" stroke="#4f46e5" stroke-width="1.3" stroke-dasharray="4 3"/>` + text(X(goal), t - 8, `Mục tiêu ${goal}%`, 'pt mid', 'style="fill:#4f46e5"');
  rows.forEach(([name, x, color, note], i) => { const y = t + rh * (i + 0.5), left = x < goal; o += text(l - 10, y + (note ? 0 : 4), name, 'row end') + (note ? text(l - 10, y + 12, note, 'ax end') : '') + `<path d="M${X(x)} ${y}H${X(goal)}" stroke="${color}" stroke-width="2.6" opacity=".55"/><circle cx="${X(x)}" cy="${y}" r="6" fill="${color}"/>` + text(X(x) + (left ? -11 : 11), y + 4, P(x), `val halo ${left ? 'end' : ''}`); });
  return svg(w, h, label, o);
}

/** Month-end cash: red shade where a stretch touches a month below zero or below the limit, and coloured dots on those months. */
export function runway(w, labels, values, { limit, limitName, zeroName, label, show, h = 262 }) {
  const got = values.map((v, i) => [i, v]).filter((p) => p[1] !== null), v = got.map((p) => p[1]), min = Math.min(0, ...v), max = Math.max(limit, ...v), l = 62, r = 26, t = 16, b = 30;
  const X = (i) => l + ((w - l - r) * i) / (labels.length - 1), Y = (x) => t + (h - t - b) * (1 - (x - min) / (max - min || 1)), short = (x) => x < limit;
  let o = '';
  for (let k = 0; k <= 5; k++) { const x = min + ((max - min) * k) / 5; o += `<path d="M${l} ${Y(x)}H${w - r}" class="grid"/>` + text(l - 8, Y(x) + 4, show(x), 'ax end'); }
  got.forEach(([i, x], k) => { const n = got[k + 1]; if (n && (short(x) || short(n[1]))) o += `<path d="M${X(i)} ${Y(x)}L${X(n[0])} ${Y(n[1])}V${Y(min)}H${X(i)}Z" fill="#dc2626" opacity=".12"/>`; });
  o += `<path d="M${l} ${Y(0)}H${w - r}" stroke="#94a3b8" stroke-width="1.2"/>` + text(w - r, Y(0) - 5, zeroName, 'ax end halo') + `<path d="M${l} ${Y(limit)}H${w - r}" stroke="#d97706" stroke-width="1.3" stroke-dasharray="4 3"/>` + text(w - r, Y(limit) - 5, limitName, 'ax end halo', 'style="fill:#b45309"');
  if (got.length) o += `<path d="${line(got.map(([i, x]) => [X(i), Y(x)]))}" fill="none" stroke="#4f46e5" stroke-width="2"/>` + got.map(([i, x]) => `<circle cx="${X(i)}" cy="${Y(x)}" r="3.4" fill="${x < 0 ? '#dc2626' : short(x) ? '#d97706' : '#4f46e5'}"><title>${labels[i]}: ${show(x)}</title></circle>`).join('');
  labels.forEach((s, i) => { if (w > 420 || i % 2) o += text(X(i), h - 8, s, 'ax mid'); });
  return svg(w, h, label, o);
}
/** From a first total to a last one, with a note under every name. steps: [name, value, note] */
export function bridge(w, steps, { label, show, axis, h = 330 }) {
  const l = w < 480 ? 44 : 70, r = 8, t = 28, b = w < 480 ? 34 : 50, slot = (w - l - r) / steps.length, bw = Math.min(66, slot * 0.6), end = steps.length - 1; let run = 0;
  const box = steps.map(([, v], i) => { const from = i === 0 || i === end ? 0 : run; run = from + v; return [from, run]; }), hi = Math.max(0, ...box.flat()), lo = Math.min(0, ...box.flat()), pad = (hi - lo || 1) * (lo < 0 ? 0.1 : 0);
  const Y = (v) => t + (h - t - b) * (1 - (v - lo + pad) / (hi - lo + pad || 1)), X = (i) => l + slot * (i + 0.5); let o = '';
  for (let k = 0; k <= 4; k++) { const v = lo + ((hi - lo) * k) / 4; o += `<path d="M${l} ${Y(v)}H${w - r}" class="grid"/>` + text(l - 8, Y(v) + 4, axis(v), 'ax end'); }
  o += `<path d="M${l} ${Y(0)}H${w - r}" stroke="#94a3b8" stroke-width="1.4"/>`;
  steps.forEach(([name, v, note], i) => {
    const [a, c] = box[i], color = i === 0 ? '#4f46e5' : i === end ? '#0891b2' : v < 0 ? '#ef4444' : '#10b981', down = v < 0, top = Y(Math.max(a, c)), tall = Math.max(3, Math.abs(Y(a) - Y(c)));
    if (i) o += `<path d="M${X(i - 1) + bw / 2} ${Y(box[i - 1][1])}H${X(i) - bw / 2}" stroke="#cbd5e1" stroke-dasharray="3 3"/>`;
    o += `<rect class="bar" style="--i:${i}" x="${X(i) - bw / 2}" y="${top}" width="${bw}" height="${tall}" rx="3" fill="${color}"><title>${safe(name)}: ${show(v)}</title></rect>` + text(X(i), down ? top + tall + 13 : top - 7, (i && i < end && v > 0 ? '+' : '') + show(v), 'val mid halo', `style="fill:${color}"`);
    o += text(X(i), h - (w < 480 ? (i % 2 ? 4 : 18) : 24), name, 'ax mid strong') + (w < 620 ? '' : text(X(i), h - 9, note, 'ax mid'));
  });
  return svg(w, h, label, o);
}
/** A few month-end figures with a dashed goal ("MT"). */
export function goalLine(w, labels, values, { goal = null, label, unit = '', h = 176 }) {
  const has = values.filter((v) => v !== null); if (!has.length) return '';
  const lo = Math.min(...has, goal ?? Infinity), hi = Math.max(...has, goal ?? -Infinity), gap = (hi - lo) * 0.14 || Math.max(1, Math.abs(hi) * 0.1), min = lo - gap, max = hi + gap, l = 52, r = 34, t = 14, b = 28;
  const X = (i) => (labels.length < 2 ? (l + w - r) / 2 : l + ((w - l - r) * i) / (labels.length - 1)), Y = (v) => t + (h - t - b) * (1 - (v - min) / (max - min)), d = max - min < 8 ? 1 : 0; let o = '';
  for (const v of [min, (min + max) / 2, max]) o += `<path d="M${l} ${Y(v)}H${w - r}" class="grid"/>` + text(l - 6, Y(v) + 4, fmt(v, d), 'ax end');
  if (goal !== null) o += `<path d="M${l} ${Y(goal)}H${w - r}" stroke="#d49a2c" stroke-width="1.3" stroke-dasharray="4 3"/>` + text(w - r, Y(goal) - 5, `MT ${fmt(goal, goal % 1 ? 1 : 0)}`, 'ax end', 'style="fill:#a16207"');
  const pts = values.flatMap((v, i) => (v === null ? [] : [[X(i), Y(v), v, i]]));
  o += `<path d="${line(pts)}" fill="none" stroke="#0f8f80" stroke-width="2"/>` + pts.map(([x, y, v, i]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#0f8f80"><title>${labels[i]}: ${fmt(v)} ${unit}</title></circle>`).join('') + labels.map((s, i) => text(X(i), h - 6, s, 'ax mid')).join('');
  return svg(w, h, label, o);
}
