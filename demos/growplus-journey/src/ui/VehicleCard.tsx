import type { RefObject } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { eventById } from '../data/fixture';
import { eventName, formatShort } from '../data/format';
import { eventsForHotspot } from '../data/twin';
import { vehicleById, vehicleFacts, vehicleNow, vehicleStage, type VehicleId } from '../data/vehicles';
import { msg } from '../i18n';
import { appStore, useApp } from '../store';
import { TonePill } from './Badges';
import { Icon } from './icons';
import { PANEL_BODY, PANEL_BUTTON, PanelHead } from './PanelHead';
import { useT } from './useT';

/** What a vehicle is doing now. Its trip moves in steps of 2%, so a drive redraws the panels 50 times, not every frame. */
export const useVehicleNow = (id: VehicleId) =>
  useApp(
    useShallow((s) => {
      const now = vehicleNow(id, s.simSec, s.ambientSec);
      return { ...now, progress: now.progress === null ? null : Math.round(now.progress * 50) / 50 };
    }),
  );

/** The red dot that means "this batch is here", with the words for anyone who cannot see it. */
export function BatchDot({ label }: { label: string }) {
  return (
    <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-ntf-red" title={label}>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** The newest saved record about a vehicle. `next` is for the truck trip that no record covers: the gate that reads the case after it. */
export function vehicleRecord(id: VehicleId, released: readonly string[]) {
  const v = vehicleById(id);
  const own = v.eventIds.filter((e) => released.includes(e)).at(-1);
  const next = !v.eventIds.length && v.hotspotId ? eventsForHotspot(v.hotspotId, released)[0]?.eventId : undefined;
  return { own, next };
}

/** Load, route, the facts its saved records give, and the record itself. The side panel and the Vehicles page both show it. */
export function VehicleFacts({ id }: { id: VehicleId }) {
  const t = useT();
  const released = useApp((s) => s.released);
  const v = vehicleById(id);
  const own = eventById(vehicleRecord(id, released).own ?? '');
  const record = own ? `${t(eventName(own.type))} · ${formatShort(own.recordedAt)}` : v.eventIds.length ? t('Not saved yet') : t('None');
  return (
    <>
      <dl>
        {[...vehicleFacts(id, released), { label: msg('Record'), value: record }].map((f) => (
          <div key={f.label} className="flex items-baseline justify-between gap-3 border-b border-slate-100 py-1.5 last:border-0">
            <dt className="shrink-0 text-slate-600">{t(f.label)}</dt>
            <dd className="min-w-0 text-right font-semibold text-ink [overflow-wrap:anywhere]">{t(f.value)}</dd>
          </div>
        ))}
      </dl>
      {v.note && <p className="mb-1.5 mt-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 leading-snug text-ink">{t(v.note)}</p>}
    </>
  );
}

/** The side panel for a vehicle: what it is doing, what it carries, and which record proves it. */
export function VehicleCard({ id, titleRef }: { id: VehicleId; titleRef: RefObject<HTMLHeadingElement | null> }) {
  const t = useT();
  const released = useApp((s) => s.released);
  const now = useVehicleNow(id);
  const stageId = useApp((s) => vehicleStage(id, s.simSec));
  const no3d = useApp((s) => s.webgl === 'failed');
  const v = vehicleById(id);
  const { own, next } = vehicleRecord(id, released);
  const record = own ?? next;
  const st = appStore.getState();

  return (
    <>
      <PanelHead
        stageId={stageId}
        icon={v.kind}
        name={v.name}
        titleRef={titleRef}
        line={
          <>
            {now.hasBatch && <BatchDot label={t('This batch')} />}
            <span data-testid="vehicle-batch">{now.hasBatch ? t('Has this batch now') : v.inBatch ? t('Part of this batch’s journey') : t('Not part of this batch’s journey')}</span>
          </>
        }
        pill={
          <span className="flex min-w-0 max-w-full" data-testid="vehicle-status">
            <TonePill tone={now.tone}>{t(now.activity)}</TonePill>
          </span>
        }
        more={
          now.progress !== null && (
            <span className="flex min-w-32 flex-1 items-center gap-2 font-semibold">
              <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                <span className="block h-full rounded-full bg-dairy-blue" style={{ width: `${now.progress * 100}%` }} />
              </span>
              {t('{n}% of the trip', { n: Math.round(now.progress * 100) })}
            </span>
          )
        }
      />
      <div className={`${PANEL_BODY} border-t border-slate-200 px-4 py-1.5 text-[13px]`} data-testid="inspector-panel">
        <VehicleFacts id={id} />
      </div>
      {(!no3d || record) && (
        <div className="flex shrink-0 gap-2 border-t border-slate-200 p-3">
          {!no3d && (
            <button type="button" className={PANEL_BUTTON} onClick={() => st.selectVehicle(id)} disabled={!now.onMap}>
              <Icon name="pin" size={17} /> {t('Follow')}
            </button>
          )}
          {record && (
            <button type="button" className={PANEL_BUTTON} onClick={() => st.openRecord(record)}>
              <Icon name="record" size={17} /> {own ? t('Open its record') : t('Open the next record')}
            </button>
          )}
        </div>
      )}
    </>
  );
}
