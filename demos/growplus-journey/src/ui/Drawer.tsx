import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { BATCH_ID, EVENTS, FARM_BATCH_ID, HOTSPOTS, IDS, LOTS, PRODUCT, hotspotById } from '../data/fixture';
import { eventName, formatClock, formatDay, formatQuantity, formatTime, humanize } from '../data/format';
import type { Hotspot, HotspotId, TraceEvent } from '../data/types';
import { eventsForHotspot, hotspotKpis, recordedEvents, traceCarton } from '../data/twin';
import { canScan, scenarioNowMs } from '../sim/clock';
import { appStore, panelSize, useApp, type Tab } from '../store';
import { KindBadge, SourceLink, StatusBadge, TonePill } from './Badges';
import { Chart } from './Chart';
import { Icon } from './icons';
import { ICON_BUTTON, PANEL_BODY, PANEL_BUTTON, PanelHead } from './PanelHead';
import { PhonePreview, ScanResult } from './Phone';
import { FoulingPanel, ForecastPanel } from './Research';
import { PART_NAMES } from '../scene/layout';
import { AI, APPLY, FACTS, RISKS, ROLE } from '../data/guide';
import { isPhone, panelStyle } from './sizes';
import { useViewport } from './useViewport';
import { msg } from '../i18n';
import { tx, useT } from './useT';
import { VehicleCard } from './VehicleCard';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: msg('Overview') },
  { id: 'payload', label: msg('Data record') },
  { id: 'consumer', label: msg('Phone view') },
  { id: 'ai', label: msg('✦ AI ideas') },
];

/** The side panel for the selected checkpoint or vehicle: a floating card at the right, or a sheet at the bottom. */
export function Drawer() {
  const selected = useApp((s) => s.selected);
  const vehicle = useApp((s) => s.vehicle);
  const shown = useApp((s) => (s.drawerOpen ? (s.selected ?? s.vehicle) : null));
  const opened = useApp((s) => s.opened);
  const full = useApp((s) => panelSize(s) === 'full');
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { w, h } = useViewport();

  useEffect(() => {
    // Opening moves focus into the panel; its own ‹ › buttons keep the focus they have.
    if (shown && !document.getElementById('inspector')?.contains(document.activeElement)) titleRef.current?.focus();
  }, [shown, opened]);

  if (!shown) return null;
  return (
    <aside id="inspector" aria-labelledby="inspector-title" className={`hud panel absolute z-40 flex flex-col overflow-hidden [@media(max-height:499px)]:overflow-y-auto ${isPhone(w, h) && w < 640 ? 'rounded-b-none border-x-0' : ''}`} style={panelStyle(w, h, full)} data-testid="inspector">
      {selected ? <CheckpointPanel id={selected} full={full} titleRef={titleRef} /> : <VehicleCard id={vehicle!} titleRef={titleRef} />}
    </aside>
  );
}

