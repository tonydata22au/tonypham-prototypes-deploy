'use client';
import { trapTab } from '@/lib/focus-trap';
import { useEffect, useRef, useState } from 'react';
import { PACKS, loadDetails } from '@/content';
import type { CheckId, MethodDetail, MethodStub } from '@/content/types';
import { SandboxPanel } from '@/components/sandbox/SandboxPanel';
import { ComingSoonCard } from './ComingSoonCard';
import { ConstantCallout } from './ConstantCallout';
import { Formula } from './Formula';
import { List, ResultTab, Section } from './ResultTab';
import type { Flag } from '@/lib/precheck/verdict';
import SNAPSHOT from '@/content/repos.snapshot.json';
import { TAB_IDS, toHash, type TabId } from '@/lib/route';

export type { TabId };

/** Star counts come only from `repos.snapshot.json` (written by scripts/snapshot-repos.ts). */
export interface RepoSnapshot { checkedAt: string; repos: Record<string, { stars: number }> }
export interface FromPlaybook { playbookId: string; title: string; stage: 1 | 2 | 3; why: string }

const TABS: Record<TabId, string> = { result: 'Result', try: 'Try it', use: 'Use it', evidence: 'Evidence' };
const BORDER = { borderColor: 'var(--border, #cbd5e1)' };
const findStub = (id: string): MethodStub | undefined => PACKS.flatMap((p) => p.methods).find((m) => m.id === id);

interface Props {
  methodId: string; tab?: TabId; onTab?: (t: TabId) => void; from?: FromPlaybook;
  flags?: Partial<Record<CheckId, Flag>>; onOpenMethod?: (id: string) => void; onClose?: () => void; snapshot?: RepoSnapshot;
}

