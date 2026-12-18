import type { KatexOptions, TrustContext } from 'katex';

/** `\sym{key}{tex}` wraps a symbol so the legend can find it (renders as `data-sym="key"`). */
export const KATEX_OPTIONS = {
  throwOnError: true,
  output: 'htmlAndMathml',
  trust: (c: Pick<TrustContext, 'command'>) => c.command === '\\htmlData',
  strict: false,
  macros: { '\\sym': '\\htmlData{sym=#1}{#2}', '\\fixed': '\\htmlData{fixed=#1}{#2}' },
} satisfies KatexOptions;