/** A checkpoint, small at first: its question and its readings. "More details" opens the four tabs at full height. */
function CheckpointPanel({ id, full, titleRef }: { id: HotspotId; full: boolean; titleRef: RefObject<HTMLHeadingElement | null> }) {
  const t = useT();
  const tab = useApp((s) => s.tab);
  const released = useApp((s) => s.released);
  const no3d = useApp((s) => s.webgl === 'failed');
  const { w, h } = useViewport();
  const hotspot = hotspotById(id)!;
  const events = eventsForHotspot(id, released);
  const latest = events.at(-1);
  const st = appStore.getState();
  const idx = HOTSPOTS.indexOf(hotspot);
  const step = (d: number) => st.select(HOTSPOTS[(idx + d + HOTSPOTS.length) % HOTSPOTS.length].id);

  const onTabKey = (e: KeyboardEvent) => {
    const i = TABS.findIndex((x) => x.id === tab);
    const n = TABS.length;
    const next = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    st.setTab(TABS[next].id);
    document.getElementById(`tab-${TABS[next].id}`)?.focus();
  };

  return (
    <>
      <PanelHead
        stageId={hotspot.stageId}
        icon="pin"
        name={hotspot.name}
        titleRef={titleRef}
        line={
          <span>
            {hotspot.stageId === 'farm'
              ? tx('Fresh-milk lot {id}', { id: <b className="font-mono" data-testid="inspector-batch">{FARM_BATCH_ID}</b> })
              : tx('Batch {id}', { id: <b className="font-mono" data-testid="inspector-batch">{BATCH_ID}</b> })}
          </span>
        }
        pill={<TonePill tone={latest ? 'green' : 'grey'}>{latest ? t('Recorded') : t('Awaiting arrival')}</TonePill>}
        more={latest && <span>{formatTime(latest.recordedAt)}</span>}
        buttons={
          <>
            <button type="button" aria-label={t('Previous checkpoint')} className={ICON_BUTTON} onClick={() => step(-1)}>
              <Icon name="left" size={18} />
            </button>
            <button type="button" aria-label={t('Next checkpoint')} className={ICON_BUTTON} onClick={() => step(1)}>
              <Icon name="right" size={18} />
            </button>
          </>
        }
      />
      {full && (
        <div role="tablist" aria-label={t('Inspector views')} className="flex shrink-0 gap-0.5 overflow-x-auto border-y border-slate-200 px-2" onKeyDown={onTabKey}>
          {TABS.map((x) => (
            <button
              key={x.id}
              id={`tab-${x.id}`}
              role="tab"
              type="button"
              aria-selected={tab === x.id}
              aria-controls={`panel-${x.id}`}
              tabIndex={tab === x.id ? 0 : -1}
              onClick={() => st.setTab(x.id)}
              className="min-h-10 shrink-0 whitespace-nowrap border-b-[3px] border-transparent px-2 text-[12.5px] font-semibold text-slate-600 focus-visible:-outline-offset-3 aria-selected:border-ntf-green aria-selected:text-ink"
            >
              {t(x.label)}
            </button>
          ))}
        </div>
      )}
      {full ? (
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0} className={`${PANEL_BODY} px-4 py-3`} data-testid="inspector-panel">
          {tab === 'overview' && <Overview hotspot={hotspot} />}
          {tab === 'ai' && <AiTab hotspot={hotspot} />}
          {tab === 'payload' && <Payload hotspot={hotspot} events={events} />}
          {tab === 'consumer' && (
            <>
              <PhonePreview highlight={hotspot.id} />
              <p className="mt-3 text-[12.5px] text-slate-700">
                {t('This is what a shopper sees for carton {carton}. Each sentence comes from one recorded event. The Data record tab shows the event behind each sentence.', { carton: IDS.carton })}
              </p>
            </>
          )}
        </div>
      ) : (
        <div tabIndex={0} role="group" aria-label={t('Summary')} className={`${PANEL_BODY} space-y-3 border-t border-slate-200 px-4 py-3 text-[13.5px] leading-snug`} data-testid="inspector-panel">
          <p className="font-semibold text-ink">“{t(hotspot.question)}”</p>
          {hotspot.id === 'carton-qr' && <ScanBox />}
          {hotspot.stageId === 'farm' && <FarmNotice short={isPhone(w, h)} />}
          <Kpis hotspot={hotspot} />
        </div>
      )}
      <div className="flex shrink-0 gap-2 border-t border-slate-200 p-3">
        {!no3d && (
          <button type="button" className={PANEL_BUTTON} onClick={() => st.setShot('close')}>
            <Icon name="search" size={17} /> {t('See it up close')}
          </button>
        )}
        <button
          type="button"
          id="more-details"
          aria-expanded={full}
          className={PANEL_BUTTON}
          onClick={() => {
            st.setFull(!full);
            if (!full) requestAnimationFrame(() => document.getElementById(`tab-${tab}`)?.focus());
          }}
        >
          <Icon name={full ? 'down' : 'up'} size={17} /> {full ? t('Fewer details') : t('More details')}
        </button>
      </div>
    </>
  );
}

function useStoryNow() {
  const released = useApp((s) => s.released);
  const halfSec = useApp((s) => Math.floor(s.simSec * 2)); // twice a second, not every frame
  return scenarioNowMs(halfSec / 2, released);
}