export function MethodDrawer({ methodId, tab, onTab, from, flags, onOpenMethod, onClose, snapshot = SNAPSHOT }: Props) {
  const stub = findStub(methodId);
  const [loaded, setLoaded] = useState<{ id: string; detail: MethodDetail | null } | null>(null);
  const panel = useRef<HTMLElement>(null);
  const [own, setOwn] = useState<TabId>('result'); // used when the parent does not control `tab`
  const active = tab ?? own;
  const select = (t: TabId) => { setOwn(t); onTab?.(t); };

  useEffect(() => {
    if (!stub) return;
    let live = true;
    loadDetails(stub.question).then((d) => live && setLoaded({ id: methodId, detail: d[methodId] ?? null }));
    return () => { live = false; };
  }, [methodId, stub]);
  useEffect(() => setOwn('result'), [methodId]);
  useEffect(() => { if (panel.current) panel.current.scrollTop = 0; }, [active, methodId]); // a new tab or method starts from its top
  // Hand focus back to whatever opened the drawer (e.g. the canvas node) when it closes.
  useEffect(() => { const o = document.activeElement as HTMLElement | null; return () => o?.focus?.(); }, []);
  useEffect(() => panel.current?.focus(), [methodId]);

  // Esc closes the drawer wherever focus is, unless the search palette is open (it closes first).
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role="dialog"][aria-label="Search"], [role="dialog"][aria-label="Technique catalog"]')) onClose?.();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [onClose]);

  // Focus trap: Tab and Shift+Tab wrap inside the drawer. Decision: the header stays reachable by pointer and Ctrl+K, so the drawer is
  // deliberately NOT aria-modal (a screen reader must not treat the header as hidden). Esc and focus-return below are the keyboard exits.
  const onKeyDown = (e: React.KeyboardEvent) => {
    trapTab(e, panel.current);
  };

  // Arrow keys, Home and End move between tabs; the selected tab is the only one in the Tab order.
  const onTabKey = (e: React.KeyboardEvent) => {
    const n = TAB_IDS.length, i = TAB_IDS.indexOf(active);
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    select(TAB_IDS[to]);
    document.getElementById(`tab-${TAB_IDS[to]}`)?.focus();
  };

  const d = loaded?.id === methodId ? loaded.detail : null;
  const ready = loaded?.id === methodId;

  return (
    <aside ref={panel} tabIndex={-1} role="dialog" aria-label={stub?.name ?? 'Method'} onKeyDown={onKeyDown}
      className="fixed bottom-0 right-0 top-[var(--atlas-header-h,0px)] z-30 flex w-full flex-col overflow-y-auto border-l p-4 shadow-xl md:w-[520px]"
      style={{ background: 'var(--surface, #fff)', color: 'var(--text, #0f172a)', borderColor: 'var(--border, #cbd5e1)' }}>
      <header className="flex items-start justify-between gap-2">
        <div>
          {from && <a href={toHash({ kind: 'playbook', id: from.playbookId })} className="mb-1 inline-block text-xs underline">{`← ${from.title} · stage ${from.stage} of 3`}</a>}
          <h2 className="m-0 text-xl">{stub?.name ?? 'Method not found'}</h2>
          {stub?.source === 'research' && <span className="mt-1 inline-block rounded-full px-2 text-xs" style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}>New research</span>}
        </div>
        {onClose && <button type="button" onClick={onClose} aria-label="Close" className="min-h-11 min-w-11 rounded border px-2 py-1" style={{ borderColor: 'var(--border, #cbd5e1)' }}>✕</button>}
      </header>
      {stub && !ready && <p className="text-sm">Loading…</p>}
      {stub && ready && !d && <div className="mt-3"><ComingSoonCard stub={stub} /></div>}
      {stub && d && (
        <>
          <div role="tablist" aria-label="Sections" className="sticky top-0 z-10 -mx-4 mt-2 flex shrink-0 gap-1 overflow-x-auto px-4 py-2" style={{ background: 'var(--surface, #fff)' }}>
            {TAB_IDS.map((t) => (
              <button key={t} id={`tab-${t}`} type="button" role="tab" aria-selected={t === active} aria-controls={t === active ? `panel-${t}` : undefined} tabIndex={t === active ? 0 : -1}
                onClick={() => select(t)} onKeyDown={onTabKey} className="min-h-11 whitespace-nowrap rounded-full border px-3 py-1 text-sm"
                style={{ ...BORDER, ...(t === active ? { background: 'var(--accent)', color: 'var(--on-accent)' } : null) }}>{TABS[t]}</button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`} tabIndex={0} className="min-w-0">
            {active === 'result' && <ResultTab key={methodId} stub={stub} d={d} from={from} flags={flags} onOpenMethod={onOpenMethod} />}
            {active === 'try' && (
              <>
                <SandboxPanel key={methodId} detail={d} />
                <Section id="formula" title="Formula"><Formula latex={d.formula.latex} symbols={d.formula.symbols} /></Section>
                {d.fixedConstants?.map((c) => <ConstantCallout key={c.key} c={c} />)}
              </>
            )}
            {active === 'use' && (
              <>
                <Section id="use" title="How to use it">
                  <p className="m-0 text-sm font-semibold">You need</p><List items={d.howToUse.inputs} />
                  <p className="m-0 mt-2 text-sm font-semibold">Steps</p>
                  <ol className="m-0 list-decimal pl-5 text-sm">{d.howToUse.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                </Section>
                <Section id="gives" title="What it gives you">
                  <dl className="m-0 grid gap-2 text-sm">{d.keyMetrics.map((m) => <div key={m.name}><dt className="font-semibold">{m.name} <span className="font-normal" style={{ color: 'var(--muted, #475569)' }}>({m.range})</span></dt><dd className="m-0">{m.meaning}</dd></div>)}</dl>
                </Section>
                <Section id="why" title="Why pick it"><List items={d.benefits} /></Section>
                <Section id="read" title="Reading the result">
                  <ul className="m-0 list-disc pl-5 text-sm">{d.interpretingResults.rules.map((r) => <li key={r.when + r.means}>{r.when}: {r.means}</li>)}</ul>
                  <p className="m-0 mt-2 text-sm"><strong>Your answer:</strong> {d.interpretingResults.answerTheQuestion}</p>
                  <p className="m-0 mt-1 text-sm"><strong>Next:</strong> {d.interpretingResults.nextAction}</p>
                </Section>
              </>
            )}
            {active === 'evidence' && (
              <>
                <Section id="world" title="In the real world">
                  <div className="grid gap-3 text-sm">{d.realWorldExamples.map((x, i) => x.kind === 'case'
                    ? <div key={i}><strong>{x.org}</strong> ({x.year}): {x.question}<br />{x.whatTheyDid}{x.outcome && <> {x.outcome}</>}<br /><a href={x.sourceUrl} target="_blank" rel="noreferrer" className="underline">{x.sourceTitle}</a></div>
                    : <div key={i}><em className="text-xs">Typical use (illustrative)</em><br />{x.question}<br />{x.whatTheyDid}</div>)}</div>
                </Section>
                <Section id="github" title="On GitHub">
                  {d.repos.length === 0 ? <p className="m-0 text-sm">No widely used implementation found</p> : (
                    <ul className="m-0 list-none p-0 text-sm">{d.repos.map((r) => (
                      <li key={r.fullName} className="mb-2">
                        <a href={`https://github.com/${r.fullName}`} target="_blank" rel="noreferrer" className="underline">{r.fullName}</a>{' '}
                        <span className="text-xs">({r.role === 'implements' ? 'implements it' : 'business example'}{r.module && `, ${r.module}`})</span>
                        <br />{snapshot.repos[r.fullName] ? `★ ${snapshot.repos[r.fullName].stars.toLocaleString('en')}, checked ${snapshot.checkedAt}` : 'Star count not checked yet'}
                        {r.note && <><br />{r.note}</>}
                      </li>))}</ul>)}
                </Section>
                {d.keyPaper && <Section id="research" title="Research"><p className="m-0 text-sm"><a href={d.keyPaper.url} target="_blank" rel="noreferrer" className="underline">{d.keyPaper.title}</a>, {d.keyPaper.authors} ({d.keyPaper.year})</p></Section>}
              </>
            )}
          </div>
        </>
      )}
      {!stub && <p className="text-sm">No method with this id.</p>}
    </aside>
  );
}
