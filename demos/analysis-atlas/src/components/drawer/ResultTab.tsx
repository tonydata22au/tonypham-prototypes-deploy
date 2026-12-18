'use client';
import { useState } from 'react';
import { PACKS } from '@/content';
import { COLUMN_LABEL, SHAPE_LABEL, type CheckId, type MethodDetail, type MethodStub } from '@/content/types';
import { classifySnippet } from '@/lib/python-snippet';
import type { FromPlaybook } from './MethodDrawer';

import type { Flag } from '@/lib/precheck/verdict';
const LEVEL_WORD: Record<Flag['level'], string> = { ok: 'Passed', 'at-risk': 'At risk', 'no-fit': 'Does not fit', unknown: 'Could not tell' };
const BORDER = { borderColor: 'var(--border, #cbd5e1)' };
const MUTED = { color: 'var(--muted, #475569)' };
const nameOf = (id: string) => PACKS.flatMap((p) => p.methods).find((m) => m.id === id)?.name ?? id;

export function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section aria-labelledby={`h-${id}`} className="py-3"><h3 id={`h-${id}`} className="m-0 mb-2 text-base">{title}</h3>{children}</section>;
}
export const List = ({ items }: { items: string[] }) => <ul className="m-0 list-disc pl-5 text-sm">{items.map((t) => <li key={t}>{t}</li>)}</ul>;

interface Props { stub: MethodStub; d: MethodDetail; from?: FromPlaybook; flags?: Partial<Record<CheckId, Flag>>; onOpenMethod?: (id: string) => void }

export function ResultTab({ stub, d, from, flags, onOpenMethod }: Props) {
  const [mode, setMode] = useState<'python' | 'sql' | 'tool'>('python');
  const [copied, setCopied] = useState(false);
  const t = stub.tags;
  const alt = d.alternatives?.[0];
  const modes = [['python', 'Python', d.python.snippet], ...(d.cues?.sql ? [['sql', 'SQL', d.cues.sql]] : []), ...(d.cues?.tool ? [['tool', 'Tool', d.cues.tool]] : [])] as [typeof mode, string, string][];
  const [, label, text] = modes.find(([m]) => m === mode) ?? modes[0];
  const copy = () => navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {});
  return (
    <>
      <Section id="fit" title="Why it fits">
        {from && <p className="m-0 mb-1 text-sm"><strong>In this playbook:</strong> {from.why}</p>}
        {!!d.fitsWhen?.length && <><p className="m-0 text-sm"><strong>In general:</strong></p><List items={d.fitsWhen} /></>}
        <p className="m-0 mb-1 mt-2 text-sm">{stub.summary}</p><p className="m-0 text-sm italic">{d.analogy}</p>
      </Section>
      {t && (
        <Section id="needs" title="Data it needs">
          <p className="m-0 text-sm">Answer column: {t.outcome.length ? t.outcome.map((c) => COLUMN_LABEL[c]).join(', ') : 'none needed'}. Input columns: {t.inputs.map((c) => COLUMN_LABEL[c]).join(', ')}. Shape: {SHAPE_LABEL[t.shape]}. At least {t.minRows} rows.</p>
        </Section>
      )}
      {!!d.assumptions?.length && (
        <Section id="assume" title="Assumptions">
          <ul className="m-0 list-disc pl-5 text-sm">{d.assumptions.map((a) => {
            const f = a.check ? flags?.[a.check] : undefined;
            return <li key={a.text}>{a.text}{f && <span data-level={f.level} className="ml-1 font-semibold"> ({LEVEL_WORD[f.level]}{f.level === 'ok' ? '' : `: ${f.rule}`})</span>}</li>;
          })}</ul>
        </Section>
      )}
      <Section id="watch" title="Watch out for"><List items={d.watchOutFor} /></Section>
      {alt && (
        <Section id="runner" title="Runner-up">
          <p className="m-0 text-sm"><strong>{nameOf(alt.id)}</strong>: {alt.pickWhen}</p>
          <button type="button" onClick={() => onOpenMethod?.(alt.id)} aria-label={`Open ${nameOf(alt.id)}`} className="mt-2 min-h-11 min-w-11 rounded border px-2 py-1 text-xs" style={BORDER}>Open</button>
        </Section>
      )}
      <Section id="python" title="Quick start">
        {modes.length > 1 && (
          <div className="mb-2 flex gap-1">{modes.map(([m, l]) => (
            <button key={m} type="button" aria-pressed={m === mode} onClick={() => setMode(m)} className="rounded border px-2 py-1 text-xs"
              style={{ ...BORDER, ...(m === mode ? { background: 'var(--accent)', color: 'var(--on-accent)' } : null) }}>{l}</button>))}</div>
        )}
        {mode === 'python' && <p className="m-0 mb-1 text-xs">Packages: {d.python.packages.join(', ')}</p>}
        <pre tabIndex={0} aria-label={`${label} example`} className="m-0 overflow-x-auto rounded p-2 text-xs" style={{ background: 'var(--code-bg, #f1f5f9)' }}><code>{text}</code></pre>
        <button type="button" className="mt-2 min-h-11 min-w-11 rounded border px-2 py-1 text-xs" style={BORDER} onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        {mode === 'python' && classifySnippet(d.python.snippet) === 'listed' && <span className="ml-2 text-xs" style={MUTED}>Not run in our checks: copy it into your own environment first</span>}
      </Section>
    </>
  );
}