/** The readings and checks of a checkpoint. The small panel leaves out the rule behind each check. */
function Kpis({ hotspot, rules = false }: { hotspot: Hotspot; rules?: boolean }) {
  const t = useT();
  const released = useApp((s) => s.released);
  return (
    <ul className={rules ? 'mt-1 space-y-2' : 'divide-y divide-slate-200'} data-testid="kpis">
      {hotspotKpis(hotspot.id, released, useStoryNow()).map((k) => (
        <li key={k.label} className={rules ? 'rounded-xl border border-slate-200 px-3 py-2' : 'py-2 first:pt-0 last:pb-0'}>
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12.5px] text-slate-600">{k.label}</span>
            <StatusBadge status={k.status} />
          </div>
          <p className="font-semibold text-ink" data-testid="kpi-value">
            {k.value}
          </p>
          {rules && k.rule && <p className="text-[12px] text-slate-600">{t('Rule used (pretend): {rule}', { rule: k.rule })}</p>}
        </li>
      ))}
    </ul>
  );
}

/** `short`: one line, so a phone's small sheet still has room for the readings. */
function FarmNotice({ short = false }: { short?: boolean }) {
  const t = useT();
  return (
    <p className="rounded-xl border-2 border-ntf-yellow bg-amber-50 px-3 py-2 text-[13px] font-semibold text-ink" data-testid="farm-banner">
      {short ? t('Not in this carton, which uses milk powder.') : t('Not in this carton. This is Nutifood’s fresh-milk farm. GrowPLUS+ ready-to-drink is made from milk powder.')}
    </p>
  );
}

/** The carton's own action: scan it as a shopper would. */
function ScanBox() {
  const t = useT();
  const released = useApp((s) => s.released);
  const scanMessage = useApp((s) => s.scanMessage);
  return (
    <section className="rounded-xl border border-slate-300 p-3">
      <button
        type="button"
        onClick={() => appStore.getState().simulateScan()}
        disabled={!canScan(released)}
        className="min-h-11 w-full rounded-xl bg-ntf-green px-3 font-semibold text-white hover:bg-ntf-green-dark disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-700"
      >
        {t('Simulate scan')}
      </button>
      <p className="mt-1.5 text-[12.5px] text-slate-700" role="status" data-testid="scan-message">
        {scanMessage ? t(scanMessage) : canScan(released) ? t('Works locally with no phone camera. Repeating it shows the same record.') : t('Available once the carton is on the store shelf.')}
      </p>
      {released.includes('evt-consumer-scan-01') && (
        <div className="mt-2">
          <ScanResult scanned />
        </div>
      )}
    </section>
  );
}

