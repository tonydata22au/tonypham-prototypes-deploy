import { msg } from '../i18n';
import { appStore, panelSize, useApp, type Shot } from '../store';
import { CAMERA_WIDTH, GAP, cameraRight, isPhone, panelBox } from './sizes';
import { useT } from './useT';
import { useViewport } from './useViewport';

const LADDER: Array<{ shot: Shot; label: string; aria: string }> = [
  { shot: 'close', label: msg('Close-up'), aria: msg('Close-up shot: the parts of the machine') },
  { shot: 'medium', label: msg('Medium wide'), aria: msg('Medium wide shot: the machine and what is around it') },
  { shot: 'wide', label: msg('Wide'), aria: msg('Wide shot: the whole stage') },
  { shot: 'all', label: msg('All'), aria: msg('Fit all: the whole landscape') },
];

/** The camera pill: zoom moves one shot at a time, and the names jump straight to a shot. An open side panel pushes it left. */
export function CameraControls() {
  const t = useT();
  const { w, h } = useViewport();
  const shot = useApp((s) => s.shot);
  const panel = useApp(panelSize);
  const phone = isPhone(w, h);
  const open = panel !== 'none';
  const sheet = open && panelBox(w, h, false).side === 'bottom';
  const st = appStore.getState();
  const step = `grid w-full place-items-center text-[20px] font-bold leading-none text-slate-700 hover:bg-slate-100 focus-visible:-outline-offset-3 ${phone ? 'h-11' : 'h-9'}`;
  // On a phone only + and − fit: low, near the thumb, or at the top while a sheet covers the lower half.
  const place = phone ? { ...(sheet ? { top: `calc(var(--header-h) + ${GAP}px)` } : { bottom: `calc(var(--bar-top) + ${GAP}px)` }), width: 44 } : { top: `calc(var(--header-h) + ${GAP}px)`, width: CAMERA_WIDTH };
  return (
    <div id="camera-controls" role="group" aria-label={t('Camera shots')} className="hud panel walk-hide absolute z-20 flex flex-col divide-y divide-slate-200 overflow-hidden" style={{ right: cameraRight(w, h, open), ...place }}>
      <button type="button" className={step} aria-label={t('Zoom in one shot')} onClick={() => st.stepShot(1)}>
        +
      </button>
      {!phone &&
        LADDER.map((l) => (
          <button
            key={l.shot}
            type="button"
            aria-pressed={shot === l.shot}
            aria-label={t(l.aria)}
            onClick={() => (l.shot === 'all' ? st.fitAll() : st.setShot(l.shot))}
            className="min-h-8 w-full px-0.5 text-[11.5px] font-semibold leading-tight text-slate-700 hover:bg-slate-100 focus-visible:-outline-offset-3 aria-pressed:bg-ntf-green aria-pressed:text-white"
          >
            {t(l.label)}
          </button>
        ))}
      <button type="button" className={step} aria-label={t('Zoom out one shot')} onClick={() => st.stepShot(-1)}>
        −
      </button>
    </div>
  );
}
