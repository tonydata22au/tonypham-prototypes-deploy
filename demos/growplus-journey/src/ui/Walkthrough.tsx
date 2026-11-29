import { useEffect, useRef, type ReactNode } from 'react';
import { BATCH_ID, EVENTS } from '../data/fixture';
import { msg } from '../i18n';
import { WALK, beatAt, rateAt, stepSeconds, type Tech, type WalkStep } from '../scene/walkthrough';
import { onFrame } from '../sim/frame';
import { appStore, useApp } from '../store';
import { useT } from './useT';
import { useViewport } from './useViewport';

const KEY = 'growplus-tour-done';

/** Whether this viewer has watched or skipped the walkthrough. Storage can be blocked, so failures count as "not done". */
export function walkDone(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function markWalkDone() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // Private windows can refuse storage; the walkthrough simply plays again next time.
  }
}

const svg = (body: ReactNode, size = 26) => (
  <svg viewBox="0 0 32 32" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {body}
  </svg>
);

const ICONS: Record<WalkStep['icon'], ReactNode> = {
  farm: svg(<><path d="M4 14L16 6l12 8v14H4z" /><path d="M12 28v-8h8v8M4 14h24" /><path d="M13 20l6 8M19 20l-6 8" /></>),
  mixer: svg(<><path d="M8 6h16v14a8 8 0 0 1-16 0z" /><path d="M16 3v15M11 18h10" /></>),
  heat: svg(<><path d="M16 4c4 5 6 8 6 12a6 6 0 0 1-12 0c0-2 1-4 2.5-5.5C13 13 14 14 15 14c0-4 0-7 1-10z" /><path d="M4 28h24" /></>),
  carton: svg(<><path d="M10 9l3-5h6l3 5v19H10z" /><path d="M10 9h12M13 4l3 5 3-5" /><rect x="13" y="17" width="6" height="6" /></>),
  van: svg(<><path d="M3 10h16v11H3zM19 13h5l5 5v3H19z" /><circle cx="8" cy="23" r="2.5" fill="currentColor" /><circle cx="24" cy="23" r="2.5" fill="currentColor" /><path d="M6 14h6" /></>),
  phone: svg(<><rect x="9" y="3" width="14" height="26" rx="3" /><path d="M13 7h6" /><path d="M12.5 17l2.5 2.5 4.5-5" /></>),
};
const ICON_UI = {
  close: svg(<path d="M8 8l16 16M24 8L8 24" />, 22),
  prev: svg(<path d="M20 7l-9 9 9 9" />, 22),
  next: svg(<path d="M12 7l9 9-9 9" />, 22),
  play: svg(<path d="M10 6l16 10-16 10z" fill="currentColor" />, 22),
  pause: svg(<><path d="M11 7v18M21 7v18" strokeWidth="4" /></>, 22),
  again: svg(<><path d="M7 16a9 9 0 1 0 3-6.7" /><path d="M6 5v5h5" /></>, 22),
};

const chip = (body: ReactNode) => svg(body, 15);
/** Technology chips under a caption: icon and a short name. */
const TECH: Record<Tech, { label: string; icon: ReactNode }> = {
  rfid: { label: msg('RFID tag'), icon: chip(<><path d="M10 22a8 8 0 0 1 0-12M6 26a14 14 0 0 1 0-20M22 22a8 8 0 0 0 0-12M26 26a14 14 0 0 0 0-20" /><circle cx="16" cy="16" r="2.5" fill="currentColor" /></>) },
  sensor: { label: msg('Sensor'), icon: chip(<><path d="M14 4h4v15a5 5 0 1 1-4 0z" /><path d="M16 12v9" /></>) },
  scale: { label: msg('Scale'), icon: chip(<><path d="M5 24h22l-3-12H8z" /><path d="M12 8h8M16 4v8" /></>) },
  lab: { label: msg('Lab test'), icon: chip(<><path d="M12 4h8M13 4v8L6 26h20l-7-14V4" /><path d="M10 19h12" /></>) },
  label: { label: msg('Label scan'), icon: chip(<><path d="M5 8v16M9 8v16M13 8v16M18 8v16M21 8v16M26 8v16" /></>) },
  qr: { label: msg('QR code'), icon: chip(<><rect x="5" y="5" width="8" height="8" /><rect x="19" y="5" width="8" height="8" /><rect x="5" y="19" width="8" height="8" /><path d="M19 19h3v3h-3zM24 24h3v3h-3z" fill="currentColor" /></>) },
  wms: { label: msg('Warehouse system'), icon: chip(<><path d="M4 12l12-7 12 7v15H4z" /><path d="M9 27v-9h14v9M9 22h14" /></>) },
  cloud: { label: msg('Product cloud'), icon: chip(<path d="M9 24a6 6 0 0 1-.5-12A8 8 0 0 1 24 11a6.5 6.5 0 0 1-1 13z" />) },
};
const BATCH_EVENTS = EVENTS.filter((e) => e.batchId === BATCH_ID).map((e) => e.eventId);

