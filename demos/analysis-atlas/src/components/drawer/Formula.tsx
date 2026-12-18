'use client';
import { useEffect, useRef, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { KATEX_OPTIONS } from '@/lib/katex-options';

export function renderTex(tex: string, displayMode = true): string | null {
  try { return katex.renderToString(tex, { ...KATEX_OPTIONS, displayMode }); } catch { return null; }
}

/** KaTeX formula with a legend. Hovering (or tapping) a symbol highlights its legend row, and the reverse. */
export function Formula({ latex, symbols }: { latex: string; symbols: Record<string, string> }) {
  const [active, setActive] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const html = renderTex(latex);

  useEffect(() => {
    box.current?.querySelectorAll<HTMLElement>('[data-sym]').forEach((el) => {
      if (el.dataset.sym === active) el.setAttribute('data-active', ''); else el.removeAttribute('data-active');
    });
  }, [active, html]);

  const symOf = (e: React.SyntheticEvent) => (e.target as HTMLElement).closest<HTMLElement>('[data-sym]')?.dataset.sym ?? null;
  return (
    <div>
      {html
        ? <div ref={box} className="atlas-formula overflow-x-auto" dangerouslySetInnerHTML={{ __html: html }}
            onMouseOver={(e) => setActive(symOf(e))} onMouseLeave={() => setActive(null)} onClick={(e) => setActive(symOf(e))} />
        : <code>{latex}</code>}
      <dl className="m-0 mt-2 grid gap-1 text-sm">
        {Object.entries(symbols).map(([k, meaning]) => (
          <div key={k} data-legend={k} {...(active === k ? { 'data-active': '' } : {})}
            onMouseEnter={() => setActive(k)} onMouseLeave={() => setActive(null)}
            className="flex gap-2 rounded px-2 py-1" style={active === k ? { background: 'var(--accent-soft, #dbeafe)' } : undefined}>
            <dt className="font-mono font-semibold">{k}</dt><dd className="m-0">{meaning}</dd>
          </div>
        ))}
        {html?.includes('data-fixed') && (
          <div data-legend="fixed" className="flex gap-2 rounded px-2 py-1">
            <dt className="font-mono font-semibold"><span className="atlas-fixed-key">□</span></dt><dd className="m-0">Fixed constant</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
