import { BATCH_ID, EVENTS, hotspotById, stageById } from '../data/fixture';
import { allChecks } from '../data/twin';
import { batchPlace, vehicleById, vehicleNow } from '../data/vehicles';
import { msg } from '../i18n';
import { appStore, useApp } from '../store';
import { Icon, type IconName } from './icons';
import { EDGE, GAP, isPhone, isShort, kpiWidths } from './sizes';
import { useT } from './useT';
import { useViewport } from './useViewport';

const CLOUD_LABEL = { connecting: msg('Connecting…'), local: msg('Built-in records'), ok: msg('Cloud: saved'), error: msg('Cloud: not saved') };
const CLOUD_TITLE = {
  connecting: msg('Asking whether a product cloud answers on this server.'),
  local: msg('No product cloud on this server, so the demo uses its built-in records.'),
  ok: msg('Each record on screen is saved in the product cloud (the local Pages Function).'),
  error: msg('The product cloud did not save the newest records. Records saved earlier stay on screen.'),
};
const CLOUD_DOT = { connecting: 'bg-slate-400', local: 'bg-slate-400', ok: 'bg-ntf-green', error: 'bg-red-500' };

const BATCH_EVENT_IDS = EVENTS.filter((e) => e.batchId === BATCH_ID).map((e) => e.eventId);

/** Three answers about the batch, at the top left: records saved, checks passed, and where it is now. */
export function KpiStrip() {
  const t = useT();
  const { w, h } = useViewport();
  const released = useApp((s) => s.released);
  const cloud = useApp((s) => s.cloud.state);
  const place = useApp((s) => batchPlace(s.simSec));
  const activity = useApp((s) => {
    const at = batchPlace(s.simSec);
    return 'vehicle' in at ? vehicleNow(at.vehicle, s.simSec, s.ambientSec).activity : null;
  });
  if (isPhone(w, h)) return null;

  const short = isShort(h);
  const widths = kpiWidths(w);
  const checks = allChecks(released).filter((c) => !c.farm);
  const count = (result: 'pass' | 'fail') => checks.filter((c) => c.result === result).length;
  const at = 'vehicle' in place ? vehicleById(place.vehicle) : hotspotById(place.hotspot)!;
  const open = () => ('vehicle' in place ? appStore.getState().selectVehicle(place.vehicle, 'kpi-now') : appStore.getState().select(place.hotspot, 'kpi-now'));

  const box = `panel flex w-full items-center gap-2.5 px-3 text-left ${short ? 'h-[52px]' : 'h-[72px]'}`;
  const tile = (icon: IconName, colour: string) =>
    w >= 1280 && (
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${colour}`}>
        <Icon name={icon} />
      </span>
    );
  const label = 'block truncate text-[11.5px] font-semibold leading-tight text-slate-600';
  const value = 'block truncate font-bold leading-snug tabular-nums text-ink';
  const note = short ? 'sr-only' : 'flex items-center gap-1.5 truncate text-[11.5px] leading-tight text-slate-600';

  return (
    <ul id="kpi-strip" aria-label={t('The batch at a glance')} className="hud walk-hide absolute z-20 flex" style={{ left: EDGE, top: `calc(var(--header-h) + ${GAP}px)`, gap: GAP }}>
      <li style={{ width: widths[0] }}>
        <div className={box}>
          {tile('record', 'bg-sky-50 text-dairy-blue')}
          <span className="min-w-0 flex-1">
            <span className={label}>{t('Records saved')}</span>
            <span className={`${value} text-[17px]`} data-testid="event-count" title={t('The two NutiMilk farm records are context and are not counted: their milk is not in this carton.')}>
              {t('{n} of {total}', { n: BATCH_EVENT_IDS.filter((id) => released.includes(id)).length, total: BATCH_EVENT_IDS.length })}
            </span>
            <span className={note} title={t(CLOUD_TITLE[cloud])} data-testid="cloud-status" data-state={cloud}>
              <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${CLOUD_DOT[cloud]}`} />
              {t(CLOUD_LABEL[cloud])}
            </span>
          </span>
        </div>
      </li>
      <li style={{ width: widths[1] }}>
        <div className={box}>
          {tile('checks', 'bg-emerald-50 text-ntf-green')}
          <span className="min-w-0 flex-1">
            <span className={label}>{t('Checks passed')}</span>
            <span className={`${value} text-[17px]`} data-testid="check-count">
              {t('{n} of {total}', { n: count('pass'), total: checks.length })}
            </span>
            <span className={note}>{count('fail') ? t('{n} failed', { n: count('fail') }) : t('None failed')}</span>
          </span>
        </div>
      </li>
      <li style={{ width: widths[2] }}>
        <button type="button" id="kpi-now" title={t(at.name)} onClick={open} className={`${box} hover:bg-white`}>
          {tile('kind' in at ? at.kind : 'pin', 'bg-red-50 text-ntf-red')}
          <span className="min-w-0 flex-1">
            <span className={label}>{t('The batch is now at')}</span>
            <span className={`line-clamp-2 font-bold leading-[1.15] text-ink ${short ? 'text-[13px]' : 'text-[14.5px]'}`}>{t(at.name)}</span>
            <span className={note}>{t(activity ?? stageById(at.stageId)!.name)}</span>
          </span>
          <span className="text-slate-500">
            <Icon name="right" size={16} />
          </span>
        </button>
      </li>
    </ul>
  );
}
