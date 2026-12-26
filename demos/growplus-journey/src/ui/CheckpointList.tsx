import { HOTSPOTS, STAGES } from '../data/fixture';
import { hotspotRecorded } from '../data/twin';
import { appStore, useApp } from '../store';
import { TonePill } from './Badges';
import { closeList } from './focus';
import { DOCK_WIDTH, EDGE, GAP, LIST_WIDTH, isPhone } from './sizes';
import { useT } from './useT';
import { useViewport } from './useViewport';

/** The synchronised, keyboard-friendly list of stages and hotspots. It also serves the WebGL fallback. */
export function CheckpointList({ always = false }: { always?: boolean }) {
  const open = useApp((s) => s.listOpen);
  const selected = useApp((s) => s.selected);
  const released = useApp((s) => s.released);
  const aiLens = useApp((s) => s.aiLens);
  const { w, h } = useViewport();
  const t = useT();
  if (!open && !always) return null;
  const st = appStore.getState();
  return (
    <section
      id="checkpoint-list"
      aria-labelledby="checkpoint-list-title"
      className="panel walk-hide absolute z-[45] flex flex-col overflow-hidden bg-white/95"
      style={{
        ...(isPhone(w, h) ? { left: GAP, right: GAP } : { left: EDGE + DOCK_WIDTH + GAP, width: LIST_WIDTH }),
        top: `calc(var(--header-h) + var(--kpi-h) + ${2 * GAP}px)`,
        ...(always ? { bottom: `calc(var(--bar-top) + ${GAP}px)` } : { maxHeight: `calc(100% - var(--header-h) - var(--kpi-h) - var(--bar-top) - ${3 * GAP}px)` }),
      }}
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
        <h2 id="checkpoint-list-title" className="text-sm font-bold text-ink">
          {t('Checkpoints')}
        </h2>
        {!always && (
          <button type="button" className="min-h-9 rounded-md px-2 text-sm text-slate-700 hover:bg-slate-100" onClick={closeList}>
            {t('Close list')}
          </button>
        )}
      </div>
      <div className="overflow-y-auto px-2 py-2">
        {aiLens && <p className="mx-1 mb-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[13px] text-ink">{t('Pick a checkpoint to read its AI idea.')}</p>}
        {STAGES.map((s) => (
          <div key={s.id} className="mb-2">
            <h3 className="px-1 pt-1 text-[12px] font-bold uppercase tracking-wide text-slate-600">
              {s.index} · {t(s.name)}
            </h3>
            <p className="px-1 pb-1 text-[11.5px] text-slate-600">{t(s.place)}</p>
            <ul>
              {HOTSPOTS.filter((h) => h.stageId === s.id).map((h) => {
                const rec = hotspotRecorded(h.id, released);
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      id={`list-${h.id}`}
                      aria-current={selected === h.id ? 'true' : undefined}
                      onClick={() => st.select(h.id, `list-${h.id}`)}
                      className="flex min-h-10 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-sm text-ink hover:bg-slate-100 aria-[current=true]:bg-emerald-50 aria-[current=true]:font-semibold"
                    >
                      <span>{t(h.name)}</span>
                      <span className="shrink-0">
                        <TonePill tone={rec ? 'green' : 'grey'}>{rec ? t('Recorded') : t('Awaiting')}</TonePill>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
