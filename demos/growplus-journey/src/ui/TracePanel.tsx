import { useEffect, useRef } from 'react';
import { BATCH_ID, EVENTS, IDS, OTHER_BATCH_ID, eventById } from '../data/fixture';
import { formatNumber } from '../data/format';
import { recordedEvents, traceCarton } from '../data/twin';
import { appStore, useApp } from '../store';
import { GAP, LIST_WIDTH, drawerBox } from './sizes';
import { useT, tx } from './useT';
import { msg } from '../i18n';
import { useViewport } from './useViewport';

/** The blend's batch volume, from its own record. */
const BATCH_LITRES = EVENTS.find((e) => e.type === 'blend_batch_started')!.quantities!.batchVolume.value;

const STATUS = {
  linked: ['bg-ntf-green text-white', msg('✓ Linked')],
  pending: ['border border-dashed border-slate-400 text-slate-600', msg('Not yet')],
  gap: ['bg-ntf-red text-white', msg('! Gap')],
} as const;

/** Simulate Recall / Batch Trace: where this batch's records reach, from ingredient lots to the shopper's carton. */
export function TracePanel() {
  const trace = useApp((s) => s.trace);
  const released = useApp((s) => s.released);
  const source = useApp((s) => s.source);
  const webgl = useApp((s) => s.webgl);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { w, h } = useViewport();
  const t = useT();

  useEffect(() => {
    if (trace) titleRef.current?.focus();
  }, [trace]);

  if (!trace) return null;
  const st = appStore.getState();
  const events = recordedEvents(released);
  const tr = traceCarton(IDS.carton, events, trace.batchId);
  const batchRecords = events.filter((e) => e.batchId === trace.batchId).length;
  const linked = (label: string) => tr.links.find((l) => l.label === label)?.status === 'linked';
  const tracked = new Set([...tr.batchCaseIds, ...(tr.caseId ? [tr.caseId] : [])]);
  const atFactory = tr.shipmentId ? tr.batchCaseIds.filter((c) => !tr.shipmentBatchCaseIds.includes(c)) : [];
  const reachedRetail = linked('Shipment → store');
  const box = drawerBox(w, h);
  const style =
    box.side === 'left'
      ? { left: webgl === 'failed' ? LIST_WIDTH + GAP * 2 : 0, width: box.width, top: 'var(--header-h)', bottom: 'var(--bar-h)' }
      : { left: 0, right: 0, height: box.height, bottom: 'var(--bar-h)' };
  const counts: Array<[string, string]> = [
    [t('Ingredient lots'), tr.lotIds.length ? String(tr.lotIds.length) : '–'],
    [t('Cases tracked'), tracked.size ? String(tracked.size) : '–'],
    [t('Shipments'), tr.shipmentId ? '1' : '–'],
    [t('Stores'), reachedRetail ? '1' : '–'],
    [t('Cartons scanned'), linked('Carton → scan') ? '1' : '–'],
  ];

  return (
    <aside
      aria-labelledby="trace-title"
      className={`absolute z-40 flex flex-col overflow-hidden bg-white shadow-2xl ring-2 ring-ntf-yellow ${box.side === 'left' ? 'border-r border-slate-200' : 'rounded-t-2xl'}`}
      style={style}
      data-testid="trace-panel"
    >
      <div className="border-b border-slate-200 bg-ntf-yellow/25 px-4 pb-2 pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-ink px-2.5 py-0.5 text-[12px] font-bold text-white">{t('Simulate recall')}</span>
          <button type="button" onClick={() => st.endTrace()} className="min-h-10 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold hover:bg-slate-100" data-testid="trace-exit">
            ✕ {t('Exit trace')}
          </button>
        </div>
        <h2 id="trace-title" ref={titleRef} tabIndex={-1} className="mt-1.5 text-lg font-bold leading-tight text-ink outline-none">
          {tx('Batch trace {batch}', { batch: <span className="font-mono">{trace.batchId}</span> })}
        </h2>
        <p className="mt-0.5 text-[12.5px] text-slate-700">
          {source === 'cloud' ? t('{n} batch records from the product cloud', { n: batchRecords }) : t('{n} batch records from the built-in records', { n: batchRecords })}
        </p>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-3 text-[13.5px] leading-snug">
        <p className="text-slate-800">
          {t('A recall starts from one batch. This trace shows every place the batch’s records reach. The yellow line on the map is the path the batch took.')}
        </p>
        {!reachedRetail && (
          <p className="mt-2 rounded-lg border border-dashed border-slate-400 p-2 text-slate-700" data-testid="trace-not-retail">
            {t('The batch has not reached the store yet. The trace shows the checkpoints recorded so far.')}
          </p>
        )}
        <dl className="mt-3 grid grid-cols-5 gap-1 text-center" data-testid="trace-counts">
          {counts.map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse rounded-lg bg-slate-100 px-1 py-1.5">
              <dt className="text-[10.5px] leading-tight text-slate-600">{label}</dt>
              <dd className="text-[18px] font-extrabold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <h3 className="mt-4 text-[12px] font-bold uppercase tracking-wide text-slate-600">{t('Links in the record')}</h3>
        <ol className="mt-1 space-y-1" data-testid="trace-links">
          {tr.links.map((l) => {
            const hotspot = l.eventId ? eventById(l.eventId)?.hotspotId : undefined;
            const [cls, text] = STATUS[l.status];
            return (
              <li key={l.label}>
                <button
                  type="button"
                  disabled={!hotspot}
                  onClick={() => hotspot && st.look(hotspot)}
                  className="flex w-full items-start gap-2 rounded-lg border border-slate-200 px-2 py-1.5 text-left hover:bg-slate-50 disabled:cursor-default disabled:hover:bg-transparent"
                  data-status={l.status}
                >
                  <span className={`mt-0.5 inline-block w-[68px] shrink-0 rounded px-1 py-0.5 text-center text-[11px] font-bold ${cls}`}>{t(text)}</span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink">{t(l.label)}</span>
                    <span className="block break-words text-[12.5px] text-slate-700 [overflow-wrap:anywhere]">{l.detail}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {tr.shipmentId && (
          <>
            <h3 className="mt-4 text-[12px] font-bold uppercase tracking-wide text-slate-600">{t('Where to act')}</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-800" data-testid="trace-act">
              <li>
                {tx('Stop the cases in shipment {shipment}: {cases}.', { shipment: <span className="font-mono">{tr.shipmentId}</span>, cases: <span className="font-mono">{tr.shipmentBatchCaseIds.join(', ')}</span> })}
              </li>
              {atFactory.length > 0 && (
                <li>
                  {tx('Hold the cases still at the factory: {cases}.', { cases: <span className="font-mono">{atFactory.join(', ')}</span> })}
                </li>
              )}
              <li>
                {tx('Leave case {case} alone. It rode in the same shipment but belongs to batch {other}, not {batch}.', {
                  case: <span className="font-mono">{IDS.otherBatchCase}</span>,
                  other: <span className="font-mono">{OTHER_BATCH_ID}</span>,
                  batch: BATCH_ID,
                })}
              </li>
            </ul>
          </>
        )}
        {tr.shipmentId && (
          <p className="mt-3 rounded-lg bg-slate-100 p-2 text-[12.5px] text-slate-700" data-testid="trace-scale">
            {t('A real batch of {litres} L fills about {cartons} cartons, or about {cases} cases of 48. This demo tracks {tracked} of them.', {
              litres: formatNumber(BATCH_LITRES),
              cartons: formatNumber(Math.round(BATCH_LITRES / 0.18 / 100) * 100),
              cases: formatNumber(Math.round(BATCH_LITRES / 0.18 / 48 / 10) * 10),
              tracked: tracked.size,
            })}
          </p>
        )}
        <p className="mt-4 text-[12px] text-slate-600">{t('Press a linked step to fly to its checkpoint. Exit trace returns you to where you were.')}</p>
      </div>
    </aside>
  );
}
