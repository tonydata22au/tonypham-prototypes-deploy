import { retryCloud } from '../cloud';
import { BATCH_ID, EVENTS } from '../data/fixture';
import { formatTime } from '../data/format';
import { msg } from '../i18n';
import { isComplete, scenarioNowMs, type Speed } from '../sim/clock';
import { appStore, useApp } from '../store';
import { GAP, LIST_WIDTH, drawerBox } from './sizes';
import { useT, tx } from './useT';
import { useViewport } from './useViewport';

const CLOUD_LABEL = { connecting: msg('Connecting…'), local: msg('Built-in records'), ok: msg('Product cloud: saved'), error: msg('Product cloud: not saved') };
const CLOUD_TITLE = {
  connecting: msg('Asking whether a product cloud answers on this server.'),
  local: msg('No product cloud on this server, so the demo uses its built-in records.'),
  ok: msg('Each record on screen is saved in the product cloud (the local Pages Function).'),
  error: msg('The product cloud did not save the newest records. Records saved earlier stay on screen.'),
};

const BATCH_EVENT_IDS = EVENTS.filter((e) => e.batchId === BATCH_ID).map((e) => e.eventId);

const SPEEDS: Array<{ s: Speed; label: string; name: string }> = [
  { s: 0, label: msg('Pause'), name: msg('Pause') },
  { s: 1, label: '1×', name: msg('Play at normal speed') },
  { s: 2, label: '2×', name: msg('Play at double speed') },
];

