// A password-protected PDF, made in the browser. The browser's own "Save as PDF" cannot set a password.
const enc = new TextEncoder(), mm = 96 / 25.4;
const join = (...a) => { const all = a.map((x) => (typeof x === 'string' ? enc.encode(x) : x)), out = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let at = 0; for (const x of all) { out.set(x, at); at += x.length; } return out; };
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n)), hex = (b) => `<${[...b].map((x) => x.toString(16).padStart(2, '0')).join('')}>`;
async function aes(key, iv, data, pad = true) {
  const k = await crypto.subtle.importKey('raw', key, 'AES-CBC', false, ['encrypt']), out = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, k, data));
  return pad ? out : out.slice(0, data.length); // whole blocks only: the last block is padding the browser always adds
}
/** ISO 32000-2, algorithm 2.B: the password hash of AES-256 PDFs (revision 6). */
async function hash(pass, salt, user = new Uint8Array()) {
  const sha = async (n, d) => new Uint8Array(await crypto.subtle.digest(`SHA-${n}`, d));
  let k = await sha(256, join(pass, salt, user));
  for (let i = 1; ; i++) {
    const e = await aes(k.slice(0, 16), k.slice(16, 32), join(...Array(64).fill(join(pass, k, user))), false);
    k = await sha([256, 384, 512][e.slice(0, 16).reduce((a, b) => a + b, 0) % 3], e);
    if (i >= 64 && e.at(-1) <= i - 32) return k.slice(0, 32);
  }
}
/** pages: [{ jpg, w, h, wide }], each a picture of one full A4 page. Only the password opens the file. */
export async function pdf(pages, password) {
  const pass = enc.encode(password.normalize('NFKC')).slice(0, 127), key = rnd(32), zero = new Uint8Array(16);
  const lock = async (user) => { const a = rnd(8), b = rnd(8); return [join(await hash(pass, a, user), a, b), await aes(await hash(pass, b, user), zero, key, false)]; };
  const [U, UE] = await lock(), [O, OE] = await lock(U);
  const perms = await aes(key, zero, join(new Uint8Array([252, 255, 255, 255, 255, 255, 255, 255]), 'Tadb', rnd(4)), false);
  const stream = async (dict, data) => { const iv = rnd(16), body = join(iv, await aes(key, iv, data)); return join(`<<${dict}/Length ${body.length}>>stream\n`, body, '\nendstream'); };
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}]>>`,
    `<</Filter/Standard/V 5/R 6/Length 256/P -4/U${hex(U)}/UE${hex(UE)}/O${hex(O)}/OE${hex(OE)}/Perms${hex(perms)}/CF<</StdCF<</CFM/AESV3/AuthEvent/DocOpen/Length 32>>>>/StmF/StdCF/StrF/StdCF>>`];
  for (const [i, p] of pages.entries()) {
    const n = 4 + i * 3, [w, h] = p.wide ? [841.89, 595.28] : [595.28, 841.89];
    objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Contents ${n + 1} 0 R/Resources<</XObject<</P ${n + 2} 0 R>>>>>>`,
      await stream('', enc.encode(`${w} 0 0 ${h} 0 0 cm/P Do`)),
      await stream(`/Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`, p.jpg));
  }
  const parts = [join('%PDF-2.0\n%', new Uint8Array([226, 227, 207, 211]), '\n')], at = []; let size = parts[0].length;
  objs.forEach((o, i) => { const b = join(`${i + 1} 0 obj\n`, o, '\nendobj\n'); at.push(size); size += b.length; parts.push(b); });
  const id = hex(rnd(16));
  parts.push(enc.encode(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((x) => `${String(x).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objs.length + 1}/Root 1 0 R/Encrypt 3 0 R/ID[${id}${id}]>>\nstartxref\n${size}\n%%EOF`));
  return new Blob(parts, { type: 'application/pdf' });
}
/** Where pages end. runs: [{ y, end, wide }]; cuts: allowed places; keep: [top, bottom] never split; heads: table heads repeated on the next page. */
export function cutPages(runs, { cuts, keep, heads }, room) {
  const pages = [], free = cuts.filter((c) => !keep.some(([a, b]) => c > a + 0.5 && c < b - 0.5)).sort((a, b) => a - b);
  for (const run of runs) for (let y = run.y; y < run.end - 1;) {
    const head = heads.find((h) => y >= h.bottom - 0.5 && y < h.end - 0.5), max = y + room(run.wide) - (head ? head.bottom - head.top : 0);
    const end = max >= run.end ? run.end : free.findLast((c) => c <= max && c > y + 1) ?? max;
    pages.push({ y, end, wide: run.wide, head, trim: end < run.end && !heads.some((h) => end > h.bottom - 0.5 && end < h.end + 0.5) }); y = end;
  }
  return pages;
}
/** Draw the printed report as page pictures. body is the paper's HTML; css is the app's own, with its print rules switched on. */
export async function shots(body, css) {
  const W = (wide) => Math.round((wide ? 271 : 184) * mm), H = (wide) => (wide ? 190 : 269) * mm, scale = 2.5;
  const style = `${css.replace(/@media([^{]*)\{/g, (_, q) => `@media ${q.trim() === 'print' ? 'all' : 'speech'}{`)}body{margin:0;width:${W(true)}px;background:#fff}.paper .page{width:${W(false)}px!important}.paper .page.wide{width:${W(true)}px!important}`;
  const frame = document.createElement('iframe'); frame.style.cssText = `position:fixed;left:-9999px;top:0;width:${W(true)}px;height:900px;border:0`; frame.setAttribute('aria-hidden', 'true'); document.body.append(frame);
  try {
    const doc = frame.contentDocument; doc.body.innerHTML = `<style></style><main class="alone">${body}</main>`; doc.querySelector('style').textContent = style;
    await Promise.all([...doc.images].map((i) => i.decode().catch(() => {})));
    const box = (e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; }, all = (q) => [...doc.querySelectorAll(q)], runs = [];
    for (const s of all('.page')) { const [y, end] = box(s), wide = s.classList.contains('wide'), last = runs.at(-1); if (!last || last.alone || wide || last.wide) runs.push({ y: Math.ceil(y), end, wide, alone: s.classList.contains('cover') }); else last.end = end; }
    const cuts = all('.page,.page :not(svg *,span,b,i,em,small,a,td,th)').map((e) => box(e)[0]);
    const keep = [...all('.rt tr,.rk,.rc,.rnote,.rpoint,.rstack,.rfind>div,.page p,.page li').map(box),
      ...all('.paper :is(h3,.rh)').map((e) => [box(e)[0], e.nextElementSibling ? box(e.nextElementSibling)[0] + 1 : box(e)[1]]),
      ...all('.paper .rfine').filter((e) => e.previousElementSibling).map((e) => [box(e.previousElementSibling)[1] - 1, box(e)[1]]),
      ...all('.rt thead').map((e) => [box(e)[0], box(e.parentElement.querySelector('tbody tr') ?? e)[1]])];
    const heads = all('.rt thead').map((e) => ({ top: box(e)[0], bottom: box(e)[1], end: box(e.parentElement)[1] }));
    const pages = cutPages(runs, { cuts, keep, heads }, H), tall = Math.ceil(doc.querySelector('main').getBoundingClientRect().bottom);
    const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W(true)}" height="${tall}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(doc.body)}</foreignObject></svg>`)}`;
    await img.decode();
    const out = [];
    for (const [i, p] of pages.entries()) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), w = p.wide ? 297 : 210, h = p.wide ? 210 : 297; c.width = Math.round(w * mm * scale); c.height = Math.round(h * mm * scale);
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.scale(scale, scale);
      let top = (p.wide ? 10 : 14) * mm; const put = (a, b) => { g.drawImage(img, 0, a, W(p.wide), b - a, 13 * mm, top, W(p.wide), b - a); top += b - a; };
      if (p.head) put(p.head.top, p.head.bottom); put(p.y, p.end - (p.trim ? 3 : 0)); // leaves out the border and shadow of the card on the next page
      g.fillStyle = '#64748b'; g.font = '10.67px Arial,sans-serif'; g.textAlign = 'right'; g.fillText(`${i + 1} / ${pages.length}`, (w - 13) * mm, (h - (p.wide ? 4 : 6)) * mm);
      const blob = await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/jpeg', 0.9));
      out.push({ jpg: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height, wide: p.wide });
    }
    return out;
  } finally { frame.remove(); }
}
