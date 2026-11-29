import { HOTSPOTS, STAGES } from '../data/fixture';
import { hotspotRecorded } from '../data/twin';
import { appStore, useApp } from '../store';
import { GAP, LIST_WIDTH } from './sizes';
import { useT } from './useT';

/** The synchronised, keyboard-friendly list of stages and hotspots. It also serves the WebGL fallback. */
export function CheckpointList({ always = false }: { always?: boolean }) {
  const open = useApp((s) => s.listOpen);
  const selected = useApp((s) => s.selected);
  const released = useApp((s) => s.released);
  const t = useT();
  if (!open && !always) return null;
  const st = appStore.getState();
  return (
    <section
      id="checkpoint-list"
      aria-labelledby="checkpoint-list-title"
      className="walk-hide absolute z-20 flex flex-col overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-slate-200"
      style={
        always
          ? { left: GAP, width: LIST_WIDTH, top: `calc(var(--header-h) + ${GAP}px)`, bottom: `calc(var(--bar-h) + ${GAP}px)` }
          : { left: GAP, width: LIST_WIDTH, maxHeight: `calc(100% - var(--header-h) - var(--bar-h) - ${GAP * 2 + 40}px)` /* leaves the status chips visible */, bottom: `calc(var(--bar-h) + ${GAP}px)`, zIndex: 45 }
      }
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
        <h2 id="checkpoint-list-title" className="text-sm font-bold text-ink">
          {t('Checkpoints')}
        </h2>
        {!always && (
          <button type="button" className="min-h-9 rounded-md px-2 text-sm text-slate-700 hover:bg-slate-100" onClick={() => st.toggleList(false)}>
            {t('Close list')}
          </button>
        )}
      </div>
      <div className="overflow-y-auto px-2 py-2">
        {STAGES.map((s) => (
          <div key={s.id} className="mb-2">
            <h3 className="px-1 pt-1 text-[12px] font-bold uppercase tracking-wide text-slate-600">
              {s.index} · {t(s.name)}
            </h3>
            <p className="px-1 pb-1 text-[11.5px] text-slate-500">{t(s.place)}</p>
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
                      <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold ${rec ? 'bg-ntf-green text-white' : 'border border-dashed border-slate-400 text-slate-600'}`}>
                        {rec ? t('Recorded') : t('Awaiting')}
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
