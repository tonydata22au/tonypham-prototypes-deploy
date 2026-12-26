import { BATCH_ID, HOTSPOTS, STAGES, hotspotById } from '../data/fixture';
import { formatShort } from '../data/format';
import { hotspotRecorded, recordedEvents } from '../data/twin';
import { batchPlace, vehicleStage } from '../data/vehicles';
import { msg } from '../i18n';
import { isComplete, type Speed } from '../sim/clock';
import { appStore, stageInView, useApp } from '../store';
import { EDGE, isPhone, isShort, trackerWidth } from './sizes';
import { useT } from './useT';
import { useViewport } from './useViewport';
import { BatchDot } from './VehicleCard';

const SPEEDS: Array<{ s: Speed; label: string; name: string }> = [
  { s: 0, label: msg('Pause'), name: msg('Pause') },
  { s: 1, label: '1×', name: msg('Play at normal speed') },
  { s: 2, label: '2×', name: msg('Play at double speed') },
];

/** The batch tracker at the bottom left: the clock's buttons, then the five stages with the time of their last record. */
export function StageBar() {
  const t = useT();
  const { w, h } = useViewport();
  const phone = isPhone(w, h);
  const small = phone || isShort(h);
  const active = useApp(stageInView);
  const released = useApp((s) => s.released);
  const here = useApp((s) => {
    const at = batchPlace(s.simSec);
    return 'vehicle' in at ? vehicleStage(at.vehicle, s.simSec) : hotspotById(at.hotspot)!.stageId;
  });
  const events = recordedEvents(released);

  return (
    <nav
      id="stage-bar"
      aria-label={t('Journey stages')}
      className={`hud panel walk-hide absolute z-20 flex flex-col ${phone ? 'inset-x-0 bottom-0 gap-0.5 rounded-none border-x-0 border-b-0 px-2 pb-[max(4px,env(safe-area-inset-bottom))] pt-1' : small ? 'gap-0.5 px-3 py-1.5' : 'gap-1.5 px-3.5 py-2.5'}`}
      style={phone ? undefined : { left: EDGE, bottom: EDGE, width: trackerWidth(w, h) }}
    >
      <div className="flex items-center justify-between gap-3">
        {!phone && (
          <span className="flex min-w-0 items-center gap-2 text-[13.5px] font-bold text-ink">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-ntf-red" />
            <span className="truncate" data-testid="batch-chip">
              {t('Batch {batch}', { batch: BATCH_ID })}
            </span>
          </span>
        )}
        <PlaybackControls phone={phone} />
      </div>
      <ol className="flex">
        {STAGES.map((s, i) => {
          const spots = HOTSPOTS.filter((x) => x.stageId === s.id);
          const n = spots.filter((x) => hotspotRecorded(x.id, released)).length;
          const last = events.filter((e) => e.stageId === s.id).at(-1);
          const done = n === spots.length;
          return (
            <li key={s.id} className={`relative min-w-0 flex-1 ${phone ? 'px-0.5' : ''}`}>
              {/* The line runs between two circles, so it never crosses a number. */}
              {i > 0 && <span aria-hidden="true" className={`absolute left-[calc(-50%+18px)] h-0.5 w-[calc(100%-36px)] ${small ? 'top-[14px]' : 'top-[18px]'} ${n ? 'bg-ntf-green' : 'bg-slate-300'}`} />}
              <button
                type="button"
                id={`stage-${s.id}`}
                title={t('{n} of {total} checkpoints recorded', { n, total: spots.length })}
                aria-current={active === s.id ? 'step' : undefined}
                onClick={() => appStore.getState().goStage(s.id)}
                className={`flex min-h-11 flex-col items-center rounded-xl text-center hover:bg-slate-200/50 aria-[current=step]:bg-emerald-50 aria-[current=step]:ring-1 aria-[current=step]:ring-ntf-green ${phone ? 'mx-auto min-w-14 max-w-full px-1.5' : 'w-full px-0.5'} ${small ? 'py-[3px]' : 'py-[5px]'}`}
              >
                <span
                  className={`relative grid place-items-center rounded-full text-[12px] font-bold ${small ? 'h-[22px] w-[22px]' : 'h-[26px] w-[26px]'} ${
                    done ? 'bg-ntf-green text-white' : n ? 'border-2 border-ntf-green bg-white text-ntf-green' : 'border-2 border-dashed border-slate-400 bg-white text-slate-600'
                  }`}
                >
                  {done ? '✓' : s.index}
                  {here === s.id && (
                    <span className="absolute -right-2 -top-1 flex rounded-full bg-white p-px">
                      <BatchDot label={t('The batch is here')} />
                    </span>
                  )}
                </span>
                <span className={`font-semibold text-ink ${phone ? 'whitespace-nowrap text-[11px] leading-[1.2] tracking-tight' : 'max-w-full truncate text-[13px] leading-tight'}`}>{t(s.name)}</span>
                {!phone && <span className="max-w-full truncate text-[11.5px] leading-tight tabular-nums text-slate-600">{last ? formatShort(last.recordedAt) : t('Waiting')}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** One simulation clock: Pause, 1×, 2×, a single Next event while paused, and Replay. */
function PlaybackControls({ phone }: { phone: boolean }) {
  const speed = useApp((s) => s.speed);
  const allHappened = useApp((s) => isComplete(s.emitted)); // nothing left to step to, even if a save is still on its way
  const t = useT();
  const st = appStore.getState();
  const size = 'h-9 whitespace-nowrap text-[13px] font-bold';
  return (
    <div className={`flex shrink-0 items-center gap-1.5 ${phone ? 'w-full justify-between' : ''}`}>
      <div role="group" aria-label={t('Simulation speed')} className="flex overflow-hidden rounded-full bg-white ring-1 ring-slate-300">
        {SPEEDS.map(({ s, label, name }) => (
          <button key={s} type="button" aria-pressed={speed === s} aria-label={t(name)} onClick={() => st.setSpeed(s)} className={`${size} min-w-11 px-3 text-ink hover:bg-slate-100 aria-pressed:bg-ntf-green aria-pressed:text-white`}>
            {s === 0 ? t(label) : label}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => st.nextEvent()}
        disabled={speed !== 0 || allHappened}
        title={speed !== 0 ? t('Pause first to step one event at a time') : undefined}
        aria-describedby={speed !== 0 ? 'next-event-hint' : undefined}
        className={`${size} rounded-full bg-white px-3 text-ink ring-1 ring-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {t('Next event')}
      </button>
      <span id="next-event-hint" className="sr-only">
        {t('Pause first to step one event at a time')}
      </span>
      <button type="button" onClick={() => st.replay()} aria-label={t('Replay journey')} title={t('Replay journey')} className={`${size} ${allHappened && !phone ? 'px-3' : 'w-11'} rounded-full bg-white text-ink ring-1 ring-slate-300 hover:bg-slate-100`}>
        ↺{allHappened && !phone && ` ${t('Replay journey')}`}
      </button>
    </div>
  );
}
