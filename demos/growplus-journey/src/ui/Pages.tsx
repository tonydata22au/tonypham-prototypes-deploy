import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { hotspotById } from '../data/fixture';
import { formatShort } from '../data/format';
import { allChecks, type CheckRow } from '../data/twin';
import { VEHICLES, vehicleById, vehicleNow, type VehicleId } from '../data/vehicles';
import { appStore, useApp } from '../store';
import { StatusBadge, TonePill } from './Badges';
import { closePage } from './focus';
import { CloudError } from './Header';
import { Icon } from './icons';
import { PANEL_BUTTON } from './PanelHead';
import { DOCK_WIDTH, EDGE, GAP, isPhone } from './sizes';
import { useT } from './useT';
import { useViewport } from './useViewport';
import { BatchDot, VehicleFacts, useVehicleNow } from './VehicleCard';

const CARD = 'rounded-2xl border border-slate-200 bg-white shadow-sm';

/** The Vehicles page or the Checks page, over the scene. The header and the dock stay. */
export function PageView() {
  const page = useApp((s) => s.page);
  const { w, h } = useViewport();
  if (!page) return null;
  const left = isPhone(w, h) ? GAP : EDGE + DOCK_WIDTH + 2 * GAP;
  return (
    <section id="page" aria-labelledby="page-title" className="absolute inset-x-0 bottom-0 z-30 overflow-y-auto bg-[#eef2f8] pb-6 pt-5" style={{ top: 'var(--header-h)', paddingLeft: left, paddingRight: isPhone(w, h) ? GAP : 2 * GAP }}>
      <div className="mx-auto max-w-[1240px]">
        <CloudError inPage />
        {page === 'vehicles' ? <VehiclesPage /> : <ChecksPage />}
      </div>
    </section>
  );
}

/** Title, filter, list, and a right column that adds up the counts. */
function Layout(p: { title: string; lead: string; filter: ReactNode; counts: [label: string, n: number][]; aside?: ReactNode; children: ReactNode }) {
  const t = useT();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 id="page-title" ref={title} tabIndex={-1} className="text-[24px] font-bold leading-tight text-ink outline-none">
          {p.title}
        </h2>
        <button type="button" onClick={closePage} className="flex min-h-10 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-[13.5px] font-semibold text-slate-700 hover:bg-slate-100">
          <Icon name="close" size={17} /> {t('Close')}
        </button>
      </div>
      <p className="mt-1 max-w-[70ch] text-[14px] text-slate-700">{p.lead}</p>
      <div className="mt-4">{p.filter}</div>
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1fr_280px]">
        {p.children}
        <aside aria-label={t('Counts')} className={`${CARD} p-4 text-[13.5px] max-lg:order-first`}>
          <dl data-testid="page-counts">
            {p.counts.map(([label, n]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 border-b border-slate-100 py-1.5 last:border-0">
                <dt className="text-slate-700">{label}</dt>
                <dd className="text-[18px] font-bold tabular-nums text-ink">{n}</dd>
              </div>
            ))}
          </dl>
          {p.aside}
        </aside>
      </div>
    </>
  );
}

function Filter<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: { id: T; label: string; n: number }[]; onPick: (id: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onPick(o.id)}
          className="flex min-h-10 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-[13.5px] font-semibold text-slate-700 hover:bg-slate-100 aria-pressed:border-ntf-green aria-pressed:bg-ntf-green aria-pressed:text-white"
        >
          {o.label}
          <span className="tabular-nums opacity-80">{o.n}</span>
        </button>
      ))}
    </div>
  );
}

function VehiclesPage() {
  const t = useT();
  const [filter, setFilter] = useState<'all' | 'in' | 'out'>('all');
  const now = useApp(
    useShallow((s) => {
      const all = VEHICLES.map((v) => vehicleNow(v.id, s.simSec, s.ambientSec));
      const here = all.filter((n) => n.onMap);
      const work = here.filter((n) => n.tone !== 'grey').length;
      return { work, still: here.length - work, gone: all.length - here.length };
    }),
  );
  const inBatch = VEHICLES.filter((v) => v.inBatch);
  const shown = filter === 'all' ? VEHICLES : VEHICLES.filter((v) => v.inBatch === (filter === 'in'));
  const unrecorded = vehicleById('depot-truck');
  return (
    <Layout
      title={t('Vehicles')}
      lead={t('{n} vehicles move in this story. {m} of them carry this batch or its ingredients.', { n: VEHICLES.length, m: inBatch.length })}
      filter={
        <Filter
          label={t('Which vehicles')}
          value={filter}
          onPick={setFilter}
          options={[
            { id: 'all', label: t('All'), n: VEHICLES.length },
            { id: 'in', label: t('In this batch'), n: inBatch.length },
            { id: 'out', label: t('Not in this batch'), n: VEHICLES.length - inBatch.length },
          ]}
        />
      }
      counts={[
        [t('At work now'), now.work],
        [t('Waiting or parked'), now.still],
        [t('Left the map'), now.gone],
      ]}
      aside={
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 leading-snug text-ink" data-testid="no-record">
          <b className="block">{t('One trip has no record')}</b>
          {t(unrecorded.name)}: {t(unrecorded.note!)}
        </div>
      }
    >
      <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3" data-testid="vehicle-list">
        {shown.map((v) => (
          <VehicleTile key={v.id} id={v.id} />
        ))}
      </ul>
    </Layout>
  );
}