function Overview({ hotspot }: { hotspot: Hotspot }) {
  const t = useT();
  const released = useApp((s) => s.released);
  const now = useStoryNow();
  return (
    <div className="space-y-3 text-[13.5px] leading-relaxed text-slate-800">
      <section>
        <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-600">{t('What happens here')}</h3>
        <p>{t(hotspot.explanation)}</p>
      </section>
      <section className="rounded-lg bg-slate-50 px-3 py-2">
        <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-600">{t('The question this answers')}</h3>
        <p className="font-semibold text-ink">“{t(hotspot.question)}”</p>
      </section>
      {/* The carton's main action sits near the top, so it is on screen without scrolling. */}
      {hotspot.id === 'carton-qr' && <ScanBox />}
      {hotspot.stageId === 'farm' && <FarmNotice />}
      {FACTS[hotspot.id] && (
        <section>
          <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-600">{t('Real facts from Nutifood and the press')}</h3>
          <ul className="mt-1 space-y-1.5 text-[13px]" data-testid="facts">
            {FACTS[hotspot.id]!.map((f) => (
              <li key={f.text} className="rounded-md bg-emerald-50 px-2.5 py-1.5">
                {t(f.text)} <SourceLink source={f.source} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-600">{t('The check')}</h3>
        <Kpis hotspot={hotspot} rules />
      </section>
      <section className="rounded-lg border-2 border-ntf-green px-3 py-2" data-testid="apply">
        <h3 className="text-[12px] font-bold uppercase tracking-wide text-ntf-green">{t('Apply it to your product')}</h3>
        <p className="mt-1 text-[13px]"><b>{t('Record:')}</b> {t(APPLY[hotspot.id].record)}</p>
        <p className="text-[13px]"><b>{t('ID:')}</b> {t(APPLY[hotspot.id].id)}</p>
        <p className="text-[13px]"><b>{t('Check:')}</b> {t(APPLY[hotspot.id].check)}</p>
        <button type="button" onClick={() => appStore.getState().openLearn('build')} className="mt-1.5 min-h-6 text-[13px] font-semibold text-dairy-blue underline">
          {t('See the full checklist')}
        </button>
      </section>
      {RISKS.filter((r) => r.hotspot === hotspot.id).map((r) => (
        <section key={r.rank} className="rounded-lg border-2 border-ntf-red px-3 py-2 text-[13px]" data-testid="risk">
          <h3 className="text-[12px] font-bold uppercase tracking-wide text-ntf-red">{t('Risk #{rank} in the chain: {title}', { rank: r.rank, title: t(r.title) })}</h3>
          <p className="mt-1">{t(r.why)}</p>
          <p className="mt-1"><b>{t('Affects:')}</b> {t(r.affects)}</p>
          <button type="button" onClick={() => appStore.getState().openLearn('risks')} className="mt-1 min-h-6 font-semibold text-dairy-blue underline">
            {t('See the evidence and all risks')}
          </button>
        </section>
      ))}
      {ROLE.duties.some((d) => d.fits === hotspot.id) && (
        <section className="rounded-lg bg-slate-50 px-3 py-2 text-[13px]" data-testid="role-card">
          <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-600">{t('Who plans this')}</h3>
          <p className="mt-1">
            {/* The duty quotes stay in English: they are verbatim from the job post. */}
            {tx('A {role} works here. For example: {quotes}', {
              role: <b>{t(ROLE.title).toLowerCase()}</b>,
              quotes: ROLE.duties.filter((d) => d.fits === hotspot.id).map((d) => `“${d.quote}”`).join(' '),
            })}
          </p>
          <button type="button" onClick={() => appStore.getState().openLearn('role')} className="mt-1 min-h-6 font-semibold text-dairy-blue underline">
            {t('How this role fits the whole chain')}
          </button>
        </section>
      )}
      {hotspot.id === 'uht-unit' && <FoulingPanel available={released.includes('evt-fac-uht-01')} />}
      {hotspot.id === 'rfid-dock-gate' && <ForecastPanel nowMs={now} />}
      {hotspot.id === 'aseptic-filler' && (
        <section className="rounded-lg bg-amber-50 px-3 py-2 text-[12.5px]">
          <h3 className="font-bold text-ink">{t('About the GrowPLUS+ brand')}</h3>
          <p>{t(PRODUCT.rankingNote)}</p>
          <SourceLink source="ranking" />
        </section>
      )}
      {hotspot.stageId === 'factory' && (
        <p className="text-[12.5px] text-slate-600">
          {t('This line shows a typical dairy drink line. Its layout, numbers and lot records are pretend. They do not describe a real Nutifood factory.')} <SourceLink source="recombined" />
        </p>
      )}
      <section className="rounded-lg border border-slate-200 px-3 py-2">
        <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-600">{t('Up close you can see')}</h3>
        <ul className="mt-1 list-disc pl-5 text-[13.5px]">
          {PART_NAMES[hotspot.id].map((n) => (
            <li key={n}>{t(n)}</li>
          ))}
        </ul>
      </section>
      <p className="text-[12.5px] text-slate-600">{t('In the scene: {modelled}', { modelled: t(hotspot.modelled) })}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[112px_1fr] gap-2 border-t border-slate-100 py-1 text-[13px]">
      <dt className="text-slate-600">{label}</dt>
      <dd className="min-w-0 break-words font-medium text-ink [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function Payload({ hotspot, events }: { hotspot: Hotspot; events: TraceEvent[] }) {
  const t = useT();
  const released = useApp((s) => s.released);
  const pick = useApp((s) => s.record);
  const expected = EVENTS.filter((e) => e.hotspotId === hotspot.id).length;
  if (!events.length)
    return (
      <div className="rounded-lg border border-dashed border-slate-400 p-3 text-[13.5px]" data-testid="payload-pending">
        <p className="font-semibold text-ink">{t('Awaiting arrival. No recorded value yet.')}</p>
        <p className="mt-1 text-slate-700">{t(hotspot.awaiting)}</p>
        <p className="mt-1 text-slate-700">{t('When it arrives: {explanation}', { explanation: t(hotspot.explanation) })}</p>
      </div>
    );
  const e = events.find((x) => x.eventId === pick) ?? events.at(-1)!;
  const trace = traceCarton(IDS.carton, recordedEvents(released));
  const showTrace = ['aseptic-filler', 'rfid-dock-gate', 'receiving-scanner', 'smart-shelf', 'carton-qr', 'shopper-phone'].includes(hotspot.id);
  const L = e.links ?? {};
  return (
    <div className="text-[13px]" data-testid="payload">
      {events.length > 1 && (
        <div role="group" aria-label={t('Recorded events at this checkpoint')} className="mb-2 flex flex-wrap gap-1">
          {events.map((x) => (
            <button
              key={x.eventId}
              type="button"
              aria-pressed={x.eventId === e.eventId}
              onClick={() => appStore.getState().setRecord(x.eventId)}
              className="min-h-9 rounded-md border border-slate-300 px-2 text-[12px] font-medium hover:bg-slate-100 aria-pressed:border-dairy-blue aria-pressed:bg-dairy-blue aria-pressed:text-white"
            >
              {t(eventName(x.type))} · {formatClock(x.recordedAt)}
            </button>
          ))}
        </div>
      )}
      {expected > events.length && (
        <p className="mb-2 text-[12px] text-slate-600">
          {expected - events.length === 1 ? t('1 more event expected here. Not recorded yet.') : t('{n} more events expected here. Not recorded yet.', { n: expected - events.length })}
        </p>
      )}
      <div className="mb-1 flex items-center gap-2">
        <KindBadge kind="observed" />
        <span className="font-semibold text-ink">{t(eventName(e.type))}</span>
      </div>
      <dl data-testid="payload-fields">
        <Field label={t('Recorded')}>{formatTime(e.recordedAt)}</Field>
        <Field label={t('Source')}>{e.source}</Field>
        <Field label={t('Event ID')}>
          <span className="font-mono">{e.eventId}</span>
        </Field>
        <Field label={t('Batch')}>
          <span className="font-mono">{e.batchId}</span>
        </Field>
        {e.measurement && (
          <Field label={t('Measurement')}>
            <span data-testid="measurement">
              {formatQuantity(e.measurement)} <span className="font-normal text-slate-600">· {t('material: {material}', { material: t(e.measurement.material) })}</span>
            </span>
          </Field>
        )}
        {Object.entries(e.quantities ?? {}).map(([k, q]) => (
          <Field key={k} label={t(humanize(k))}>
            {formatQuantity(q)}
          </Field>
        ))}
        {e.dates?.manufacturedOn && <Field label={t('Manufactured')}>{formatDay(e.dates.manufacturedOn)}</Field>}
        {e.dates?.bestBefore && <Field label={t('Best before')}>{t('{date} (demo, 8 months per label)', { date: formatDay(e.dates.bestBefore) })}</Field>}
        {Object.entries(L)
          .filter(([k]) => !['lotIds', 'cartonRange', 'caseIds', 'shipmentCaseIds'].includes(k))
          .map(([k, v]) => (
            <Field key={k} label={t(humanize(k)).replace(/ id$/, ' ID')}>
              <span className="font-mono text-[12px]">{String(v)}</span>
            </Field>
          ))}
        {L.cartonRange && (
          <Field label={t('Cartons in case')}>
            <span className="font-mono text-[12px]">
              {L.cartonRange.first} … {L.cartonRange.last} ({L.cartonRange.count})
            </span>
          </Field>
        )}
        {L.caseIds && (
          <Field label={t('Case IDs')}>
            <span className="font-mono text-[12px]">{L.caseIds.join(', ')}</span>
          </Field>
        )}
        {L.shipmentCaseIds && (
          <Field label={t('Shipment cases')}>
            <span className="font-mono text-[12px]">{L.shipmentCaseIds.join(', ')}</span>
          </Field>
        )}
      </dl>
      {e.note && <p className="mt-2 text-[12.5px] text-slate-700">{t(e.note)}</p>}
      {e.checks && (
        <section className="mt-3">
          <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-600">{hotspot.id === 'uht-unit' && e.type === 'uht_treated' ? t('Recorded process condition') : t('Quality result')}</h3>
          <ul className="mt-1 space-y-1.5">
            {e.checks.map((c) => (
              <li key={c.name} className="rounded-md border border-slate-200 px-2.5 py-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-ink">{t(c.name)}</span>
                  <StatusBadge status={c.result} />
                </div>
                <p>{t('Observed: {observed}', { observed: t(c.observed) })}</p>
                <p className="text-[12px] text-slate-600">{t('Rule used (pretend): {rule}', { rule: t(c.rule) })}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {e.series?.map((s) => (
        <Chart
          key={s.sensorId}
          title={`${t(s.label)} (${t(s.material)})`}
          unit={s.unit}
          lines={[{ label: t(s.label), kind: 'observed', color: '#005BAC', points: s.readings.map((r) => ({ t: Date.parse(r.at), v: r.value })) }]}
          caption={t('Sensor {sensor}. Covers {from}–{to} on {day} (ICT), {n} readings.', {
            sensor: s.sensorId,
            from: formatClock(s.readings[0].at),
            to: formatClock(s.readings[s.readings.length - 1].at),
            day: formatTime(s.readings[0].at).split(',')[0],
            n: s.readings.length,
          })}
        />
      ))}
      {L.lotIds && (
        <section className="mt-3">
          <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-600">{t('Contributing lots')}</h3>
          <ul className="mt-1 space-y-1" data-testid="lots">
            {LOTS.filter((l) => L.lotIds!.includes(l.lotId)).map((l) => (
              <li key={l.lotId} className="rounded-md bg-slate-50 px-2.5 py-1.5">
                <span className="font-mono text-[12px] font-semibold">{l.lotId}</span>
                <span className="block text-[12px] text-slate-700">
                  {t(l.material)} · {t(l.supplier)} · {t(l.origin)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {showTrace && (
        <section className="mt-3">
          <h3 className="text-[12px] font-bold uppercase tracking-wide text-slate-600">{t('Carton {carton}: recorded links', { carton: IDS.carton })}</h3>
          <ol className="mt-1 space-y-1" data-testid="trace">
            {trace.links.map((l) => (
              <li key={l.label} className="flex items-start gap-2">
                <span
                  className={`mt-0.5 shrink-0 rounded-full px-2 text-[11.5px] font-semibold ${l.status === 'linked' ? 'bg-emerald-100 text-emerald-950' : l.status === 'gap' ? 'bg-red-100 text-red-950' : 'bg-slate-200/70 text-slate-700'}`}
                >
                  {l.status === 'linked' ? t('Linked') : l.status === 'gap' ? t('Gap') : t('Pending')}
                </span>
                <span>
                  <b>{t(l.label)}:</b> {l.detail}
                </span>
              </li>
            ))}
          </ol>
          {trace.shipmentBatchCaseIds.length > 0 && (
            <p className="mt-1 text-[12px] text-slate-700">
              {tx('Cases of {batch} in shipment {shipment}: {cases}. Other cases in the same shipment belong to other batches.', {
                batch: BATCH_ID,
                shipment: trace.shipmentId,
                cases: <span className="font-mono">{trace.shipmentBatchCaseIds.join(', ')}</span>,
              })}
            </p>
          )}
        </section>
      )}
      <details className="mt-3">
        <summary className="cursor-pointer py-1 text-[12px] font-bold uppercase tracking-wide text-slate-600">{t('Show the raw record (JSON)')}</summary>
        <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-ink p-3 font-mono text-[11.5px] leading-snug text-slate-100" data-testid="event-json">
          {JSON.stringify(e, null, 2)}
        </pre>
      </details>
    </div>
  );
}

function AiTab({ hotspot }: { hotspot: Hotspot }) {
  const t = useT();
  const a = AI[hotspot.id];
  const row = (label: string, text: string) => (
    <p className="mt-1.5">
      <b>{label}</b> {text}
    </p>
  );
  return (
    <div className="space-y-3 text-[13.5px] leading-relaxed text-slate-800" data-testid="ai-tab">
      <section className="rounded-xl border-2 border-ntf-yellow bg-amber-50 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <KindBadge kind="proposal" />
          <span className="rounded bg-white px-2 py-0.5 text-[12px] font-semibold text-ink ring-1 ring-slate-300">{t('How proven: {maturity}', { maturity: t(a.maturity) })}</span>
        </div>
        <h3 className="mt-2 text-[17px] font-bold text-ink">✦ {t(a.title)}</h3>
        {row(t('What it does:'), t(a.does))}
        {row(t('Data it needs:'), t(a.data))}
        {row(t('Numbers to track:'), t(a.measure))}
        {row(t('First step for your own chain:'), t(a.firstStep))}
        {a.source && (
          <p className="mt-1.5">
            <SourceLink source={a.source} />
          </p>
        )}
      </section>
      <p className="text-[12.5px] text-slate-600">
        {t('This is an idea, not a result. “How proven” is our rough reading of how often teams use this today. Test it on your own data before you count on a gain.')}
      </p>
    </div>
  );
}