/** Play one step from its start. Going to an earlier step restarts the batch there. */
export function goStep(i: number) {
  appStore.getState().startWalk(Math.max(0, Math.min(WALK.length - 1, i)));
}

/** Jump to the previous or next caption; past either end of a step, into the next or previous step. */
export function goBeat(dir: 1 | -1) {
  const s = appStore.getState();
  if (!s.walk) return;
  const step = WALK[s.walk.step];
  const j = step.beats.findLastIndex((b) => b.s <= s.simSec + 1e-6) + dir;
  if (j >= 0 && j < step.beats.length) return s.seek(step.beats[j].s);
  if (dir > 0 && s.walk.step < WALK.length - 1) return goStep(s.walk.step + 1);
  if (dir < 0 && s.walk.step > 0) {
    const prev = WALK[s.walk.step - 1];
    goStep(s.walk.step - 1);
    appStore.getState().seek(prev.beats[prev.beats.length - 1].s);
  }
}

/** Whole minutes the walkthrough takes when played through. */
const MINUTES = Math.round(WALK.reduce((sum, w) => sum + stepSeconds(w), 0) / 60);

/** End the tour and point at the markers, so the viewer knows where to click next. */
function exploreYourself() {
  appStore.getState().endWalk();
  // Pulse once the camera has settled on the whole landscape, so every marker is in place.
  setTimeout(
    () =>
      document.querySelectorAll('.pin').forEach((p) => {
        p.classList.remove('pulse');
        void (p as HTMLElement).offsetWidth;
        p.classList.add('pulse');
      }),
    1100,
  );
}

