import { retryCloud } from '../cloud';
import { STAGES, stageById } from '../data/fixture';
import { formatShort, formatTime } from '../data/format';
import type { StageId } from '../data/types';
import { scenarioNowMs } from '../sim/clock';
import { appStore, panelSize, stageInView, useApp } from '../store';
import { MainMenu } from './IconDock';
import { Icon } from './icons';
import { SearchBox } from './SearchBox';
import { CAMERA_WIDTH, DOCK_WIDTH, EDGE, GAP, cameraRight, headerHeight, isPhone } from './sizes';
import { useT } from './useT';
import { useViewport } from './useViewport';

/** The white bar at the top: brand, search, site, the "simulated" label with the story time, language, and the walkthrough. */
export function Header() {
  const t = useT();
  const { w, h } = useViewport();
  const phone = isPhone(w, h);
  return (
    <header id="app-header" className={`walk-hide absolute inset-x-0 top-0 z-[46] flex items-center border-b border-slate-200 bg-white shadow-sm ${phone ? 'gap-1.5 px-2.5' : 'gap-4 px-4'}`} style={{ minHeight: headerHeight(w, h) }}>
      <div className="flex shrink-0 items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-ntf-green text-[15px] font-black text-white" aria-hidden="true">
          N
        </span>
        <div className={w >= 900 && !phone ? 'leading-tight' : 'sr-only'}>
          <span className="block text-[15px] font-extrabold tracking-[0.1em] text-ntf-green">NUTIFOOD</span>
          <h1 className="text-[12.5px] font-semibold text-slate-700">{t('GrowPLUS+ milk journey')}</h1>
        </div>
      </div>
      {!phone && <SearchBox compact={w < 1024} />}
      {w >= 1280 && !phone && <SiteSelect />}
      <div className={`flex items-center ${phone ? 'min-w-0 flex-1 gap-0.5' : 'ml-auto shrink-0 gap-3'}`}>
        <StoryTime phone={phone} long={w >= 1024} />
        {!phone && <LangSwitch />}
        <button
          type="button"
          id="watch-journey"
          aria-label={t('Watch the journey')}
          onClick={() => appStore.getState().startWalk(0)}
          className={`shrink-0 whitespace-nowrap rounded-full bg-ntf-green font-bold text-white hover:bg-ntf-green-dark ${phone ? 'ml-auto h-10 w-10 text-[13px]' : 'min-h-10 px-4 text-[14px]'}`}
        >
          ▶{!phone && ` ${t('Watch the journey')}`}
        </button>
        {phone && <SearchBox compact />}
        {phone && (
          <MainMenu>
            <LangSwitch />
          </MainMenu>
        )}
      </div>
      <CloudError />
    </header>
  );
}

/** Always on screen: this data is simulated, and what time it is in the story. */
function StoryTime({ phone, long }: { phone: boolean; long: boolean }) {
  const t = useT();
  const released = useApp((s) => s.released);
  const halfSec = useApp((s) => Math.floor(s.simSec * 2)); // re-render twice a second, not every frame
  const now = scenarioNowMs(halfSec / 2, released);
  const label = t('Story time {time}', { time: formatTime(now) });
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-2xl bg-ntf-yellow/25 px-3 py-1 ring-1 ring-ntf-yellow" title={label} data-testid="scenario-status">
      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-amber-500 max-sm:hidden" />
      <span className="min-w-0 leading-tight">
        <span className="block text-[12px] font-bold leading-[1.15] text-ink" data-testid="simulated-badge">
          {t('Simulated batch data')}
        </span>
        <span className="block whitespace-nowrap text-[11.5px] tabular-nums text-slate-700" data-testid="story-time">
          {phone ? formatShort(now) : long ? label : formatTime(now)}
        </span>
      </span>
    </div>
  );
}