/** The brand bar, laid out like a product site: wordmark left, a few text links and one pill action right. */
export function Header() {
  const aiLens = useApp((s) => s.aiLens);
  const cloud = useApp((s) => s.cloud);
  const tracing = useApp((s) => !!s.trace);
  const lang = useApp((s) => s.lang);
  const t = useT();
  const st = appStore.getState();
  const link =
    'min-h-10 whitespace-nowrap rounded-md px-2.5 text-[14.5px] font-bold text-white underline-offset-[6px] decoration-[3px] decoration-ntf-yellow hover:underline aria-pressed:underline';

  return (
    <header id="app-header" className="walk-hide absolute inset-x-0 top-0 z-30 flex min-h-16 flex-wrap items-center gap-x-5 gap-y-1 bg-ntf-green px-5 py-2 text-white shadow-md">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-white text-[13px] font-black" aria-hidden="true">
          N
        </span>
        <div className="leading-tight">
          <span className="block text-[17px] font-extrabold tracking-[0.1em]">NUTIFOOD</span>
          <h1 className="text-[12.5px] font-semibold text-white/90">{t('GrowPLUS+ milk journey')}</h1>
        </div>
      </div>
      <nav aria-label={t('Main')} className="ml-auto flex flex-wrap items-center justify-end gap-x-1 gap-y-1">
        <button type="button" aria-pressed={tracing} onClick={() => (tracing ? st.endTrace() : st.startTrace())} className={link} id="trace-toggle" data-testid="trace-toggle">
          {tracing ? t('Exit recall trace') : t('Recall trace')}
        </button>
        <button type="button" aria-pressed={aiLens} onClick={() => st.toggleAi()} className={link}>
          ✦ {t('AI ideas')}
        </button>
        <button type="button" onClick={() => st.openLearn('build')} className={link}>
          {t('Learn')}
        </button>
        <div role="group" aria-label={t('Language')} className="mx-1.5 flex overflow-hidden rounded-full border-2 border-white/80" data-testid="lang-switch">
          {(['en', 'vi'] as const).map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              aria-pressed={lang === l}
              aria-label={l === 'en' ? 'English' : 'Tiếng Việt'}
              onClick={() => st.setLang(l)}
              className="min-h-8 min-w-10 px-2 text-[13px] font-bold text-white hover:bg-white/15 aria-pressed:bg-white aria-pressed:text-ntf-green"
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        <button type="button" id="watch-journey" onClick={() => st.startWalk(0)} className="min-h-10 whitespace-nowrap rounded-full bg-white px-4 text-[14.5px] font-bold text-ntf-green shadow-sm hover:bg-ntf-yellow hover:text-ink">
          ▶ {t('Watch the journey')}
        </button>
      </nav>
      {cloud.state === 'error' && (
        <div role="alert" className="absolute left-1/2 top-full mt-14 flex w-[min(640px,calc(100%-24px))] -translate-x-1/2 items-center gap-3 rounded-xl border-2 border-red-300 bg-white px-3 py-2 text-[13px] text-ink shadow-lg" data-testid="cloud-error">
          <p className="flex-1">
            <b>{t('Not saved to the product cloud.')}</b> {cloud.message.map((m) => t(m.en, m.vars)).join(' ')}
            {cloud.unsent === 1 && ` ${t('1 new record is waiting.')}`}
            {cloud.unsent > 1 && ` ${t('{n} new records are waiting.', { n: cloud.unsent })}`} {t('The records saved earlier stay on screen.')}
          </p>
          <button type="button" onClick={retryCloud} className="min-h-9 shrink-0 rounded-lg bg-ntf-green px-3 text-sm font-bold text-white hover:bg-ntf-green-dark">
            {t('Try again now')}
          </button>
        </div>
      )}
    </header>
  );
}

/** Where the batch stands, always on screen: simulated-data label, batch, cloud status, story time and record count. */
export function StatusHud() {
  const released = useApp((s) => s.released);
  const halfSec = useApp((s) => Math.floor(s.simSec * 2)); // re-render twice a second, not every frame
  const cloud = useApp((s) => s.cloud);
  const panelOpen = useApp((s) => s.drawerOpen || !!s.trace);
  const { w, h } = useViewport();
  const t = useT();
  const now = scenarioNowMs(halfSec / 2, released);
  const box = drawerBox(w, h);
  const webgl = useApp((s) => s.webgl);
  const left = (webgl === 'failed' ? LIST_WIDTH + GAP * 2 : 0) + (panelOpen && box.side === 'left' ? box.width + GAP : GAP);

  return (
    <div
      className="walk-hide pointer-events-none absolute z-20 flex flex-wrap items-center gap-1.5"
      style={{ top: `calc(var(--header-h) + ${GAP}px)`, left, maxWidth: `calc(100% - ${left + (w >= 640 ? 232 : 80)}px)` }}
      data-testid="scenario-status"
    >
      <span className="rounded-md border-2 border-ink bg-ntf-yellow px-2 py-0.5 text-[11.5px] font-extrabold uppercase tracking-wide text-ink shadow-sm" data-testid="simulated-badge">
        {t('Simulated batch data')}
      </span>
      <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[12.5px] font-bold text-ntf-red shadow-sm ring-1 ring-slate-200" data-testid="batch-chip">
        {t('Batch {batch}', { batch: BATCH_ID })}
      </span>
      <span
        className="pointer-events-auto flex items-center gap-1.5 rounded-md bg-white px-2 py-0.5 text-[12px] font-semibold text-ink shadow-sm ring-1 ring-slate-200"
        title={t(CLOUD_TITLE[cloud.state])}
        data-testid="cloud-status"
        data-state={cloud.state}
      >
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${cloud.state === 'ok' ? 'bg-ntf-green' : cloud.state === 'error' ? 'bg-red-500' : 'bg-slate-400'}`} />
        {t(CLOUD_LABEL[cloud.state])}
      </span>
      <span className="rounded-md bg-white/95 px-2 py-0.5 text-[12px] text-ink shadow-sm ring-1 ring-slate-200 max-sm:hidden">
        {tx('Story time {time}', { time: <b className="font-semibold">{formatTime(now)}</b> })}
        <span className="mx-1.5 text-slate-400">·</span>
        <span data-testid="event-count" title={t('The two NutiMilk farm records are context and are not counted: their milk is not in this carton.')}>
          {t('{n} of {total} batch events recorded', { n: BATCH_EVENT_IDS.filter((id) => released.includes(id)).length, total: BATCH_EVENT_IDS.length })}
        </span>
      </span>
    </div>
  );
}

/** One simulation clock: Pause, 1×, 2×, a discrete Next event while paused, and Replay. Lives in the bottom bar. */
export function PlaybackControls() {
  const speed = useApp((s) => s.speed);
  const allHappened = useApp((s) => isComplete(s.emitted)); // nothing left to step to, even if a save is still on its way
  const t = useT();
  const st = appStore.getState();
  return (
    <div className="flex items-center gap-1.5 [&_button]:whitespace-nowrap">
      <div role="group" aria-label={t('Simulation speed')} className="flex overflow-hidden rounded-full ring-1 ring-slate-300">
        {SPEEDS.map(({ s, label, name }) => (
          <button
            key={s}
            type="button"
            aria-pressed={speed === s}
            aria-label={t(name)}
            onClick={() => st.setSpeed(s)}
            className="min-h-10 min-w-11 px-3 text-[13.5px] font-bold text-ink hover:bg-slate-100 aria-pressed:bg-ntf-green aria-pressed:text-white"
          >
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
        className="min-h-10 rounded-full px-3 text-[13.5px] font-bold text-ink ring-1 ring-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
      >
        {t('Next event')}
      </button>
      <span id="next-event-hint" className="sr-only">
        {t('Pause first to step one event at a time')}
      </span>
      <button type="button" onClick={() => st.replay()} aria-label={t('Replay journey')} title={t('Replay journey')} className="min-h-10 min-w-10 rounded-full px-3 text-[13.5px] font-bold text-ink ring-1 ring-slate-300 hover:bg-slate-100">
        ↺<span className="hidden xl:inline"> {t('Replay journey')}</span>
      </button>
    </div>
  );
}