function VehicleTile({ id }: { id: VehicleId }) {
  const t = useT();
  const now = useVehicleNow(id);
  const v = vehicleById(id);
  return (
    <li className={`${CARD} flex flex-col p-4 text-[13px]`} data-testid={`vehicle-${id}`}>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-ntf-green">
          <Icon name={v.kind} size={25} />
        </span>
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-[15px] font-bold leading-tight text-ink">
            {t(v.name)} {now.hasBatch && <BatchDot label={t('Has this batch now')} />}
          </h3>
          <p className="mt-1 flex">
            <TonePill tone={now.tone}>{t(now.activity)}</TonePill>
          </p>
        </div>
      </div>
      <div className="mt-2 flex-1">
        <VehicleFacts id={id} />
      </div>
      <button type="button" className={`${PANEL_BUTTON} mt-3 flex-none`} disabled={!now.onMap} onClick={() => appStore.getState().selectVehicle(id, 'dock-vehicles')}>
        <Icon name="pin" size={17} /> {t('Show in the scene')}
      </button>
    </li>
  );
}

function ChecksPage() {
  const t = useT();
  const [filter, setFilter] = useState<'all' | 'pass' | 'waiting'>('all');
  const released = useApp((s) => s.released);
  const rows = allChecks(released);
  const batch = rows.filter((c) => !c.farm);
  const count = (list: CheckRow[], result: CheckRow['result']) => list.filter((c) => c.result === result).length;
  const shown = filter === 'all' ? rows : rows.filter((c) => c.result === filter);
  return (
    <Layout
      title={t('Checks')}
      lead={t('{n} checks on this batch, and {m} on the farm’s milk. The measured value appears once its record is saved. The rules are made up for this demo.', { n: batch.length, m: rows.length - batch.length })}
      filter={
        <Filter
          label={t('Which checks')}
          value={filter}
          onPick={setFilter}
          options={[
            { id: 'all', label: t('All'), n: rows.length },
            { id: 'pass', label: t('Passed'), n: count(rows, 'pass') },
            { id: 'waiting', label: t('Waiting'), n: count(rows, 'waiting') },
          ]}
        />
      }
      counts={[
        [t('Batch checks passed'), count(batch, 'pass')],
        [t('Batch checks failed'), count(batch, 'fail')],
        [t('Batch checks waiting'), count(batch, 'waiting')],
      ]}
      aside={<p className="mt-2 leading-snug text-slate-700">{t('The farm check is listed but not counted, because that milk is not in this carton.')}</p>}
    >
      <ul className={`${CARD} divide-y divide-slate-200`} data-testid="check-list">
        {shown.map((c) => (
          <li key={c.key} className="grid items-start gap-x-4 gap-y-1 px-4 py-3 text-[13px] sm:grid-cols-[76px_1fr_minmax(0,220px)]" data-result={c.result}>
            <span className="pt-0.5">
              <StatusBadge status={c.result === 'waiting' ? 'pending' : c.result} />
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] font-bold text-ink">{t(c.name)}</span>
              <span className="block text-slate-700">{t('Rule: {rule}', { rule: t(c.rule) })}</span>
              {c.farm && <span className="block font-semibold text-ink">{t('Farm milk, not in this carton')}</span>}
            </span>
            <span className="min-w-0 sm:text-right">
              <span className="block font-semibold text-ink">{c.observed ? t(c.observed) : t('No value yet')}</span>
              <button type="button" onClick={() => appStore.getState().select(c.hotspotId, 'dock-checks')} className="min-h-6 text-left font-semibold text-dairy-blue underline underline-offset-2 sm:text-right">
                {t(hotspotById(c.hotspotId)!.name)}
              </button>
              {c.recordedAt && <span className="block tabular-nums text-slate-600">{formatShort(c.recordedAt)}</span>}
            </span>
          </li>
        ))}
        {!shown.length && <li className="px-4 py-3 text-[13.5px] text-slate-700">{t('No check is waiting any more.')}</li>}
      </ul>
    </Layout>
  );
}
