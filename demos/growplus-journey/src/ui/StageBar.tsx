import { HOTSPOTS, STAGES } from '../data/fixture';
import { hotspotRecorded } from '../data/twin';
import { appStore, useApp } from '../store';
import { PlaybackControls } from './Header';
import { useT } from './useT';

/** The bottom bar, laid out like a product explorer: an Explore block, the five stage tabs, then playback. */
export function StageBar() {
  const active = useApp((s) => s.activeStage);
  const released = useApp((s) => s.released);
  const listOpen = useApp((s) => s.listOpen);
  const st = appStore.getState();
  const t = useT();
  const arrow = 'grid min-h-11 min-w-9 place-items-center rounded-md text-xl font-bold text-slate-600 hover:bg-slate-100 hover:text-ink';

  return (
    <nav id="stage-bar" aria-label={t('Journey stages')} className="walk-hide absolute inset-x-0 bottom-0 z-30 flex flex-wrap items-stretch border-t border-slate-200 bg-white shadow-[0_-2px_10px_rgb(15_23_42/0.06)]">
      <button
        type="button"
        className="flex min-h-14 items-center gap-2 bg-ntf-green px-3 text-[15px] font-bold sm:px-5 text-white hover:bg-ntf-green-dark aria-expanded:bg-ntf-green-dark"
        aria-expanded={listOpen}
        aria-controls="checkpoint-list"
        onClick={() => st.toggleList()}
      >
        {t('Explore')}
        <span aria-hidden="true" className={`text-lg transition-transform ${listOpen ? '-rotate-90' : ''}`}>
          →
        </span>
      </button>
      <div className="flex min-w-0 flex-1 items-center px-1">
        <button type="button" className={arrow} aria-label={t('Previous stage')} onClick={() => st.stepStage(-1)}>
          ‹
        </button>
        <ol className="flex min-w-0 flex-1 items-center overflow-x-auto md:flex-wrap md:overflow-visible">
          {STAGES.map((s, i) => {
            const spots = HOTSPOTS.filter((h) => h.stageId === s.id);
            const rec = spots.filter((h) => hotspotRecorded(h.id, released)).length;
            const current = active === s.id;
            return (
              <li key={s.id} className={`flex items-center ${i ? 'before:mx-0.5 before:h-6 before:w-px before:bg-slate-300' : ''}`}>
                <button
                  type="button"
                  id={`stage-${s.id}`}
                  title={t('{n} of {total} checkpoints recorded', { n: rec, total: spots.length })}
                  aria-current={current ? 'step' : undefined}
                  onClick={() => st.goStage(s.id)}
                  className={`relative flex min-h-12 items-center gap-1.5 whitespace-nowrap px-2.5 text-[14.5px] font-semibold hover:text-ntf-green ${current ? 'text-ink' : 'text-slate-600'}`}
                >
                  <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] text-white ${current ? 'bg-ntf-green' : 'bg-slate-500'}`}>{s.index}</span>
                  {t(s.name)}
                  <span className="hidden text-[11.5px] font-normal text-slate-500 xl:inline" aria-label={t('{n} of {total} checkpoints recorded', { n: rec, total: spots.length })}>
                    {rec}/{spots.length}
                  </span>
                  {current && <span className="absolute inset-x-2.5 bottom-0.5 h-1 rounded-full bg-ntf-green" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ol>
        <button type="button" className={arrow} aria-label={t('Next stage')} onClick={() => st.stepStage(1)}>
          ›
        </button>
      </div>
      <div className="flex items-center px-3 py-1.5">
        <PlaybackControls />
      </div>
    </nav>
  );
}
