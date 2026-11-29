import type { ReactNode } from 'react';
import { msg } from '../i18n';
import { appStore, useApp, type Shot } from '../store';
import { GAP, drawerBox } from './sizes';
import { useViewport } from './useViewport';
import { useT } from './useT';

const LADDER: Array<{ shot: Shot; label: string; aria: string }> = [
  { shot: 'close', label: msg('Close-up'), aria: msg('Close-up shot: the parts of the machine') },
  { shot: 'medium', label: msg('Medium wide'), aria: msg('Medium wide shot: the machine and what is around it') },
  { shot: 'wide', label: msg('Wide'), aria: msg('Wide shot: the whole stage') },
  { shot: 'all', label: msg('All'), aria: msg('Fit all: the whole landscape') },
];

const icon = (body: ReactNode, size = 24) => (
  <svg viewBox="0 0 32 32" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {body}
  </svg>
);

/**
 * Floating controls at the lower right, as on a product explorer: the cloud (learn how the connected
 * chain works), play (the guided walkthrough), then zoom. Zoom snaps between shots; the ladder shows
 * where you are and jumps straight to a shot.
 */
export function CameraControls() {
  const shot = useApp((s) => s.shot);
  const sheetOpen = useApp((s) => s.drawerOpen || !!s.trace);
  const { w, h } = useViewport();
  const box = drawerBox(w, h);
  // On narrow screens the inspector is a bottom sheet: the controls ride above it so they stay reachable.
  const compact = sheetOpen && box.side === 'bottom'; // only +, All and − fit above the sheet
  const bottom = compact ? `calc(var(--bar-h) + ${box.height + GAP}px)` : `calc(var(--bar-h) + ${GAP}px)`;
  const t = useT();
  const st = appStore.getState();
  const round = 'grid h-12 w-12 place-items-center rounded-full bg-white shadow-lg ring-1 ring-slate-200 hover:scale-105 transition-transform';
  const step = 'grid h-10 w-full place-items-center text-[22px] font-bold text-slate-600 hover:bg-slate-50 hover:text-ink';
  return (
    <div id="camera-controls" role="group" aria-label={t('Camera shots')} className="walk-hide absolute z-20 flex w-14 flex-col items-center gap-2.5 sm:w-[104px]" style={{ right: GAP, bottom }}>
      <button type="button" className={`${round} text-dairy-blue max-sm:hidden ${compact ? 'hidden' : ''}`} aria-label={t('How the connected supply chain works')} title={t('How the connected supply chain works')} onClick={() => st.openLearn('build')}>
        {icon(<path d="M9 24a6 6 0 0 1-.5-12A8 8 0 0 1 24 11a6.5 6.5 0 0 1-1 13z" />, 28)}
      </button>
      <button type="button" className={`${round} text-ntf-green ring-2 ring-ntf-green ${compact ? 'hidden' : ''}`} aria-label={t('Watch the journey')} title={t('Watch the journey')} onClick={() => st.startWalk(0)}>
        {icon(<><circle cx="16" cy="16" r="12" /><path d="M13 10.5l9 5.5-9 5.5z" fill="currentColor" /></>, 30)}
      </button>
      <div className="flex w-full flex-col overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-slate-200">
        <button type="button" className={step} aria-label={t('Zoom in one shot')} onClick={() => st.stepShot(1)}>
          +
        </button>
        {LADDER.map((l) => (
          <button
            key={l.shot}
            type="button"
            aria-pressed={shot === l.shot}
            aria-label={t(l.aria)}
            onClick={() => (l.shot === 'all' ? st.fitAll() : st.setShot(l.shot))}
            className={`min-h-8 w-full border-t border-slate-100 px-1 text-[11.5px] font-semibold leading-tight text-slate-600 hover:bg-slate-50 aria-pressed:bg-ntf-green aria-pressed:text-white max-sm:hidden ${compact && l.shot !== 'all' ? 'hidden' : ''}`}
          >
            {t(l.label)}
          </button>
        ))}
        <button type="button" className={`${step} border-t border-slate-100`} aria-label={t('Zoom out one shot')} onClick={() => st.stepShot(-1)}>
          −
        </button>
      </div>
      <button type="button" className={`min-h-9 w-full whitespace-nowrap rounded-full bg-white px-1 text-[11.5px] font-semibold text-slate-700 shadow-lg ring-1 ring-slate-200 hover:bg-slate-50 max-sm:hidden ${compact ? 'hidden' : ''}`} onClick={() => st.resetView()}>
        {t('Reset view')}
      </button>
    </div>
  );
}
