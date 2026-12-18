// Hand-written CSV reader for the Check data tab. Runs in the browser only: it never sends or stores the file's content.
export class CsvError extends Error {}

const MAX_BYTES = 5 * 1024 * 1024;

/** The header's delimiter: comma, semicolon or tab, whichever splits it into the most columns outside quotes. Comma wins ties. */
function detectDelimiter(src: string): string {
  const n: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };
  let q = false;
  for (const c of src) {
    if (c === '"') q = !q;
    else if (!q && (c === '\n' || c === '\r')) break;
    else if (!q && c in n) n[c]++;
  }
  return [';', '\t'].reduce((b, d) => (n[d] > n[b] ? d : b), ',');
}

/** RFC 4180 quotes, CRLF / CR / LF line ends, a leading BOM. Throws a plain CsvError for a quote that never closes. */
export function parseCsv(text: string, maxRows = 50_000): { header: string[]; rows: string[][]; truncated: boolean } {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const delim = detectDelimiter(src);
  const records: string[][] = [];
  const limit = maxRows + 2;               // header + maxRows + one extra row, to know whether the file was cut
  let row: string[] = [], field = '', quoted = false, i = 0, line = 1, quoteLine = 1;
  const endRecord = () => {
    row.push(field); field = '';
    if (row.length > 1 || row[0] !== '') records.push(row);   // a blank line is not a record
    row = [];
  };
  for (; i < src.length && records.length < limit; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') { field += c; if (c === '\n' || (c === '\r' && src[i + 1] !== '\n')) line++; }
      else if (src[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && field === '') { quoted = true; quoteLine = line; }
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && src[i + 1] === '\n') i++; line++; endRecord(); }
    else field += c;
  }
  if (quoted && i >= src.length) throw new CsvError(`A quote mark opens on line ${quoteLine} and never closes. Check the file and try again.`);
  if (records.length < limit && (field !== '' || row.length)) endRecord();
  const [header = [], ...rows] = records;
  return { header, rows: rows.slice(0, maxRows), truncated: rows.length > maxRows };
}

/** Reads a chosen file as text. Rejects with a plain message over 5 MB or when the browser cannot read it. */
export async function readFileForCheck(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new CsvError('This file is over 5 MB, which is too big to check here. Try a smaller file or a sample of its rows.');
  try { return await file.text(); } catch { throw new CsvError('This file could not be read. Check that it is a plain CSV file and try again.'); }
}
