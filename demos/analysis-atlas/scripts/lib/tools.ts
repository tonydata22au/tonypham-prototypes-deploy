// Pure helpers for the content check tools (scripts/check-*.ts). Tested in tests/tools.
import katex from 'katex';
import { KATEX_OPTIONS } from '../../src/lib/katex-options';

export const katexErrors = (tex: string): string[] => {
  try { katex.renderToString(tex, KATEX_OPTIONS); return []; } catch (e) { return [(e as Error).message]; }
};

export const missingSymbols = (latex: string, symbols: Record<string, string>): string[] =>
  Object.keys(symbols).filter((k) => !latex.includes(`\\sym{${k}}`));

import { importsOf, STDLIB } from '../../src/lib/python-snippet';
export { classifySnippet, importsOf } from '../../src/lib/python-snippet';

const PYPI_NAME: Record<string, string> = { sklearn: 'scikit-learn', pyearth: 'sklearn-contrib-py-earth', chronos: 'chronos-forecasting', timesfm3: 'timesfm', skfuzzy: 'scikit-fuzzy', sklearn_extra: 'scikit-learn-extra', umap: 'umap-learn', pywt: 'PyWavelets' };
export const importToPackage = (name: string): string => PYPI_NAME[name] ?? name.replace(/_/g, '-');

export const nonStdlibPackages = (src: string): string[] =>
  importsOf(src).filter((m) => !STDLIB.has(m)).map(importToPackage);

export const isPass = (status: number): boolean => status >= 200 && status < 400;

/** Hosts that answer 403 to automated clients although the page is public. Any other host's 403 still fails. */
export const FORBIDDEN_OK_HOSTS = ['medium.com', 'netflixtechblog.com', 'blog.x.com', 'census.gov', 'doi.org', 'ieg.worldbankgroup.org', 'careersatdoordash.com', 'tech.olx.com'];
export const passesLink = (status: number, url: string): boolean => {
  if (isPass(status)) return true;
  if (status !== 403) return false;
  const host = new URL(url).hostname;
  return FORBIDDEN_OK_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
};

export const chunk = <T>(xs: T[], n: number): T[][] =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

export const snapshotEntry = (r: { stargazers_count: number; html_url: string; description: string | null }) =>
  ({ stars: r.stargazers_count, url: r.html_url, description: r.description });

export function parseBatchArgs(argv: string[]): { batch: string; only: string[] | undefined } {
  const only = argv.indexOf('--only');
  const batch = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--only');
  if (!batch) throw new Error('usage: check-batch <batchId> [--only id,id]');
  return { batch, only: only >= 0 ? argv[only + 1].split(',').filter(Boolean) : undefined };
}

/** `--batch <id>`, `--only a,b` and `--question q01,q02` from argv → the method ids in scope. Throws when a flag matches nothing. */
export function scopeIds(argv: string[], methods: { id: string; batch: string; question: string }[]): string[] {
  const opt = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const batch = opt('--batch'), only = opt('--only')?.split(','), question = opt('--question')?.split(',');
  const ids = methods.filter((m) => (!batch || m.batch === batch) && (!only || only.includes(m.id)) && (!question || question.includes(m.question))).map((m) => m.id);
  if ((batch || only || question) && !ids.length) throw new Error('scope matched no technique');
  return ids;
}

// Constants a formula must declare as \fixed{key}{value} (spec 5.4). Digits and \pi^2/3 forms are matched on their own.
const CONSTANT_PATTERNS = [
  /(?<![\d.])1\.4826(?!\d)/g, /(?<![\d.])0\.6745(?!\d)/g, /(?<![\d.])1\.96(?!\d)/g, /(?<![\d.])1\.645(?!\d)/g, /(?<![\d.])2\.576(?!\d)/g,
  /\\frac\{\\pi\^\{?2\}?\}\{3\}|\\pi\^\{?2\}?\s*\/\s*3|(?<![\d.])3\.29(?!\d)/g, /(?<![\d.])1\.702(?!\d)/g,
  /\bn\s*-\s*3\b/g, /\bp\s*\(\s*1\s*-\s*p\s*\)/g, /16\s*\\sigma/g,
];

/** Replaces each two-argument macro call `\name{key}{tex}` with `repl(tex)`, matching braces so the tex may hold braces. */
const mapMacro = (latex: string, name: string, repl: (tex: string) => string): string => {
  const open = `\\${name}{`;
  let out = '', i = 0;
  for (let j = latex.indexOf(open); j >= 0; j = latex.indexOf(open, i)) {
    out += latex.slice(i, j);
    const groups: string[] = [];
    let k = j + name.length + 1;
    while (groups.length < 2 && latex[k] === '{') {
      let depth = 0;
      const start = k + 1;
      for (; k < latex.length; k++) {
        if (latex[k] === '{') depth++;
        else if (latex[k] === '}' && --depth === 0) break;
      }
      groups.push(latex.slice(start, k++));
    }
    out += repl(groups[1] ?? '');
    i = k;
  }
  return out + latex.slice(i);
};

/** Drops `\fixed` calls, unwraps `\sym{key}{X}` to X, and treats \dfrac and \tfrac as \frac, so patterns see the bare maths. */
const normalise = (latex: string): string =>
  mapMacro(mapMacro(latex, 'fixed', () => ''), 'sym', (x) => x)
    .replace(/\\[dt]frac/g, '\\frac').replace(/\\[,;!]/g, '');

export const undeclaredConstants = (latex: string): string[] => {
  const rest = normalise(latex);
  return CONSTANT_PATTERNS.flatMap((re) => rest.match(re) ?? []);
};

export const fixedKeys = (latex: string): string[] => [...latex.matchAll(/\\fixed\{([^}]*)\}/g)].map((m) => m[1]);

/** Runs `fn`; when it throws (a network error, not an HTTP status), waits each delay in turn and tries again. Rethrows the last error. */
export async function withNetworkRetry<T>(fn: () => Promise<T>, delaysMs: number[], sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (e) { if (i >= delaysMs.length) throw e; await sleep(delaysMs[i]); }
  }
}
