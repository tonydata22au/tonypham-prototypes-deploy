// The owner's own list of P&L lines: add, rename, move, hide, merge, delete and split again. model.js puts the list to work.
import { LINES, GROUPS, SUBS, setLines, lineName, isBase, homeOf, compute, editMany } from './model.js';
import { sum, esc, btn, drop, line, input } from './ui.js';
import { ALL, LABEL_COLOR, dong } from './common.js';

/** Where a line can stand on the sheet: the groups, with operating costs in two parts. */
export const PLACES = { rev: GROUPS.rev, cogs: GROUPS.cogs, sell: SUBS.sell[0], run: SUBS.run[0], fi: GROUPS.fi, fc: GROUPS.fc, oi: GROUPS.oi, oe: GROUPS.oe };
export const groupAt = (place) => (SUBS[place] ? 'opex' : place), MOST = 60;
const low = (s) => lineName(s).toLowerCase(), find = (id) => LINES.find((l) => l.id === id), placeOf = (l) => (l.group === 'opex' ? (SUBS.sell[1].includes(l.id) ? 'sell' : 'run') : l.group);
const taken = (name, place, but) => LINES.some((l) => l.id !== but && l.group === groupAt(place) && low(l.name) === low(name));
/** A copy of the list with new lines { name, place, label }, and their ids in the same order. */
export function withLines(cat, items) {
  const next = structuredClone(cat); let n = Math.max(cat.n ?? 0, ...cat.add.map((l) => Number(l.id.slice(1))));
  const ids = items.map(({ name, place, label }) => { const id = `u${(n += 1)}`; next.add.push({ id, name: lineName(name), group: groupAt(place), label: LABEL_COLOR[label] ? label : 'Chung (Global)' }); if (SUBS[place]) next.sub[id] = place; return id; });
  next.n = n; return { cat: next, ids };
}
/** True when no plan and no actual result holds a number in this line. */
const empty = (id, state) => !isBase(id) && ![state, ...state.plans].some((p) => compute(p).rows[id]?.some(Boolean)) && !state.real[id]?.some(Boolean);
/** Lines whose numbers may take over those of `l`. The same group keeps every total. The same kind (follows revenue or not, depreciation or not) keeps break-even and the balance sheet. */
const mates = (l, x) => LINES.filter((o) => o.group === l.group && o.id !== l.id && (l.group === 'rev' || o.vary === l.vary) && (x.bs?.v ?? []).every((v) => { const has = (id) => v.wear.ids.some((q) => homeOf(q) === id); return has(o.id) === has(l.id); }));
/** The name of a formula that uses both lines. After a merge it would count the same numbers twice. */
function clash(x, a, b, state) {
  const both = (ids) => { const at = ids.map((id) => homeOf(id)); return at.includes(a) && at.includes(b); };
  return x.pl.rows.find((r) => both([...r.parts.map(([k]) => k), ...(r.tok ?? []), r.den]))?.name ?? (state.kpis ?? []).find((k) => both([...(k.f || '').matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((t) => t[1])))?.name;
}
/** Change the list, then set lines again in every plan so that their numbers stay what `want(plan rows before, rows after)` says. */
function keepNumbers(x, state, change, want) {
  const all = [state, ...state.plans], was = all.map((p) => compute(p).rows); change(); setLines(x.pl.cat);
  all.forEach((p, i) => { const now = compute(p).rows, set = Object.fromEntries(Object.entries(want(was[i], now)).filter(([id, v]) => v.some((n, k) => Math.abs(n - now[id][k]) > 1e-12))); if (Object.keys(set).length) Object.assign(p, editMany(p, set)); });
}
const home = (ui) => (ui.dlg?.back ? { kind: 'plcats' } : null);

export const OPEN = {
  plline: (x, a, ui) => { const back = ui.dlg?.kind === 'plcats', l = find(a); return l ? { id: a, name: l.name, place: placeOf(l), label: l.label, to: '', back } : { id: '', name: '', place: PLACES[a?.slice(4)] ? a.slice(4) : 'sell', label: 'Chung (Global)', back }; },
};
export const DIALOGS = {
  plline: (d, m, st) => {
    const l = find(d.id), cat = st.x.pl.cat, held = Object.values(cat.into).includes(d.id), sent = st.x.sup?.sent?.line === d.id;
    const free = !l ? Object.keys(PLACES) : l.group === 'rev' ? ['rev'] : l.own && !held ? Object.keys(PLACES).filter((k) => k !== 'rev') : l.group === 'opex' ? ['sell', 'run'] : [placeOf(l)];
    const to = l ? mates(l, st.x) : [], none = l && empty(d.id, st);
    return { h: l ? `Danh mục: ${esc(l.name)}` : 'Thêm dòng vào P&L', body: `${line('Tên danh mục', input('f.name', d.name, 'Tên danh mục', 60, 'VD: Bán lẻ tại cửa hàng'))}
      ${line('Nhóm', drop('f.place', free.map((k) => [k, PLACES[k]]), d.place, 'Nhóm', free.length < 2), free.length < 2 ? (l?.group === 'rev' ? 'Dòng doanh thu chỉ nằm trong nhóm Doanh thu.' : 'Dòng này không chuyển nhóm được.') : '')}${line('Nhãn', drop('f.label', Object.keys(LABEL_COLOR).map((k) => [k, k]), d.label, 'Nhãn'))}
      ${l ? `<div class="ln-more"><p><b>Ẩn khỏi bảng</b><small>Số của dòng vẫn được tính vào tổng nhóm.</small>${btn(`do.lnhide.${d.id}`, '🙈 Ẩn dòng')}</p>
      <p><b>Gộp hoặc xóa</b><small>${none ? 'Dòng này chưa có số ở kế hoạch hay thực đạt nào nên xóa được ngay.' : `Dòng đang có số (kế hoạch năm: ${dong(sum(m.rows[d.id]))}). Số ở mọi kế hoạch và thực đạt sẽ cộng vào dòng nhận, tổng nhóm không đổi. Tách lại được ở Quản lý danh mục.`}</small>${sent ? '<small class="warn-text">Dòng này đang nhận Dự báo bán. Hãy gỡ dự báo ở Bán & Cung ứng trước.</small>' : `${to.length ? drop('f.to', [['', '— Chọn dòng nhận số —'], ...to.map((o) => [o.id, o.name])], d.to, 'Dòng nhận số') : '<small>Không có dòng cùng loại để nhận số. Có thể ẩn dòng này.</small>'}${btn('do.lnmerge', '⤵ Gộp', '', !d.to)}${btn('do.lndel', none ? '🗑 Xóa dòng' : '🗑 Xóa, chuyển số', 'danger', !none && !d.to)}`}</p></div>` : '<p class="fine">Dòng mới bắt đầu từ 0. Gõ số từng tháng ngay trên bảng, hoặc dùng ⚙️ để điền nhanh cả năm.</p>'}`, foot: `${btn('dlg.close', 'Hủy')}${btn('do.lnsave', l ? 'Lưu' : '＋ Thêm dòng', 'main')}` };
  },
  plcats: (d, m, st) => {
    const cat = st.x.pl.cat, off = st.locked, was = (id) => cat.name[id] ?? cat.add.find((l) => l.id === id)?.name ?? BASE_NAME[id], merged = Object.entries(cat.into);
    return { wide: true, h: '⚙ Quản lý danh mục', body: `<p class="fine">Đổi tên, chuyển nhóm, ẩn, gộp hoặc xóa từng dòng của bảng P&L. Mọi màn đọc P&L sẽ đổi theo.</p>${Object.entries(PLACES).map(([k, n]) => { const ls = LINES.filter((l) => placeOf(l) === k); return `<section class="ln-group"><h4>${n} <small>${ls.length} dòng</small>${btn(`dlg.plline.new:${k}`, '＋ Thêm dòng', 'tiny', off)}</h4>${ls.map((l) => `<p><b>${l.name}</b>${l.own ? '<span class="pill">Tự thêm</span>' : ''}${cat.hide.includes(l.id) ? '<span class="pill warn">Đang ẩn</span>' : ''}<small>${l.label}</small><span>${dong(sum(m.rows[l.id]))}</span>${cat.hide.includes(l.id) ? btn(`do.lnshow.${l.id}`, 'Hiện lại', 'tiny', off) : ''}${btn(`dlg.plline.${l.id}`, '⋯ Sửa', 'tiny', off)}</p>`).join('')}</section>`; }).join('')}
      ${merged.length ? `<section class="ln-group"><h4>Đã gộp hoặc xóa <small>${merged.length} dòng</small></h4>${merged.map(([a, b]) => `<p><b>${was(a)}</b><small>→ ${find(b)?.name ?? ''}</small>${btn(`do.lnsplit.${a}`, 'Tách lại', 'tiny', off)}</p>`).join('')}<p class="fine">Tách lại trả số kế hoạch về dòng cũ. Số thực đạt đã gộp vẫn nằm ở dòng nhận.</p></section>` : ''}`, foot: btn('dlg.close', 'Xong', 'main') };
  },
};
const BASE_NAME = Object.fromEntries(LINES.map((l) => [l.id, l.name]));
/** Formulas that named line `a` now name `b`, or drop it when there is no `b`. */
const rename = (x, a, b) => { for (const r of x.pl.rows) { r.parts = r.parts.flatMap(([k, s]) => (k !== a ? [[k, s]] : b ? [[b, s]] : [])); if (r.tok) r.tok = r.tok.map((t) => (t === a ? b || 0 : t)); if (r.den === a) r.den = b; } delete x.pl.pct[a]; };
function merge(x, a, b, state) {
  const cat = x.pl.cat, was = state.real[a] ?? [], into = state.real[b] ?? Array(12).fill(null);
  state.real[b] = ALL.map((i) => ((was[i] ?? null) === null ? into[i] : (into[i] ?? 0) + was[i])); delete state.real[a];
  for (const k of Object.keys(cat.into)) if (cat.into[k] === a) cat.into[k] = b;
  keepNumbers(x, state, () => { cat.into[a] = b; }, (was) => ({ [b]: was[b].map((v, i) => v + was[a][i]) }));
  cat.hide = cat.hide.filter((id) => id !== a && id !== b); rename(x, a, b);
}
export const ACTIONS = {
  lnsave(x, _, { ui, state }) {
    const d = ui.dlg, cat = x.pl.cat, name = lineName(d.name);
    if (!name) { d.err = 'Hãy đặt tên cho danh mục.'; return; }
    if (taken(name, d.place, d.id)) { d.err = 'Nhóm này đã có danh mục cùng tên.'; return; }
    if (!d.id) {
      if (cat.add.length >= MOST) { d.err = `Tối đa ${MOST} dòng tự thêm.`; return; }
      const { cat: next, ids } = withLines(cat, [{ name, place: d.place, label: d.label }]); x.pl.cat = next; state.real[ids[0]] = Array(12).fill(null);
    } else {
      cat.name[d.id] = name; cat.label[d.id] = d.label;
      const own = cat.add.find((l) => l.id === d.id); if (own) own.group = groupAt(d.place); if (SUBS[d.place]) cat.sub[d.id] = d.place; else delete cat.sub[d.id];
    }
    setLines(x.pl.cat); if (d.place === 'oe') ui.oe = '1'; ui.dlg = home(ui); return `Đã ${d.id ? 'lưu' : 'thêm'} danh mục “${name}”.`;
  },
  lnhide(x, id, { ui }) { const c = x.pl.cat; if (!c.hide.includes(id)) c.hide.push(id); ui.dlg = home(ui); return 'Đã ẩn dòng. Số của dòng vẫn được tính vào tổng.'; },
  lnshow(x, ids) { const l = ids.split(','); x.pl.cat.hide = x.pl.cat.hide.filter((id) => !l.includes(id)); return 'Đã hiện lại.'; },
  lnmerge(x, _, { ui, state }) { const d = ui.dlg, a = find(d.id), b = find(d.to); if (!a || !mates(a, x).includes(b) || x.sup?.sent?.line === d.id) return; const [n, t] = [a.name, b.name], twice = clash(x, a.id, b.id, state);
    if (twice !== undefined) { d.err = `Công thức “${twice || 'chưa đặt tên'}” dùng cả hai dòng nên sẽ tính hai lần. Hãy sửa công thức đó trước khi gộp.`; return; }
    merge(x, d.id, d.to, state); ui.dlg = home(ui); return `Đã gộp “${n}” vào “${t}”. Tổng nhóm không đổi.`; },
  lndel(x, _, ctx) {
    const { ui, state } = ctx, d = ui.dlg, l = find(d.id); if (!l) return;
    if (!empty(d.id, state)) return ACTIONS.lnmerge(x, _, ctx)?.replace('Đã gộp', 'Đã xóa').replace(' vào ', ', số chuyển vào ');
    const name = l.name, c = x.pl.cat, into = Object.keys(c.into).filter((k) => c.into[k] === d.id);
    if (into.length) { d.err = 'Có dòng khác đã gộp vào đây. Hãy tách lại trước khi xóa.'; return; }
    c.add = c.add.filter((q) => q.id !== d.id); c.hide = c.hide.filter((id) => id !== d.id); for (const k of ['name', 'label', 'sub']) delete c[k][d.id];
    delete state.real[d.id]; rename(x, d.id, ''); setLines(c); ui.dlg = home(ui); return `Đã xóa danh mục “${name}”.`;
  },
  lnsplit(x, a, { state }) { const b = homeOf(a); if (b === a) return;
    keepNumbers(x, state, () => { delete x.pl.cat.into[a]; }, (was, now) => { const back = now[a].map((v, i) => Math.min(v, was[b][i])); return { [a]: back, [b]: was[b].map((v, i) => v - back[i]) }; });
    state.real[a] = (state.real[b] ?? []).map((v) => (v === null ? null : 0)); return 'Đã tách lại thành hai dòng.'; },
};
