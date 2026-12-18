'use client';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { PACKS } from '@/content';
import { PLAYBOOKS, findPlaybook } from '@/content/playbooks';
import { applyAnswers, recipeMethods } from '@/lib/playbook/recipe';
import { atlas, useAtlas, type AtlasStore } from '@/lib/state/atlas-store';
import { buildIndex, searchGrouped, type SearchIndex } from '@/lib/search';

export const CHECKOUT_VERDICT = 'If yes: Difference-in-Differences. If you only have before/after for everyone: Interrupted Time Series.';

/** Shown under the canvas trail when the path ends at the comparison-group question. */
export function CheckoutVerdict({ path }: { path: string[] }) {
  return path[path.length - 1] === 'q06-comparison-group' ? <p className="m-0 text-sm font-semibold">{CHECKOUT_VERDICT}</p> : null;
}

export function CommandPalette({ store = atlas, index }: { store?: AtlasStore; index?: SearchIndex }) {
  const { paletteOpen, setPalette, openNode, openMethod, play, openPlaybook } = useAtlas(store);
  const idx = useMemo(() => index ?? buildIndex(PACKS, PLAYBOOKS), [index]);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const opener = useRef<Element | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setPalette(!store.getState().paletteOpen); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setPalette, store]);

  useEffect(() => {
    if (!paletteOpen) return;
    opener.current = document.activeElement;
    input.current?.focus();
    return () => { (opener.current as HTMLElement | null)?.focus?.(); setQ(''); setActive(0); };
  }, [paletteOpen]);

  // Esc closes the palette wherever focus is (e.g. it moved into the drawer). preventDefault keeps the drawer open.
  useEffect(() => {
    if (!paletteOpen) return;
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); setPalette(false); } };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [paletteOpen, setPalette]);

  if (!paletteOpen) return null;
  const g = searchGrouped(q, idx);
  const results = g.playbooksFirst ? [...g.playbooks, ...g.methods] : [...g.methods, ...g.playbooks];
  const firstPb = results.findIndex((r) => r.kind === 'playbook'); // the "Business problems" heading goes above this row
  const label = (id: string) => idx.graph.nodes.get(id)?.label ?? id;
  const techniqueCount = (id: string) => { const pb = findPlaybook(id); return pb ? recipeMethods(applyAnswers(pb, {})).length : 0; };
  const crumbs = (path: string[]) => path.slice(1).map((id) => label(id)).join(' → ');
  const choose = async (i: number) => {
    const r = results[i];
    if (!r) return;
    setPalette(false);
    if (r.kind === 'playbook') {
      openPlaybook(r.id);
      // The palette hands focus back to its opener as it closes; the playbook panel must end up with it.
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[role="dialog"][data-playbook]')?.focus());
      return;
    }
    if (store.getState().mode !== 'business') await play(r.path); // inside a playbook the question trail is not shown, so skip the animation
    if (r.kind === 'method') openMethod(r.id, r.path);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setPalette(false); } // preventDefault tells the drawer's document-level Esc listener to leave the drawer open
    else if (e.key === 'Tab') { // focus trap: wrap between the first and last control in the dialog
      const items = [...e.currentTarget.querySelectorAll<HTMLElement>('input,button')];
      const first = items[0], last = items[items.length - 1], at = document.activeElement;
      if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); void choose(active); }
  };
  const questions = PACKS.map((p) => p.id);

  return (
    <div role="dialog" aria-modal="true" aria-label="Search" onKeyDown={onKeyDown}
      className="fixed inset-x-0 top-[10vh] z-40 mx-auto w-[min(640px,calc(100vw-32px))] rounded-lg border p-3 shadow-xl"
      style={{ background: 'var(--surface, #fff)', color: 'var(--text, #0f172a)', borderColor: 'var(--border, #cbd5e1)' }}>
      <input ref={input} role="combobox" aria-expanded={results.length > 0} aria-activedescendant={results.length > 0 ? `palette-opt-${active}` : undefined} aria-controls={results.length > 0 ? 'palette-list' : undefined} aria-label="Describe what you want to find out" aria-describedby="palette-note"
        value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} placeholder="Describe what you want to find out"
        className="w-full rounded border p-2" style={{ borderColor: 'var(--border, #cbd5e1)', background: 'transparent' }} />
      <p id="palette-note" className="m-0 mt-1 text-xs opacity-70">Typing your own words is still being tuned. If a match looks off, pick one of the questions or example chips instead.</p>
      {results.length > 0 ? (
        <ul id="palette-list" role="listbox" className="m-0 mt-2 list-none p-0">
          {results.map((r, i) => (
            <Fragment key={`${r.kind}:${r.id}`}>
            {i === firstPb && <li role="presentation" className="px-2 pt-2 text-xs font-semibold opacity-70">Business problems</li>}
            <li id={`palette-opt-${i}`} role="option" aria-selected={i === active} onClick={() => void choose(i)} onMouseEnter={() => setActive(i)}
              className="cursor-pointer rounded p-2 text-sm" style={i === active ? { background: 'var(--border, #e2e8f0)' } : undefined}>
              {r.kind === 'playbook' ? (
                <>
                  <strong>{findPlaybook(r.id)?.title ?? r.id}</strong>{' '}
                  <span className="rounded-full border px-2 py-0.5 text-xs" style={{ borderColor: 'var(--border, #cbd5e1)' }}>Playbook</span>
                  <div className="text-xs opacity-80">{techniqueCount(r.id)} {techniqueCount(r.id) === 1 ? 'technique' : 'techniques'}</div>
                </>
              ) : (
                <>
                  <strong>{label(r.kind === 'method' ? `m:${r.id}` : r.id)}</strong>
                  <div className="text-xs opacity-80">{crumbs(r.path)}</div>
                </>
              )}
            </li>
            </Fragment>
          ))}
        </ul>
      ) : (
        <div className="mt-2 text-sm">
          {q.trim() !== '' && <p className="m-0 mb-2">No match yet: describe what you want to find out</p>}
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {questions.map((id) => (
              <li key={id}><button type="button" data-question={id} className="min-h-11 rounded-full border px-3 py-1 text-xs" style={{ borderColor: 'var(--border, #cbd5e1)' }}
                onClick={() => { setPalette(false); openNode(id); }}>{label(id)}</button></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
