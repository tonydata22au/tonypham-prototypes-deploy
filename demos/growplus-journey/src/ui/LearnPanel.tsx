import { useEffect, useRef, useState } from 'react';
import { HOTSPOTS, STAGES, hotspotById } from '../data/fixture';
import { APPLY, RISKS, ROLE, STAGE_GOALS } from '../data/guide';
import type { HotspotId } from '../data/types';
import { msg, t } from '../i18n';
import { appStore, useApp, type LearnTab } from '../store';
import { tx, useT } from './useT';

const TABS: Array<{ id: LearnTab; label: string }> = [
  { id: 'build', label: msg('Build your own') },
  { id: 'risks', label: msg('Risks') },
  { id: 'role', label: msg('Planner role') },
];

const name = (id: HotspotId) => t(hotspotById(id)!.name);

function checklistText(): string {
  const lines = [t('Build your own traceability checklist'), ''];
  for (const st of STAGES) {
    lines.push(`${st.index}. ${t(st.name)}: ${t(STAGE_GOALS[st.id])}`);
    for (const h of HOTSPOTS.filter((x) => x.stageId === st.id)) {
      const a = APPLY[h.id];
      lines.push(`   [ ] ${t(h.name)}`, `       ${t('Record:')} ${t(a.record)}`, `       ${t('ID:')} ${t(a.id)}`, `       ${t('Check:')} ${t(a.check)}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

/** Opens a checkpoint in the scene and closes the panel, so the lesson leads back to the evidence. */
const show = (id: HotspotId) => {
  const st = appStore.getState();
  st.openLearn(null);
  st.select(id, `list-${id}`);
};

/** Learn: a checklist for your own product, the ranked risks, and where the planner role fits. */
export function LearnPanel() {
  const t = useT();
  const tab = useApp((s) => s.learn);
  const [copied, setCopied] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const open = !!tab;
  useEffect(() => {
    if (!open) return;
    // Remember what opened the dialog, focus its heading, and give focus back on close.
    opener.current = document.activeElement as HTMLElement | null;
    heading.current?.focus();
    return () => opener.current?.focus();
  }, [open]);
  if (!tab) return null;
  const st = appStore.getState();
  /** Keep Tab inside the modal dialog. */
  const trap = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !dialog.current) return;
    const items = [...dialog.current.querySelectorAll<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])')].filter((n) => n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4" onKeyDown={trap}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="learn-title" className="flex max-h-[92vh] w-[min(860px,100%)] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" data-testid="learn">
        <div className="flex items-center justify-between bg-ntf-green px-5 py-3 text-white">
          <h2 id="learn-title" ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">
            {t('Learn from this supply chain')}
          </h2>
          <button type="button" onClick={() => st.openLearn(null)} className="min-h-10 rounded-md border-2 border-white px-3 text-sm font-semibold hover:bg-white/15">
            ✕ {t('Close')}
          </button>
        </div>
        <div role="tablist" aria-label={t('Learn sections')} className="flex gap-1 border-b border-slate-200 px-4 pt-1">
          {TABS.map((x) => (
            <button
              key={x.id}
              role="tab"
              type="button"
              aria-selected={tab === x.id}
              onClick={() => st.openLearn(x.id)}
              className="-mb-px min-h-10 border-b-[3px] border-transparent px-3 text-[14px] font-semibold text-slate-600 aria-selected:border-ntf-green aria-selected:text-ink"
            >
              {t(x.label)}
            </button>
          ))}
        </div>
        <div role="tabpanel" className="overflow-y-auto px-5 py-4 text-[14px] leading-relaxed text-slate-800">
          {tab === 'build' && (
            <div id="learn-print">
              <p className="mb-3">
                {tx('Every product can follow the same three questions at each step: what to {record}, which {id} links the records, and which {check} to run. Copy or print this list and fill it in for your own product.', {
                  record: <b>{t('record')}</b>,
                  id: <b>{t('ID')}</b>,
                  check: <b>{t('check')}</b>,
                })}
              </p>
              <div className="mb-4 flex gap-2 print:hidden">
                <button type="button" onClick={() => window.print()} className="min-h-10 rounded-lg bg-ntf-green px-4 font-semibold text-white hover:bg-ntf-green-dark">
                  {t('Print the checklist')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(checklistText()).then(
                      () => setCopied(true),
                      () => setCopied(false),
                    );
                  }}
                  className="min-h-10 rounded-lg border border-slate-300 px-4 font-semibold hover:bg-slate-100"
                >
                  {copied ? t('Copied') : t('Copy as text')}
                </button>
              </div>
              <ol className="space-y-4" data-testid="checklist">
                {STAGES.map((s) => (
                  <li key={s.id}>
                    <h3 className="font-bold text-ink">
                      {s.index}. {t(s.name)}: <span className="font-normal">{t(STAGE_GOALS[s.id])}</span>
                    </h3>
                    <ul className="mt-1 space-y-2">
                      {HOTSPOTS.filter((h) => h.stageId === s.id).map((h) => (
                        <li key={h.id} className="rounded-lg border border-slate-200 px-3 py-2">
                          <p className="font-semibold">☐ {t(h.name)}</p>
                          <p>
                            <b>{t('Record:')}</b> {t(APPLY[h.id].record)}
                          </p>
                          <p>
                            <b>{t('ID:')}</b> {t(APPLY[h.id].id)}
                          </p>
                          <p>
                            <b>{t('Check:')}</b> {t(APPLY[h.id].check)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {tab === 'risks' && (
            <div>
              <p className="mb-3">
                {t('These are the links most likely to hurt GrowPLUS+ price or shelf availability, ranked from public evidence. The ranking is our reading of that evidence, not a Nutifood statement.')}
              </p>
              <ol className="space-y-3" data-testid="risks">
                {RISKS.map((r) => (
                  <li key={r.rank} className="rounded-xl border border-slate-300 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-ntf-red text-sm font-bold text-white">{r.rank}</span>
                      <h3 className="text-[16px] font-bold text-ink">{t(r.title)}</h3>
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[12px] font-semibold text-ink">{t('Affects:')} {t(r.affects)}</span>
                    </div>
                    <p className="mt-1">{t(r.why)}</p>
                    <ul className="mt-2 space-y-1 text-[13px]">
                      {r.evidence.map((e) => (
                        <li key={e.text}>
                          • {t(e.text)}{' '}
                          <a href={e.url} target="_blank" rel="noreferrer" className="text-dairy-blue underline">
                            {t(e.label)}
                          </a>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-[13px]">
                      <b>{t('Watch:')}</b> {t(r.watch)}
                    </p>
                    <p className="text-[13px]">
                      <b>{t('Reduce it:')}</b> {t(r.reduce)}
                    </p>
                    <button type="button" onClick={() => show(r.hotspot)} className="mt-2 min-h-9 rounded-lg border border-slate-300 px-3 text-[13px] font-semibold hover:bg-slate-100">
                      {t('Show “{name}” in the scene', { name: name(r.hotspot) })}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {tab === 'role' && (
            <div data-testid="role">
              <h3 className="text-[16px] font-bold text-ink">{t(ROLE.title)}</h3>
              <p className="text-[13px] text-slate-600">{ROLE.company}</p>
              <p className="mt-2">{t(ROLE.summary)}</p>
              <p className="mt-2">{t(ROLE.where)}</p>
              <table className="mt-3 w-full text-left text-[13px]">
                <thead className="text-slate-600">
                  <tr>
                    <th className="py-1 pr-3 font-semibold">{t('From the job post')}</th>
                    <th className="py-1 font-semibold">{t('Where it happens in this demo')}</th>
                  </tr>
                </thead>
                <tbody>
                  {ROLE.duties.map((d) => (
                    <tr key={d.quote} className="border-t border-slate-200 align-top">
                      <td className="py-1.5 pr-3 italic">“{d.quote}”</td>
                      <td className="py-1.5">
                        <button type="button" onClick={() => show(d.fits)} className="text-left font-semibold text-dairy-blue underline">
                          {name(d.fits)}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <a href={ROLE.url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-[13px] font-semibold text-dairy-blue underline">
                {t('Read the job post (SmartRecruiters)')}
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
