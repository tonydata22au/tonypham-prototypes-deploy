import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BATCH_ID, hotspotById } from '../data/fixture';
import { eventName, formatShort } from '../data/format';
import { recordedEvents } from '../data/twin';
import { VEHICLES, vehicleById, vehicleNow, type VehicleId } from '../data/vehicles';
import { appStore, panelSize, useApp } from '../store';
import { TonePill } from './Badges';
import { Icon } from './icons';
import { EDGE, hasTable, tableWidth } from './sizes';
import { useT } from './useT';
import { useViewport } from './useViewport';
import { BatchDot, useVehicleNow } from './VehicleCard';

const ROW = 'flex min-h-[34px] w-full items-center gap-2.5 px-3 text-left text-[13px] hover:bg-slate-100 focus-visible:-outline-offset-3 aria-[current=true]:bg-emerald-50';

function VehicleRow({ id }: { id: VehicleId }) {
  const t = useT();
  const now = useVehicleNow(id);
  const chosen = useApp((s) => s.vehicle === id);
  const v = vehicleById(id);
  return (
    <button type="button" id={`row-${id}`} aria-current={chosen || undefined} onClick={() => appStore.getState().selectVehicle(id, `row-${id}`)} className={ROW}>
      <span className="text-slate-600">
        <Icon name={v.kind} size={19} />
      </span>
      <span title={t(v.name)} className="min-w-0 flex-1 truncate font-semibold text-ink">
        {t(v.name)}
      </span>
      {now.hasBatch && <BatchDot label={t('Has this batch now')} />}
      <span className="flex max-w-[45%] shrink-0">
        <TonePill tone={now.tone}>{t(now.activity)}</TonePill>
      </span>
      <span className="text-slate-400">
        <Icon name="right" size={14} />
      </span>
    </button>
  );
}

/** Bottom right: the vehicles at work right now, or the batch's saved records with the newest first. */
export function SideTable() {
  const t = useT();
  const { w, h } = useViewport();
  const [tab, setTab] = useState<'vehicles' | 'records'>('vehicles');
  const covered = useApp((s) => panelSize(s) === 'full'); // a full-height side panel takes this place
  const released = useApp((s) => s.released);
  const record = useApp((s) => (s.selected && s.tab === 'payload' ? s.record : null));
  const working = useApp(
    useShallow((s) =>
      VEHICLES.filter((v) => {
        const now = vehicleNow(v.id, s.simSec, s.ambientSec);
        return now.onMap && now.tone !== 'grey';
      }).map((v) => v.id),
    ),
  );
  if (covered || !hasTable(w, h)) return null;

  const records = recordedEvents(released)
    .filter((e) => e.batchId === BATCH_ID)
    .reverse();
  const tabs = [
    { id: 'vehicles', label: t('Vehicles at work'), n: working.length },
    { id: 'records', label: t('Records'), n: records.length },
  ] as const;
  const empty = 'px-3 py-2.5 text-[13px] text-slate-600';

  return (
    <section id="side-table" aria-label={t('Vehicles and records')} className="hud panel walk-hide absolute z-20 flex flex-col overflow-hidden" style={{ right: EDGE, bottom: EDGE, width: tableWidth(w), height: 'var(--bar-h)' }}>
      <div role="group" aria-label={t('What to list')} className="flex shrink-0 gap-1 border-b border-slate-200 px-2 pt-1">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            aria-pressed={tab === x.id}
            onClick={() => setTab(x.id)}
            className="-mb-px flex min-h-9 items-center gap-1.5 border-b-[3px] border-transparent px-2 text-[13px] font-semibold text-slate-600 hover:text-ink aria-pressed:border-ntf-green aria-pressed:text-ink"
          >
            {x.label}
            <span className="rounded-full bg-slate-200/80 px-1.5 text-[11.5px] tabular-nums text-slate-700">{x.n}</span>
          </button>
        ))}
      </div>
      <ul className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto" data-testid={`table-${tab}`}>
        {tab === 'vehicles' && working.map((id) => <li key={id}><VehicleRow id={id} /></li>)}
        {tab === 'vehicles' && !working.length && <li className={empty}>{t('No vehicle is at work right now.')}</li>}
        {tab === 'records' &&
          records.map((e) => (
            <li key={e.eventId}>
              <button type="button" id={`row-${e.eventId}`} aria-current={record === e.eventId || undefined} onClick={() => appStore.getState().openRecord(e.eventId, `row-${e.eventId}`)} className={ROW}>
                <span className="text-dairy-blue">
                  <Icon name="record" size={18} />
                </span>
                <span title={`${t(eventName(e.type))} · ${t(hotspotById(e.hotspotId)!.name)}`} className="min-w-0 flex-1 truncate">
                  <span className="font-semibold text-ink">{t(eventName(e.type))}</span>
                  <span className="text-slate-600"> · {t(hotspotById(e.hotspotId)!.name)}</span>
                </span>
                <span className="shrink-0 text-[12px] tabular-nums text-slate-600">{formatShort(e.recordedAt)}</span>
                <span className="text-slate-400">
                  <Icon name="right" size={14} />
                </span>
              </button>
            </li>
          ))}
        {tab === 'records' && !records.length && <li className={empty}>{t('No record of this batch is saved yet.')}</li>}
      </ul>
    </section>
  );
}
