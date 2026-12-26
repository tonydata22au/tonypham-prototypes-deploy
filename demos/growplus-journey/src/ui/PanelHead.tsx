import type { ReactNode, RefObject } from 'react';
import { hotspotById, stageById } from '../data/fixture';
import type { StageId } from '../data/types';
import { vehicleStage } from '../data/vehicles';
import { appStore } from '../store';
import { focusFirst } from './focus';
import { Icon, type IconName } from './icons';
import { isPhone } from './sizes';
import { useT } from './useT';
import { useViewport } from './useViewport';

/** Close the side panel and return keyboard focus to whatever opened it. */
export function closeInspector() {
  const s = appStore.getState();
  const { returnFocusId: back, selected, vehicle } = s;
  const stage = selected ? hotspotById(selected)!.stageId : vehicle && vehicleStage(vehicle, s.simSec);
  s.closeDrawer();
  // Opened from the checkpoint list: bring the list back so focus returns to the same item.
  if (back?.startsWith('list-')) s.toggleList(true);
  requestAnimationFrame(() => focusFirst([back, selected && `pin-${selected}`, selected && `list-${selected}`, vehicle && `row-${vehicle}`, stage && `stage-${stage}`]));
}

export const ICON_BUTTON = 'grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200';
export const PANEL_BUTTON = 'flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-2 text-[13px] font-semibold text-ink hover:bg-slate-200 disabled:cursor-not-allowed disabled:text-slate-500';

/** What sits between the head and the buttons. A phone on its side has no height to spare, so there the whole panel scrolls. */
export const PANEL_BODY = 'min-h-0 flex-1 overflow-y-auto focus-visible:-outline-offset-3 [@media(max-height:499px)]:flex-none';

/** The top of the side panel, the same for a checkpoint and a vehicle: its site, its name, one line about it, and its status. On a phone it takes one row less. */
export function PanelHead(p: { stageId: StageId; icon: IconName; name: string; titleRef: RefObject<HTMLHeadingElement | null>; line: ReactNode; pill: ReactNode; more: ReactNode; buttons?: ReactNode }) {
  const t = useT();
  const { w, h } = useViewport();
  const phone = isPhone(w, h);
  const stage = stageById(p.stageId)!;
  return (
    <div className="shrink-0 px-4 pb-3 pt-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[12px] font-bold text-slate-700" data-testid="inspector-stage">
            {stage.index} · {t(stage.name)}
          </span>
          {phone && p.pill}
        </div>
        <div className="flex gap-1">
          {p.buttons}
          <button type="button" aria-label={t('Close')} title={t('Close')} onClick={closeInspector} className={ICON_BUTTON} data-testid="inspector-close">
            <Icon name="close" size={18} />
          </button>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-3">
        {!phone && (
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-emerald-50 text-ntf-green">
            <Icon name={p.icon} size={27} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 id="inspector-title" ref={p.titleRef} tabIndex={-1} className="text-[18px] font-bold leading-tight text-ink outline-none">
            {t(p.name)}
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] tabular-nums text-slate-700">
            {p.line}
            {phone && p.more}
          </p>
        </div>
      </div>
      {!phone && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12.5px] tabular-nums text-slate-700">
          {p.pill}
          {p.more}
        </div>
      )}
    </div>
  );
}