function LangSwitch() {
  const t = useT();
  const lang = useApp((s) => s.lang);
  return (
    <div role="group" aria-label={t('Language')} className="flex w-fit shrink-0 overflow-hidden rounded-full bg-white ring-1 ring-slate-300" data-testid="lang-switch">
      {(['en', 'vi'] as const).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={lang === l}
          aria-label={l === 'en' ? 'English' : 'Tiếng Việt'}
          onClick={() => appStore.getState().setLang(l)}
          className="min-h-9 min-w-10 px-2 text-[13px] font-bold text-slate-700 hover:bg-slate-100 aria-pressed:bg-ink aria-pressed:text-white"
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/** Goes to one of the five sites. A native list sits on top of the two-line label, so every keyboard and phone knows it. */
function SiteSelect() {
  const t = useT();
  const active = useApp(stageInView);
  const site = active && stageById(active);
  const st = appStore.getState();
  return (
    <div className="relative flex h-11 w-[232px] shrink-0 min-[1400px]:w-[300px] items-center gap-2.5 rounded-xl border border-slate-300 bg-white px-2.5 has-focus-visible:outline-3 has-focus-visible:outline-dairy-blue">
      <span aria-hidden="true" className="grid h-7 min-w-7 shrink-0 place-items-center rounded-lg bg-ntf-green px-1.5 text-[12px] font-bold text-white">
        {site ? site.index : `1–${STAGES.length}`}
      </span>
      <span aria-hidden="true" className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[13px] font-bold text-ink">{site ? t(site.name) : t('Whole journey')}</span>
        <span className="block truncate text-[11.5px] text-slate-600">{site ? t(site.site) : t('Farm to phone')}</span>
      </span>
      <span className="text-slate-600">
        <Icon name="down" size={16} />
      </span>
      <select
        aria-label={t('Go to a site')}
        title={site ? t(site.place) : undefined}
        value={active ?? ''}
        onChange={(e) => (e.target.value ? st.goStage(e.target.value as StageId) : st.resetView())}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        <option value="">{t('Whole journey')}</option>
        {STAGES.map((s) => (
          <option key={s.id} value={s.id}>
            {s.index} · {t(s.name)}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Says which records the product cloud has not saved: below the number cards, clear of the dock and the side panel. A full page shows it above its own title instead. */
export function CloudError({ inPage = false }: { inPage?: boolean }) {
  const t = useT();
  const { w, h } = useViewport();
  const cloud = useApp((s) => s.cloud);
  const panel = useApp(panelSize);
  const onPage = useApp((s) => !!s.page);
  if (cloud.state !== 'error' || inPage !== onPage) return null;
  const place = inPage
    ? undefined
    : isPhone(w, h)
    ? { left: GAP, right: GAP, top: `calc(100% + ${GAP}px)` }
    : { left: EDGE + DOCK_WIDTH + GAP, right: cameraRight(w, h, panel !== 'none') + CAMERA_WIDTH + GAP, top: `calc(100% + var(--kpi-h) + ${2 * GAP}px)` };
  return (
    <div role="alert" className={`${inPage ? 'mb-4' : 'absolute shadow-lg'} flex max-w-[640px] items-center gap-3 rounded-xl border-2 border-red-300 bg-white px-3 py-2 text-[13px] text-ink`} style={place} data-testid="cloud-error">
      <p className="flex-1">
        <b>{t('Not saved to the product cloud.')}</b> {cloud.message.map((m) => t(m.en, m.vars)).join(' ')}
        {cloud.unsent === 1 && ` ${t('1 new record is waiting.')}`}
        {cloud.unsent > 1 && ` ${t('{n} new records are waiting.', { n: cloud.unsent })}`} {t('The records saved earlier stay on screen.')}
      </p>
      <button type="button" onClick={retryCloud} className="min-h-9 shrink-0 rounded-lg bg-ntf-green px-3 text-sm font-bold text-white hover:bg-ntf-green-dark">
        {t('Try again now')}
      </button>
    </div>
  );
}
