'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { PACKS } from '@/content';
import { COLUMN_LABEL, SHAPE_LABEL, type ColumnType, type QuestionId } from '@/content/types';
import { filterCatalog } from '@/lib/catalog';

const ALL = PACKS.flatMap((p) => p.methods);
const OUTCOMES: ColumnType[] = ['number', 'count', 'yes-no', 'category', 'ordered-scale', 'time-to-event', 'text'];
const field = 'min-w-0 max-w-full rounded border p-2 text-sm'; // max-w-full: a long option may not push the filters past a phone's edge
const line = { borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' };

export function CatalogDialog({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [question, setQuestion] = useState('');
  const [outcome, setOutcome] = useState('');
  const [rows, setRows] = useState('');
  const n = rows.trim() === '' ? NaN : Number(rows);
  const list = useMemo(
    () => filterCatalog(ALL, { question: (question || undefined) as QuestionId | undefined, outcome: (outcome || undefined) as ColumnType | undefined, rows: Number.isFinite(n) && n >= 0 ? n : undefined }),
    [question, outcome, n],
  );

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>('select')?.focus();
    return () => opener?.focus?.();
  }, []);
  // Esc order: the search palette closes first, then this dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"][aria-label="Search"]')) return;
      if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); onClose(); }
      // Focus on <body> (e.g. after a click on empty space): Tab re-enters the dialog instead of the page behind it.
      else if (e.key === 'Tab' && !box.current?.contains(document.activeElement)) { e.preventDefault(); box.current?.querySelector<HTMLElement>('select')?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const trap = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('select,input,button')];
    const first = items[0], last = items[items.length - 1], at = document.activeElement;
    if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  };

  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label="Technique catalog" onKeyDown={trap}
      className="fixed inset-0 z-30 flex flex-col gap-3 overflow-hidden p-4" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-lg">Browse all techniques</h2>
        <button type="button" className="atlas-btn" onClick={onClose} aria-label="Close"><X size={18} aria-hidden="true" /></button>
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="flex max-w-full flex-col gap-1 text-sm">What you want
          <select className={field} style={line} value={question} onChange={(e) => setQuestion(e.target.value)}>
            <option value="">Anything</option>
            {PACKS.map((p) => <option key={p.id} value={p.id}>{p.question}</option>)}
          </select>
        </label>
        <label className="flex max-w-full flex-col gap-1 text-sm">Your answer column
          <select className={field} style={line} value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            <option value="">Any</option>
            {OUTCOMES.map((c) => <option key={c} value={c}>{COLUMN_LABEL[c]}</option>)}
          </select>
        </label>
        <label className="flex max-w-full flex-col gap-1 text-sm">How many rows you have
          <input type="number" min={0} inputMode="numeric" className={field} style={line} value={rows} onChange={(e) => setRows(e.target.value)} />
        </label>
      </div>
      <p className="m-0 text-sm" aria-live="polite">{list.length} of {ALL.length} techniques</p>
      {list.length === 0 && <p className="m-0 text-sm">No technique fits all three. Clear one filter.</p>}
      <ul className="m-0 flex-1 list-none overflow-y-auto p-0">
        {list.map((m) => (
          <li key={m.id} className="border-b" style={{ borderColor: 'var(--border)' }}>
            <button type="button" onClick={() => onPick(m.id)} className="atlas-link block min-h-11 w-full py-2 text-left">
              <span className="block font-semibold">{m.name}</span>
              {m.tags && <span className="block text-sm">{m.tags.objective}</span>}
              {m.tags && <span className="block text-xs" style={{ color: 'var(--muted)' }}>
                Needs {m.tags.inputs.length ? m.tags.inputs.map((c) => COLUMN_LABEL[c]).join(', ') : SHAPE_LABEL[m.tags.shape]}
                {m.tags.inputs.length ? ` · ${SHAPE_LABEL[m.tags.shape]}` : ''} · at least {m.tags.minRows} rows
              </span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
