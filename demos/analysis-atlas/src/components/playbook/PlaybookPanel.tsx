'use client';
import { trapTab } from '@/lib/focus-trap';
import { useEffect, useRef, useState } from 'react';
import { PACKS } from '@/content';
import type { Playbook, StageId } from '@/content/types';
import { STAGES, recipeMethods, type Answers, type Recipe } from '@/lib/playbook/recipe';
import type { FileProfile } from '@/lib/precheck/profile';
import { CheckTab, HaveTab, TradeoffsTab, type LoadedData } from './PlaybookTabs';

export type PlaybookTab = 'plan' | 'have' | 'check' | 'tradeoffs';
export const PLAYBOOK_TABS: PlaybookTab[] = ['plan', 'have', 'check', 'tradeoffs'];
const TAB_LABEL: Record<PlaybookTab, string> = { plan: 'Plan', have: 'What you have', check: 'Check data', tradeoffs: 'Trade-offs' };
const STAGE_NAME: Record<StageId, string> = { prep: 'Sanity check / prep', core: 'Core analysis', validate: 'Validate & act' };
const BORDER = { borderColor: 'var(--border, #cbd5e1)' };
const nameOf = (id: string) => PACKS.flatMap((p) => p.methods).find((m) => m.id === id)?.name ?? id;

interface Props {
  playbook: Playbook; recipe: Recipe; answers: Answers; onAnswer: (checkId: string, optionId: string) => void;
  onOpenMethod: (id: string) => void; onClose: () => void; tab: PlaybookTab; onTab: (t: PlaybookTab) => void;
  /** A technique panel sits on top: this panel stays mounted (so focus can return to its button) but takes no keys. */
  covered?: boolean;
  /** Phones: the panel is a sheet over the page, so Tab stays inside it. Desktop: Tab may reach the canvas. */
  trap?: boolean;
  /** What the loaded file showed. `detected` lists the check ids picked from the data. */
  profile?: FileProfile | null; datasetLabel?: string | null; detected?: string[];
  onProfile?: (p: FileProfile | null, label: string | null, detected: Answers) => void;
  /** Opens the catalog. */
  onBrowse?: () => void;
}

