// Files a report can become. No libraries: an .xlsx is a zip of small XML files, written here without compression.
const enc = new TextEncoder(), xml = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc32 = (b) => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text), crc = crc32(d);
    const head = (sig, extra) => { const b = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let p = 0; const w = (v, s) => { if (s === 2) b.setUint16(p, v, true); else b.setUint32(p, v, true); p += s; }; w(sig, 4); if (extra) w(20, 2); w(20, 2); w(0x800, 2); w(0, 2); w(0, 2); w(0x21, 2); w(crc, 4); w(d.length, 4); w(d.length, 4); w(n.length, 2); w(0, 2); if (extra) { w(0, 2); w(0, 2); w(0, 2); w(0, 4); w(at, 4); } return new Uint8Array(b.buffer); };
    dir.push(head(0x02014b50, true), n);
    const local = head(0x04034b50); parts.push(local, n, d); at += local.length + n.length + d.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...dir, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const column = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
/** tables: [{ name, head, rows, strong }]; a cell is a number, text, null or { p: share }. */
export function xlsx(tables) {
  const used = new Set(), names = tables.map((t) => { const base = t.name.replace(/[[\]:*?/\\']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 27) || 'Bảng'; let n = base; for (let i = 2; used.has(n.toLowerCase()); i++) n = `${base} ${i}`; used.add(n.toLowerCase()); return n; });
  const cell = (v, r, c, b) => { const at = `r="${column(c)}${r}"`; if (v === null || v === undefined || v === '') return ''; if (typeof v === 'number') return `<c ${at} s="${(Number.isInteger(v) ? 6 : 2) + (b ? 1 : 0)}"><v>${v}</v></c>`; if (typeof v === 'object') return `<c ${at} s="${b ? 5 : 4}"><v>${v.p}</v></c>`; return `<c ${at} t="inlineStr" s="${b ? 1 : 0}"><is><t xml:space="preserve">${xml(v)}</t></is></c>`; };
  const sheet = (t) => `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="38" customWidth="1"/><col min="2" max="${Math.max(2, t.head.length)}" width="15" customWidth="1"/></cols><sheetData>${[t.head, ...t.rows].map((row, r) => `<row r="${r + 1}">${row.map((v, c) => cell(v, r + 1, c, r === 0 || t.strong?.includes(r - 1))).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006';
  return zip([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${tables.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets>${names.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${PKG}/relationships">${tables.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${tables.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0%"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="8"><xf fontId="0"/><xf fontId="1" applyFont="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="4" fontId="1" applyFont="1" applyNumberFormat="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" applyFont="1" applyNumberFormat="1"/><xf numFmtId="3" applyNumberFormat="1"/><xf numFmtId="3" fontId="1" applyFont="1" applyNumberFormat="1"/></cellXfs></styleSheet>'],
    ...tables.map((t, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(t)]),
  ]);
}
/** Semicolons and decimal commas, the way Excel opens a CSV on a Vietnamese computer. A leading quote mark stops text being run as a formula. */
export function csv(tables) {
  const num = (v) => String(Number(v.toFixed(6))).replace('.', ','), text = (s) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  const one = (v) => (v === null || v === undefined ? '' : typeof v === 'number' ? num(v) : typeof v === 'object' ? `${num(v.p * 100)}%` : text(v));
  return new Blob(['\ufeff' + tables.map((t) => [text(t.name), t.head.map(one).join(';'), ...t.rows.map((r) => r.map(one).join(';'))].join('\r\n')).join('\r\n\r\n')], { type: 'text/csv;charset=utf-8' });
}
const b64 = (buf) => { let s = ''; for (const x of new Uint8Array(buf)) s += String.fromCharCode(x); return btoa(s); };
/** One file that opens without the app. With a password the content is encrypted (AES-256) and the page asks for it. */
export async function html(name, body, css, password, script = '') {
  const page = (inside, extra = '', title = name) => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${xml(title)}</title>${extra}</head><body>${inside}</body></html>`;
  const doc = page(`<main class="alone">${body}</main>${script && `<script>${script.replace(/<\//g, '<\\/')}</script>`}`, `<style>${css.replace(/<\//g, '<\\/')}</style>`);
  if (!password) return new Blob([doc], { type: 'text/html' });
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), rounds = 600000;
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: rounds, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(doc));
  const open = `const D=${JSON.stringify({ s: b64(salt), i: b64(iv), d: b64(data) })},U=(x)=>Uint8Array.from(atob(x),(c)=>c.charCodeAt(0));document.querySelector('form').onsubmit=async(e)=>{e.preventDefault();const o=document.querySelector('output');o.textContent='Đang mở…';try{const b=await crypto.subtle.importKey('raw',new TextEncoder().encode(document.querySelector('input').value),'PBKDF2',false,['deriveKey']),k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:U(D.s),iterations:${rounds},hash:'SHA-256'},b,{name:'AES-GCM',length:256},false,['decrypt']),t=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:U(D.i)},k,U(D.d)));document.open();document.write(t);document.close()}catch{o.textContent='Mật khẩu chưa đúng. Hãy thử lại.'}}`;
  return new Blob([page(`<form><h1>Báo cáo có mật khẩu</h1><label>Mật khẩu<input type="password" autofocus required></label><button>Mở báo cáo</button><output aria-live="polite"></output></form><script>${open}</script>`, '<style>body{font:16px/1.5 system-ui,sans-serif;background:#eef3f8;color:#0b1b3b;display:grid;place-items:center;min-height:100vh;margin:0}form{background:#fff;padding:28px;border-radius:14px;display:grid;gap:14px;width:min(340px,86vw)}h1{font-size:20px;margin:0}input{display:block;width:100%;box-sizing:border-box;font:inherit;padding:9px;margin-top:4px;border:1px solid #94a3b8;border-radius:8px}button{font:inherit;font-weight:700;padding:10px;border:0;border-radius:8px;background:#4f46e5;color:#fff}</style>', 'Báo cáo có mật khẩu')], { type: 'text/html' });
}

/** First sheet of an .xlsx, or a .csv, as rows of text and numbers. */
export async function readSheet(file) {
  if (file.size > 5e6) throw Object.assign(new Error(), { friendly: 'Tệp lớn hơn 5 MB. Hãy tách nhỏ rồi thử lại.' });
  const buf = await file.arrayBuffer(), b = new DataView(buf);
  if (buf.byteLength < 4 || b.getUint32(0, true) !== 0x04034b50) return readCsv(new TextDecoder().decode(buf));
  let end = buf.byteLength - 22; while (end >= 0 && b.getUint32(end, true) !== 0x06054b50) end--;
  const files = {};
  for (let i = 0, p = b.getUint32(end + 16, true); i < b.getUint16(end + 10, true); i++) {
    const n = b.getUint16(p + 28, true), at = b.getUint32(p + 42, true), from = at + 30 + b.getUint16(at + 26, true) + b.getUint16(at + 28, true);
    files[new TextDecoder().decode(new Uint8Array(buf, p + 46, n))] = [b.getUint16(p + 10, true), new Uint8Array(buf, from, b.getUint32(p + 20, true)), b.getUint32(p + 24, true)];
    p += 46 + n + b.getUint16(p + 30, true) + b.getUint16(p + 32, true);
  }
  const doc = async (name) => { const f = files[name]; if (!f) return null; if (f[2] > 5e7) throw new Error('too big'); const t = f[0] ? await new Response(new Blob([f[1]]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(f[1]); return new DOMParser().parseFromString(t, 'application/xml'); };
  const words = [...((await doc('xl/sharedStrings.xml'))?.getElementsByTagName('si') ?? [])].map((s) => [...s.getElementsByTagName('t')].map((t) => t.textContent).join(''));
  const sheet = await doc(Object.keys(files).filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort()[0]);
  return [...sheet.getElementsByTagName('row')].map((r) => { const out = []; for (const c of r.getElementsByTagName('c')) { const ref = (c.getAttribute('r') ?? '').replace(/\d/g, ''), i = ref ? [...ref].reduce((s, x) => s * 26 + x.charCodeAt(0) - 64, 0) - 1 : out.length; if (i > 200) break; const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]?.textContent ?? ''; out[i] = t === 's' ? words[v] ?? '' : t === 'inlineStr' ? [...c.getElementsByTagName('t')].map((x) => x.textContent).join('') : t === 'str' ? v : v === '' ? '' : Number(v); } return Array.from(out, (x) => x ?? ''); });
}
export function readCsv(text) {
  const s = text.replace(/^\ufeff/, ''), cut = (s.split('\n')[0].match(/;/g)?.length ?? 0) >= (s.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',', rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (quoted) { if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; } else if (c === '"') quoted = true; else if (c === cut) { rows.at(-1).push(cell); cell = ''; } else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); } else cell += c; }
  rows.at(-1).push(cell);
  return rows.filter((r) => r.some((c) => c !== ''));
}
