import { BATCH_ID, PRODUCT, SCAN_EVENT_IDS } from '../data/fixture';
import { formatDay, formatShort } from '../data/format';
import type { HotspotId } from '../data/types';
import { buildTwin, consumerTimeline, upcomingCheckpoints } from '../data/twin';
import { appStore, useApp } from '../store';
import { tx, useT } from './useT';

/** The scan result, large enough to read from across a room. Used on the phone and in the Carton QR panel. */
export function ScanResult({ scanned }: { scanned: boolean }) {
  const t = useT();
  if (!scanned)
    return (
      <p className="rounded-xl border-2 border-dashed border-slate-400 px-3 py-3 text-[15px] font-semibold text-slate-700" data-testid="scan-result">
        {t('Not scanned yet. Scanning works once the carton reaches the store.')}
      </p>
    );
  return (
    <div className="rounded-xl bg-ntf-green px-3 py-3 text-white shadow-md" data-testid="scan-result" role="status">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-[26px] font-black text-ntf-green" aria-hidden="true">
          ✓
        </span>
        <p className="text-[21px] font-extrabold leading-tight">{t('Record found')}</p>
      </div>
      <p className="mt-2 text-[16px] font-semibold leading-snug">
        {tx('This carton is from batch {batch}.', { batch: <span className="whitespace-nowrap font-mono">{BATCH_ID}</span> })}
      </p>
    </div>
  );
}

/** The shopper's phone view. The 3D phone, this preview and the inspector all read the same twin. */
export function PhonePreview({ highlight }: { highlight?: HotspotId }) {
  const t = useT();
  const released = useApp((s) => s.released);
  const twin = buildTwin(released, 0);
  const lines = consumerTimeline(released);
  const scanned = released.includes(SCAN_EVENT_IDS[0]);
  const upcoming = upcomingCheckpoints(released).length;
  const extraLots = Math.max(0, twin.lots.length - 1);

  return (
    <div className="mx-auto w-full max-w-[300px] rounded-[34px] bg-ink p-2.5 shadow-xl" role="group" aria-label={t('Consumer provenance preview on a phone')} data-testid="phone">
      <div className="overflow-hidden rounded-[26px] bg-crisp text-[13px] leading-snug text-ink">
        <div className="mx-auto mt-1.5 h-1.5 w-16 rounded-full bg-slate-300" aria-hidden="true" />
        <div className="flex items-center justify-between bg-ntf-green px-3 py-2 text-white">
          <span className="text-[12px] font-extrabold tracking-[0.08em]">NUTIFOOD</span>
          <span className="text-[12px] font-semibold">{t('Product check')}</span>
        </div>
        <div className="flex gap-3 px-3 pt-3">
          <div className="relative h-16 w-10 shrink-0 rounded-sm border border-slate-300 bg-white" aria-hidden="true">
            <div className="h-3.5 rounded-t-sm bg-ntf-red" />
            <div className="absolute bottom-1.5 right-1 h-4 w-4 bg-[repeating-linear-gradient(90deg,#0F172A_0_2px,#fff_2px_4px)]" />
          </div>
          <div>
            <p className="font-bold">{PRODUCT.short}</p>
            <p className="font-mono text-[12px]" data-testid="phone-carton">
              {t('Carton {id}', { id: twin.cartonId })}
            </p>
            <p className="font-mono text-[12px]" data-testid="phone-batch">
              {t('Batch {id}', { id: BATCH_ID })}
            </p>
          </div>
        </div>
        <div className="px-3 pt-3">
          <ScanResult scanned={scanned} />
        </div>
        <section className="px-3 pt-3">
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-600">{t('Where it began')}</h4>
          <p data-testid="phone-origin">
            {twin.origin.supplierLotId
              ? t('Milk powder lot {lot} from an {supplier}.', { lot: twin.origin.supplierLotId, supplier: t(twin.origin.place).toLowerCase() })
              : t('Shown once the ingredients are received at the factory.')}
            {twin.origin.supplierLotId && extraLots > 0 && ` ${t('Blended with {n} more recorded ingredient lots.', { n: extraLots })}`}
          </p>
        </section>
        <section className="px-3 pt-3">
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-600">{t('Journey so far')}</h4>
          <ol className="mt-1 space-y-1.5" data-testid="phone-journey">
            {lines.map((l) => (
              <li key={l.eventId} className={`border-l-2 pl-2 ${l.hotspotId === highlight ? 'border-ntf-green bg-emerald-50' : 'border-dairy-blue'}`}>
                <span className="block text-[11px] text-slate-600">{formatShort(l.recordedAt)}</span>
                {t(l.text)}
              </li>
            ))}
          </ol>
          {upcoming > 0 && (
            <p className="mt-1.5 text-[12px] text-slate-600" data-testid="phone-upcoming">
              {upcoming === 1
                ? t('1 more checkpoint to come. Its time appears only once recorded.')
                : t('{n} more checkpoints to come. Their times appear only once recorded.', { n: upcoming })}
            </p>
          )}
        </section>
        <section className="px-3 pt-3">
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-600">{t('Nutrition per 180 mL carton')}</h4>
          <table className="mt-1 w-full text-[12.5px]">
            <tbody>
              {PRODUCT.nutrition.map((n) => (
                <tr key={n.label} className="border-t border-slate-200">
                  <td className="py-0.5">{t(n.label)}</td>
                  <td className="py-0.5 text-right font-semibold">
                    {n.value} {n.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-0.5 text-[11px] text-slate-600">{t('From Nutifood’s product page (original, 180 mL).')}</p>
        </section>
        <section className="px-3 py-3">
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-600">{t('Best before')}</h4>
          <p data-testid="phone-best-before">{twin.bestBefore ? t('{date} (8 months from manufacture, per the label)', { date: formatDay(twin.bestBefore) }) : t('Shown once the carton is filled.')}</p>
        </section>
        {scanned && (
          <div className="px-3 pb-3">
            <button type="button" onClick={() => appStore.getState().openLearn('build')} className="min-h-10 w-full rounded-lg bg-ntf-yellow px-3 text-[13px] font-bold text-ink">
              {t('Build this for your own product')}
            </button>
          </div>
        )}
        <p className="bg-slate-100 px-3 py-1.5 text-center text-[11px] font-semibold text-slate-700">{t('Simulated batch data')}</p>
      </div>
    </div>
  );
}
