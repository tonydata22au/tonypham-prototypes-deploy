import { fmt, MONTHS, safe } from './charts.js';

export const pct = (x, d = 1) => `${fmt(x * 100, d)}%`;
export const signed = (x, d = 1) => (x > 0 ? '+' : '') + fmt(x, d);
export const delta = (x, unit = '%', d = 1) => `${x < 0 ? '▼' : '▲'} ${signed(x, d)}${unit}`;
export const tone = (x) => (x < 0 ? 'bad' : 'good');
export const list = (idx) => idx.map((i) => MONTHS[i]).join(' · ');
export const card = (body, cls = '', style = '') => `<section class="card ${cls}" style="${style}">${body}</section>`;
export const title = (h, sub = '', right = '') => `<div class="card-head"><div><h3>${h}</h3>${sub ? `<p>${sub}</p>` : ''}</div>${right}</div>`;
export const legend = (items) => `<ul class="legend">${items.map(([c, t, shape]) => `<li><i class="${shape || 'box'}" style="--c:${c}"></i>${t}</li>`).join('')}</ul>`;
export const callout = (icon, big, small, kind = '') => `<div class="callout ${kind}"><span>${icon}</span><div><b>${big}</b><small>${small}</small></div></div>`;
export const stat = (label, value, a, b, color, cls = '') => card(`<h3 class="label">${label}</h3><strong class="num" style="color:${color}">${value}</strong><p class="${cls}">${a}</p>${b ? `<small>${b}</small>` : ''}`, 'stat', `--c:${color}`);
export const table = (head, rows, foot, cls = '') => `<div class="scroll ${cls}" tabindex="0" role="region" aria-label="Bảng số liệu"><table><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody>${foot ? `<tfoot><tr>${foot.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr></tfoot>` : ''}</table></div>`;
export const field = (key, value, label, off, d = 1) => `<input class="cell" type="text" inputmode="decimal" data-k="${key}" value="${value === null ? '' : fmt(value, Math.round(value * 100) % 10 ? 2 : value % 1 ? 1 : d)}" placeholder="Nhập" aria-label="${label}" ${off ? 'disabled' : ''}>`;
export const badge = (r) => (r === null ? '<span class="pill">Chưa nhập</span>' : `<span class="pill ${r >= 1 ? 'ok' : r >= 0.8 ? 'warn' : 'bad'}">${pct(r, 0)}</span>`);
export const quarters = (a) => [0, 1, 2, 3].map((q) => a.slice(q * 3, q * 3 + 3));
export const sum = (a) => a.reduce((x, y) => x + y, 0);

export const chips = (label, items, note = '') => `<div class="chips" role="group" aria-label="${label}"><span>${label}</span>${items.map(([key, text, on, off]) => `<button type="button" data-k="${key}" aria-pressed="${!!on}" ${off ? 'disabled' : ''}>${text}</button>`).join('')}${note && `<small>${note}</small>`}</div>`;
export const tile = (label, value, note, color, tag = '') => `<section class="card tile" style="--c:${color}"><h3 class="label">${label}</h3><strong>${value}${tag}</strong><p>${note}</p></section>`;
export const alertBox = (text, kind = 'bad') => `<p class="alert ${kind}">${text}</p>`;
/** Money given in tỷ, shown in tỷ or triệu, whichever reads better. */
export const money = (x) => (Math.abs(x) >= 0.9995 ? `${fmt(x, Math.abs(x) < 20 ? 2 : 1)} tỷ` : `${fmt(x * 1000, 0)} tr`);
/** A share of target as text; never rounds 99,8% up to a false 100%. */
export const share = (r) => (r >= 0.995 && r < 1 ? pct(Math.floor(r * 1000) / 1000) : pct(r, 0));
export const million = (x) => fmt(x * 1000, 0);
export const bar = (share, color) => `<span class="bar-line"><i style="width:${Math.min(100, Math.max(0, share * 100))}%;background:${color}"></i></span>`;
export const seg = (key, options, now) => `<span class="seg" role="group">${options.map(([v, t]) => `<button type="button" data-k="ui.${key}.${v}" aria-pressed="${String(now) === String(v)}">${t}</button>`).join('')}</span>`;
/** Department or project picker: one dark pill is on. */
export const pills = (key, options, now) => `<div class="pills" role="group">${options.map(([v, t, color, note = '']) => `<button type="button" data-k="ui.${key}.${v}" aria-pressed="${String(now) === String(v)}"><i style="background:${color}"></i>${t}${note && `<small>${note}</small>`}</button>`).join('')}</div>`;
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const btn = (key, text, cls = '', off = false) => `<button type="button" class="btn ${cls}" data-k="${key}" ${off ? 'disabled' : ''}>${text}</button>`;

// ---------- Pieces that follow the reference product ----------
export const tools = (left, right = '') => `<div class="bar-top"><div>${left}</div><div>${right}</div></div>`;
export const search = (key, now, hint) => `<input type="search" data-k="ui.${key}" value="${esc(now ?? '')}" placeholder="${hint}" aria-label="${hint.replace('…', '')}">`;
/** options: [value, text]; key is a full data-k address. */
export const drop = (key, options, now, label, off = false, cls = '') => `<select class="${cls}" data-k="${key}" aria-label="${safe(label)}" ${off ? 'disabled' : ''}>${options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(now) ? 'selected' : ''}>${safe(t)}</option>`).join('')}</select>`;
export const check = (key, on, label, off = false) => `<input type="checkbox" data-k="${key}" ${on ? 'checked' : ''} aria-label="${esc(label)}" ${off ? 'disabled' : ''}>`;
export const upload = (name, text, off = false) => `<label class="btn file ${off ? 'off' : ''}">${text}<input type="file" accept=".xlsx,.csv" data-k="in.${name}" ${off ? 'disabled' : ''}></label>`;
/** One page of rows; the page number is ui[key + 'p']. */
export function paged(rows, ui, key) {
  const per = Number(ui.per) || 50, pages = Math.max(1, Math.ceil(rows.length / per)), p = Math.min(Number(ui[`${key}p`]) || 0, pages - 1), go = (to, t, name, off) => `<button type="button" class="btn" data-k="ui.${key}p.${to}" aria-label="${name}" ${off ? 'disabled' : ''}>${t}</button>`;
  return [rows.slice(p * per, p * per + per), `<div class="pager"><span>Hiển thị ${rows.length ? p * per + 1 : 0}–${Math.min(rows.length, p * per + per)} / ${rows.length}</span><div>${drop('ui.per', [[20, '20 / trang'], [50, '50 / trang'], [100, '100 / trang'], [500, '500 / trang']], per, 'Số dòng mỗi trang')}${go(0, '«', 'Trang đầu', !p)}${go(p - 1, '‹', 'Trang trước', !p)}<b><em>${p + 1}</em> / ${pages}</b>${go(p + 1, '›', 'Trang sau', p >= pages - 1)}${go(pages - 1, '»', 'Trang cuối', p >= pages - 1)}</div></div>`, p * per];
}
/** Tile with a coloured left edge. */
export const edge = (label, value, note, color, tag = '', more = '') => `<section class="edge" style="--c:${color}"><h3>${label}</h3><strong>${value}${tag}</strong>${more}<p>${note}</p></section>`;
export const head = (h, note = '', right = '') => `<div class="card-head"><h3>${h}${note ? ` <small>${note}</small>` : ''}</h3>${right}</div>`;
export const line = (label, input, note = '') => `<label class="line">${label}${input}${note && `<small>${note}</small>`}</label>`;
export const input = (key, value, label, max = 80, hint = '') => `<input type="text" data-k="${key}" value="${esc(value ?? '')}" maxlength="${max}" placeholder="${hint}" aria-label="${label}">`;
/** rows: arrays of cells, or { cells, cls } or { span } for a full-width row. left: indexes of text columns. */
export const grid = (heads, rows, cls = '', left = []) => `<div class="scroll plain ${cls}" tabindex="0" role="region" aria-label="Bảng số liệu"><table><thead><tr>${heads.map((h, i) => `<th scope="col" class="${left.includes(i) ? 'l' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => (r.span !== undefined ? `<tr class="span ${r.cls ?? ''}"><td colspan="${heads.length}">${r.span}</td></tr>` : `<tr class="${r.cls ?? ''}">${(r.cells ?? r).map((c, i) => `<td class="${left.includes(i) ? 'l' : ''}">${c}</td>`).join('')}</tr>`)).join('')}</tbody></table></div>`;