export function PlaybookPanel({ playbook, recipe, answers, onAnswer, onOpenMethod, onClose, tab, onTab, covered = false, trap = true, profile = null, datasetLabel = null, detected = [], onProfile = () => {}, onBrowse }: Props) {
  // The file's rows stay in this tab's memory only, so the pickers can re-read them. Not in the store.
  const [data, setData] = useState<LoadedData | null>(null);
  useEffect(() => setData(null), [playbook.id]);
  const panel = useRef<HTMLElement>(null);
  const lastMethod = useRef<string | null>(null);

  useEffect(() => panel.current?.focus(), []);
  // Closing hides this panel and shows the cards again; hand focus back to the card that opened it.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    return () => { // a deep link or search opens it with focus on the body: fall back to the card, then the mode switch
      const real = opener && opener !== document.body && opener.isConnected ? opener : null;
      (real ?? document.querySelector<HTMLElement>(`[data-playbook-card="${playbook.id}"]`) ?? document.getElementById('mode-business'))?.focus?.();
    };
  }, [playbook.id]);
  // The technique panel closed: focus goes back to the button that opened it.
  useEffect(() => {
    if (covered) return;
    const id = lastMethod.current; lastMethod.current = null; // only the Plan button that opened it; a canvas or search opener restores itself
    if (id) document.querySelector<HTMLElement>(`[data-method="${id}"]`)?.focus();
    else if (!document.activeElement || document.activeElement === document.body) panel.current?.focus();
  }, [covered]);
  // Esc closes the panel unless search or a technique panel is above it (they close first).
  useEffect(() => {
    if (covered) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role="dialog"][aria-label="Search"], [role="dialog"][aria-label="Technique catalog"]')) onClose();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [onClose, covered]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!trap) return;
    trapTab(e, panel.current);
  };
  const onTabKey = (e: React.KeyboardEvent) => {
    const n = PLAYBOOK_TABS.length, i = PLAYBOOK_TABS.indexOf(tab);
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    onTab(PLAYBOOK_TABS[to]);
    document.getElementById(`pbtab-${PLAYBOOK_TABS[to]}`)?.focus();
  };
  const muted = (s: StageId) => s === 'core' && !recipe.final;
  const open = (id: string) => { lastMethod.current = id; onOpenMethod(id); };

  return (
    <aside ref={panel} tabIndex={-1} role="dialog" data-playbook="" aria-label={playbook.title} onKeyDown={onKeyDown} inert={covered}
      className="fixed bottom-0 right-0 top-[var(--atlas-header-h,0px)] z-30 flex w-full flex-col overflow-y-auto border-l p-4 shadow-xl md:w-[520px]"
      style={{ background: 'var(--surface, #fff)', color: 'var(--text, #0f172a)', borderColor: 'var(--border, #cbd5e1)' }}>
      <header className="flex items-start justify-between gap-2">
        <div>
          <button type="button" onClick={onClose} className="atlas-link mb-1 min-h-11 text-xs underline md:min-h-0">Change problem</button>
          <h2 className="m-0 text-xl">{playbook.title}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="min-h-11 min-w-11 rounded border px-2 py-1" style={BORDER}>✕</button>
      </header>
      <div role="tablist" aria-label="Playbook sections" className="sticky top-0 z-10 -mx-4 mt-2 flex shrink-0 gap-1 overflow-x-auto px-4 py-2" style={{ background: 'var(--surface, #fff)' }}>
        {PLAYBOOK_TABS.map((t) => (
          <button key={t} id={`pbtab-${t}`} type="button" role="tab" aria-selected={t === tab} aria-controls={t === tab ? `pbpanel-${t}` : undefined} tabIndex={t === tab ? 0 : -1}
            onClick={() => onTab(t)} onKeyDown={onTabKey} className="min-h-11 whitespace-nowrap rounded-full border px-3 py-1 text-sm"
            style={{ ...BORDER, ...(t === tab ? { background: 'var(--accent)', color: 'var(--on-accent)' } : null) }}>{TAB_LABEL[t]}</button>
        ))}
      </div>
      <div role="tabpanel" id={`pbpanel-${tab}`} aria-labelledby={`pbtab-${tab}`} tabIndex={0} className="min-w-0">
        {tab === 'plan' && (
          <>
            <p className="m-0 mb-3 text-sm">{playbook.decision}</p>
            {playbook.checks.map((c) => (
              <fieldset key={c.id} className="m-0 mb-3 min-w-0 border-0 p-0">
                <legend className="mb-1 text-sm font-semibold">{c.prompt}</legend>
                {detected.includes(c.id) && <p className="m-0 mb-1 text-xs font-semibold" style={{ color: 'var(--muted, #475569)' }}>Picked from your data</p>}
                {c.options.map((o) => (
                  <label key={o.id} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                    <input type="radio" name={`check-${c.id}`} checked={answers[c.id] === o.id} onChange={() => onAnswer(c.id, o.id)} />
                    {o.label}
                  </label>
                ))}
              </fieldset>
            ))}
            {STAGES.map((s, i) => (
              <section key={s} aria-labelledby={`stage-${s}`} className="mb-4">
                <h3 id={`stage-${s}`} className="m-0 text-base">{STAGE_NAME[s]} <span className="text-xs font-normal" style={{ color: 'var(--muted, #475569)' }}>stage {i + 1} of 3</span></h3>
                {s === 'core' && !recipe.final && <p className="m-0 mt-1 text-sm font-semibold" role="note">Not final: answer the checks above</p>}
                {recipe.warnings[s].map((w) => <p key={w} role="note" className="m-0 mt-1 rounded border-l-4 px-2 py-1 text-sm" style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}>{w}</p>)}
                {recipe.stages[s].length === 0 && <p className="m-0 mt-1 text-sm" style={{ color: 'var(--muted, #475569)' }}>No technique left in this stage.</p>}
                <ul className="m-0 mt-1 list-none p-0">
                  {recipe.stages[s].map((e) => 'method' in e ? (
                    <li key={e.method} className="mb-1">
                      <button type="button" data-method={e.method} onClick={() => open(e.method)} className="atlas-step w-full min-h-11 rounded border px-3 py-1 text-left text-sm"
                        style={{ ...BORDER, ...(muted(s) ? { borderStyle: 'dashed', background: 'var(--accent-soft)' } : null) }}>
                        <strong className="block">{nameOf(e.method)}</strong><span>{e.why}</span>
                        {muted(s) && <em className="mt-1 block text-xs not-italic font-semibold">Not final</em>}
                      </button>
                    </li>
                  ) : (
                    <li key={e.step} className="mb-1 px-3 py-1 text-sm"><strong className="block">{e.step}</strong><span>{e.why}</span></li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
        {tab === 'have' && <HaveTab methods={recipeMethods(recipe)} onOpenMethod={open} onBrowse={onBrowse} />}
        {tab === 'check' && <CheckTab playbook={playbook} methods={recipeMethods(recipe)} profile={profile} datasetLabel={datasetLabel} answers={answers} detected={detected} data={data} onData={setData} onProfile={onProfile} />}
        {tab === 'tradeoffs' && <TradeoffsTab playbook={playbook} answers={answers} />}
      </div>
    </aside>
  );
}