/** The guided walkthrough: the camera rides with one batch from its ingredients to the shopper. Icons only. */
export function Walkthrough() {
  const walk = useApp((s) => s.walk);
  const tenths = useApp((s) => Math.round(s.simSec * 10)); // progress bar: ten updates a second
  const released = useApp((s) => s.released);
  const t = useT();
  const float = useViewport().w >= 640; // tablets and desktops: the caption floats beside the part; phones keep it at the bottom
  const playRef = useRef<HTMLButtonElement>(null);
  const active = !!walk;
  // Focus follows the walkthrough: onto its play button when it opens, back to "Watch the journey" when it closes.
  useEffect(() => {
    if (!active) return;
    playRef.current?.focus();
    return () => document.getElementById('watch-journey')?.focus();
  }, [active]);

  // While playing, the walkthrough owns the batch clock: each step replays its window at its own pace.
  useEffect(
    () =>
      onFrame((dt) => {
        const s = appStore.getState();
        if (!s.walk?.playing) return;
        const step = WALK[s.walk.step];
        const real = Math.min(dt, 0.1);
        const next = Math.min(step.to, s.simSec + real * rateAt(step, s.simSec));
        s.seek(next, real);
        if (next < step.to) return;
        if (s.walk.step < WALK.length - 1) s.setWalk({ step: s.walk.step + 1, playing: true });
        else s.setWalk({ step: s.walk.step, playing: false });
      }),
    [],
  );

  if (!walk) return null;
  const st = appStore.getState();
  const sim = tenths / 10;
  const atEnd = !walk.playing && walk.step === WALK.length - 1 && sim >= WALK[WALK.length - 1].to;
  const btn = 'grid h-11 w-11 shrink-0 place-items-center rounded-full text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ntf-yellow disabled:opacity-40';
  const step = WALK[walk.step];
  const beat = beatAt(step, sim);
  const beatIndex = step.beats.indexOf(beat);
  const saved = BATCH_EVENTS.filter((id) => released.includes(id)).length;
  const words = (
    <>
      <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ntf-yellow">
        {t('Step {n} of {total}', { n: walk.step + 1, total: WALK.length })} · {t(step.title)}
      </p>
      <h2 className={`mt-1 font-extrabold leading-tight ${float ? 'text-[21px]' : 'text-[24px]'}`} data-testid="walk-title">
        {t(beat.title)}
      </h2>
      <p className={`mt-1.5 leading-relaxed text-white/90 ${float ? 'text-[15px]' : 'text-[15.5px]'}`}>{t(beat.body)}</p>
      {beat.tech && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={t('Technology used')}>
          {beat.tech.map((k) => (
            <li key={k} className="flex items-center gap-1.5 rounded-full bg-dairy-blue px-2.5 py-1 text-[12.5px] font-semibold">
              {TECH[k].icon}
              {t(TECH[k].label)}
            </li>
          ))}
        </ul>
      )}
      {atEnd && (
        <div className="mt-3 flex flex-wrap gap-2" data-testid="walk-end">
          <button type="button" onClick={() => goStep(0)} className="min-h-11 rounded-full bg-white/15 px-4 text-[14px] font-semibold text-white hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ntf-yellow">
            {t('Watch again')}
          </button>
          <button type="button" onClick={exploreYourself} className="min-h-11 rounded-full bg-ntf-yellow px-4 text-[14px] font-bold text-ink hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
            {t('Explore it yourself')}
          </button>
        </div>
      )}
    </>
  );
  const status = (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[11.5px] text-white/75">
      <span className="whitespace-nowrap rounded border border-ntf-yellow/70 px-1.5 py-0.5 font-bold uppercase tracking-wide text-ntf-yellow">{t('Simulated batch data')}</span>
      <span className="flex items-center gap-2" title={t('Each dot is one record of batch {batch} saved in the product cloud.', { batch: BATCH_ID })}>
        {t('Records')}
        <span className="flex gap-[2px]" aria-hidden="true">
          {BATCH_EVENTS.map((id, i) => (
            <span key={id} className={`h-1.5 w-1.5 rounded-full ${i < saved ? 'bg-ntf-yellow' : 'bg-white/25'}`} />
          ))}
        </span>
        <span data-testid="walk-records">{saved}/{BATCH_EVENTS.length}</span>
      </span>
      <span className="whitespace-nowrap">{t('About {n} min', { n: MINUTES })}</span>
    </div>
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-50" data-testid="walkthrough">
      {float && (
        // The Viewer moves this bubble every frame so it sits beside the part being explained, joined by a line.
        <section
          key="bubble"
          id="walk-caption"
          data-float="1"
          aria-live="polite"
          className="walk-bubble pointer-events-auto absolute left-0 top-0 w-[300px] rounded-2xl bg-ink/[0.93] p-3.5 text-white shadow-2xl ring-1 ring-white/15 lg:w-[340px]"
          data-testid="walk-caption"
        >
          {words}
          <span className="walk-leader" aria-hidden="true">
            <span className="walk-anchor" />
          </span>
        </section>
      )}
      <div id="walk-bar" className="absolute inset-x-0 bottom-0 flex flex-col items-stretch gap-2 p-3 sm:items-center lg:flex-row lg:justify-center lg:gap-3">
        {!float && (
          // Phones: the caption stays a card above the controls, so it never covers the small scene.
          <section key="card" id="walk-caption" data-float="0" aria-live="polite" className="pointer-events-auto w-full rounded-2xl bg-ink/85 p-4 text-white shadow-2xl ring-1 ring-white/15 backdrop-blur" data-testid="walk-caption">
            {words}
            <div className="mt-3 border-t border-white/15 pt-2.5">{status}</div>
          </section>
        )}
        {float && <div className="pointer-events-auto rounded-2xl bg-ink/85 px-4 py-2.5 shadow-2xl ring-1 ring-white/15 backdrop-blur">{status}</div>}
        <div id="walk-controls" role="group" aria-label={t('Guided walkthrough')} className="pointer-events-auto flex max-w-full items-center gap-1 self-center overflow-x-auto rounded-full bg-ink/85 px-1.5 py-1.5 shadow-2xl ring-1 ring-white/15 backdrop-blur sm:gap-1.5 sm:px-2 sm:py-2">
          <button type="button" id="walk-close" className={btn} aria-label={t('Close the walkthrough')} title={t('Close the walkthrough')} onClick={() => st.endWalk()} data-testid="walk-close">
            {ICON_UI.close}
          </button>
          <button type="button" className={btn} aria-label={t('Previous caption')} title={t('Previous caption')} disabled={walk.step === 0 && beatIndex === 0} onClick={() => goBeat(-1)} data-testid="walk-prev">
            {ICON_UI.prev}
          </button>
          {/* Phones: a step menu instead of six icons, so every control keeps a 44 px target. */}
          <label className="relative flex min-h-11 min-w-0 flex-col justify-center px-1 text-center text-[13px] font-bold leading-tight text-white sm:hidden">
            <span aria-hidden="true">
              {t('Step {n} of {total}', { n: walk.step + 1, total: WALK.length })} ▾
            </span>
            <span className="block text-[11px] font-semibold text-white/70" aria-hidden="true">
              {beatIndex + 1}/{step.beats.length}
            </span>
            <select
              aria-label={t('Jump to step')}
              value={walk.step}
              onChange={(e) => goStep(Number(e.target.value))}
              className="absolute inset-0 cursor-pointer opacity-0"
              data-testid="walk-step-menu"
            >
              {WALK.map((w, i) => (
                <option key={w.icon} value={i}>
                  {t('Step {n} of {total}', { n: i + 1, total: WALK.length })} · {t(w.title)}
                </option>
              ))}
            </select>
          </label>
          <ol className="flex items-center gap-1.5 max-sm:hidden">
            {WALK.map((w, i) => {
              const active = i === walk.step;
              const done = i < walk.step || (active && atEnd);
              const progress = active ? Math.max(0, Math.min(1, (sim - w.from) / (w.to - w.from))) : done ? 1 : 0;
              return (
                <li key={w.icon}>
                  <button
                    type="button"
                    aria-label={t(w.label)}
                    title={t(w.title)}
                    aria-current={active ? 'step' : undefined}
                    onClick={() => goStep(i)}
                    className={`relative grid h-14 w-14 place-items-center overflow-hidden rounded-2xl transition-colors ${
                      active ? 'bg-ntf-yellow text-ink' : done ? 'bg-ntf-green text-white' : 'bg-white/10 text-white/80 hover:bg-white/20'
                    }`}
                    data-testid={`walk-step-${i + 1}`}
                  >
                    {ICONS[w.icon]}
                    <span aria-hidden="true" className="absolute left-1.5 top-0.5 text-[11px] font-black">
                      {i + 1}
                    </span>
                    <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1.5 bg-black/20">
                      <span className={`block h-full ${active ? 'bg-ntf-green' : 'bg-ntf-yellow'}`} style={{ width: `${progress * 100}%` }} />
                      {/* One tick per caption, so the viewer can see how many are left in the step. */}
                      {w.beats.slice(1).map((b) => (
                        <span key={b.s} className="absolute top-0 h-full w-px bg-ink/40" style={{ left: `${((b.s - w.from) / (w.to - w.from)) * 100}%` }} />
                      ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            className={`${btn} bg-ntf-green hover:bg-ntf-green-dark`}
            aria-label={atEnd ? t('Watch again') : walk.playing ? t('Pause the walkthrough') : t('Play the walkthrough')}
            title={atEnd ? t('Watch again') : walk.playing ? t('Pause the walkthrough') : t('Play the walkthrough')}
            onClick={() => (atEnd ? goStep(0) : st.setWalk({ step: walk.step, playing: !walk.playing }))}
            ref={playRef}
            data-testid="walk-play"
          >
            {atEnd ? ICON_UI.again : walk.playing ? ICON_UI.pause : ICON_UI.play}
          </button>
          <button type="button" className={btn} aria-label={t('Next caption')} title={t('Next caption')} disabled={atEnd || (walk.step === WALK.length - 1 && beatIndex === step.beats.length - 1)} onClick={() => goBeat(1)} data-testid="walk-next">
            {ICON_UI.next}
          </button>
        </div>
      </div>
    </div>
  );
}
