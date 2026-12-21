import { describe, it, expect } from 'vitest';
import { parseCsv, readFileForCheck, CsvError } from '@/lib/precheck/csv';

describe('parseCsv', () => {
  it('reads a semicolon file', () => {
    expect(parseCsv('a;b\n1;2\n')).toEqual({ header: ['a', 'b'], rows: [['1', '2']], truncated: false });
  });
  it('reads a tab file', () => {
    expect(parseCsv('a\tb\n1\t2\n')).toEqual({ header: ['a', 'b'], rows: [['1', '2']], truncated: false });
  });
  it('ignores quoted delimiters in the header and still loads a one-column file', () => {
    expect(parseCsv('"a;b",c\n1,2\n').header).toEqual(['a;b', 'c']);
    expect(parseCsv('a\n1\n2\n')).toEqual({ header: ['a'], rows: [['1'], ['2']], truncated: false });
  });
  it('reads a simple file', () => {
    expect(parseCsv('a,b\n1,2\n3,4\n')).toEqual({ header: ['a', 'b'], rows: [['1', '2'], ['3', '4']], truncated: false });
  });
  it('gives an empty result for an empty file', () => {
    expect(parseCsv('')).toEqual({ header: [], rows: [], truncated: false });
    expect(parseCsv('\n\r\n')).toEqual({ header: [], rows: [], truncated: false });
  });
  it('handles a header with no rows', () => {
    expect(parseCsv('a,b')).toEqual({ header: ['a', 'b'], rows: [], truncated: false });
  });
  it('keeps quoted commas, doubled quotes and line breaks inside quotes', () => {
    const r = parseCsv('name,note\n"Smith, J","said ""hi"""\n"two\nlines",x\n');
    expect(r.rows).toEqual([['Smith, J', 'said "hi"'], ['two\nlines', 'x']]);
  });
  it('accepts CRLF and lone CR line ends', () => {
    expect(parseCsv('a,b\r\n1,2\r\n3,4').rows).toEqual([['1', '2'], ['3', '4']]);
    expect(parseCsv('a,b\r1,2').rows).toEqual([['1', '2']]);
  });
  it('drops a leading byte-order mark', () => {
    expect(parseCsv('\uFEFFa,b\n1,2').header).toEqual(['a', 'b']);
  });
  it('skips blank lines and keeps empty cells', () => {
    expect(parseCsv('a,b\n\n1,\n,\n').rows).toEqual([['1', ''], ['', '']]);
  });
  it('refuses an unclosed quote with a plain message naming the line', () => {
    const run = () => parseCsv('a,b\n1,2\n3,"oops\n4,5');
    expect(run).toThrow(CsvError);
    expect(run).toThrow('A quote mark opens on line 3 and never closes. Check the file and try again.');
  });
  it('counts lines inside quotes and after CRLF when naming the line', () => {
    expect(() => parseCsv('a,b\r\n"x\ny",1\r\n2,"bad')).toThrow(/line 4 /);
  });
  it('reads only the first 50,000 rows and says so', () => {
    const text = 'n\n' + Array.from({ length: 60_000 }, (_, i) => i).join('\n');
    const r = parseCsv(text);
    expect(r.rows.length).toBe(50_000); expect(r.truncated).toBe(true);
  });
  it('is not truncated at exactly the limit', () => {
    const r = parseCsv('n\n1\n2\n3', 3);
    expect(r.rows.length).toBe(3); expect(r.truncated).toBe(false);
    expect(parseCsv('n\n1\n2\n3\n4', 3).truncated).toBe(true);
  });
});

describe('readFileForCheck', () => {
  it('reads a small file', async () => {
    expect(await readFileForCheck(new File(['a,b\n1,2'], 'x.csv'))).toBe('a,b\n1,2');
  });
  it('refuses a file over 5 MB with a plain message', async () => {
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.csv');
    const err = await readFileForCheck(big).catch((e) => e);
    expect(err).toBeInstanceOf(CsvError);
    expect(err.message).toMatch(/5 MB/);
  });
  it('accepts a file of exactly 5 MB', async () => {
    const edge = new File([new Uint8Array(5 * 1024 * 1024)], 'edge.csv');
    await expect(readFileForCheck(edge)).resolves.toBeTypeOf('string');
  });
});
