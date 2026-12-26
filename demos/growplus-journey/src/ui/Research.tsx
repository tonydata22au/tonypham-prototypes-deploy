import { formatClock, formatDay, formatNumber, formatTime } from '../data/format';
import { FORECAST, FOULING } from '../data/research';
import { Chart } from './Chart';
import { KindBadge, KindRow, SourceLink } from './Badges';
import { useT } from './useT';

const ms = (iso: string) => Date.parse(iso);

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useT();
  return (
    <section className="mt-4 rounded-xl border border-slate-300 bg-white p-3" aria-label={title}>
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <KindBadge kind="proposal" />
        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">{t('Research-inspired · simulated')}</span>
      </div>
      <h3 className="text-[15px] font-bold text-ink">{title}</h3>
      {children}
    </section>
  );
}

/** Heat-exchanger panel: observed flow and temperature beside an estimated fouling trend. */
export function FoulingPanel({ available }: { available: boolean }) {
  const t = useT();
  if (!available)
    return (
      <Frame title={t('Heat-exchanger fouling watch')}>
        <p className="mt-1 text-[13px] text-slate-700">{t('Process data appears once this run has been treated. Nothing is shown before it is recorded.')}</p>
      </Frame>
    );
  const obs = FOULING.observed;
  return (
    <Frame title={t('Heat-exchanger fouling watch')}>
      <p className="mt-1 text-[13px] text-slate-700">
        {t('{equipment}. Milk deposits on the plates impede heat transfer, so the line needs a hotter heating medium for the same product temperature.', { equipment: t(FOULING.equipment) })}
      </p>
      <Chart
        title={t('Observed: product and heating-medium temperature')}
        unit="°C"
        lines={[
          { label: t('Heating medium'), kind: 'observed', color: '#B45309', points: obs.map((o) => ({ t: ms(o.at), v: o.medium })) },
          { label: t('Product outlet'), kind: 'observed', color: '#005BAC', points: obs.map((o) => ({ t: ms(o.at), v: o.outlet })) },
        ]}
        caption={t('Recorded readings, {from}–{to} on {day} (ICT). The outlet stays near 137 °C while the medium rises.', { from: formatClock(obs[0].at), to: formatClock(obs[obs.length - 1].at), day: formatDay(obs[0].at.slice(0, 10)) })}
      />
      <Chart
        title={t('Observed: product flow')}
        unit="L/h"
        lines={[{ label: t('Product flow'), kind: 'observed', color: '#005BAC', points: obs.map((o) => ({ t: ms(o.at), v: o.flow })) }]}
        caption={t('Recorded readings over the same run.')}
      />
      <Chart
        title={t('Estimate: deposit thickness')}
        unit="µm"
        threshold={{ v: FOULING.alertUm, label: t('Scenario alert {um} µm', { um: FOULING.alertUm }) }}
        lines={[
          { label: t('Estimated deposit'), kind: 'estimate', color: '#005BAC', points: FOULING.estimate.filter((e) => !e.projected).map((e) => ({ t: ms(e.at), v: e.um })) },
          { label: t('Projection'), kind: 'projection', color: '#64748B', points: FOULING.estimate.filter((e, i, a) => e.projected || a[i + 1]?.projected).map((e) => ({ t: ms(e.at), v: e.um })) },
        ]}
        caption={t(FOULING.method)}
      />
      <ul className="mt-2">
        <KindRow kind="observed">{t('Flow and temperatures above are recorded readings.')}</KindRow>
        <KindRow kind="estimate">{t('Deposit thickness is derived from those readings and the exchanger geometry. Nobody measured it.')}</KindRow>
        <KindRow kind="proposal">
          {t(FOULING.suggestion)} {t('Warning lead time about {hours} h.', { hours: formatNumber(FOULING.leadTimeH) })}
        </KindRow>
        <KindRow kind="decision">{t(FOULING.decision)}</KindRow>
        <KindRow kind="untested">{t(FOULING.evaluation)}</KindRow>
      </ul>
      <SourceLink source="fouling" />
    </Frame>
  );
}

/** Dispatch planner panel: forecast vs open orders, available cases and remaining shelf life. */
export function ForecastPanel({ nowMs }: { nowMs: number }) {
  const t = useT();
  if (nowMs < ms(FORECAST.madeAt))
    return (
      <Frame title={t('Next week’s allocation')}>
        <p className="mt-1 text-[13px] text-slate-700">{t('The planner’s forecast is made on {time}. It appears when the scenario reaches that time.', { time: formatTime(FORECAST.madeAt) })}</p>
      </Frame>
    );
  return (
    <Frame title={t('Next week’s allocation')}>
      <p className="mt-1 text-[13px] text-slate-700">
        {t('Forecast made {time} for {week}. Units: {unit}. Baseline and model columns are estimates; proposed is the planner’s decision.', {
          time: formatTime(FORECAST.madeAt),
          week: t(FORECAST.week),
          unit: t(FORECAST.unit),
        })}
      </p>
      <ul className="mt-2 space-y-2" aria-label={t('Forecast, open orders and proposed allocation by route')}>
        {FORECAST.rows.map((r) => (
          <li key={r.route} className="rounded-lg border border-slate-200 px-2.5 py-2">
            <p className="text-[13px] font-semibold text-ink">{t(r.route)}</p>
            <p className="text-[12px] text-slate-600">
              {t('Flags: {flags}', { flags: [r.promo && t('promotion'), r.tet && t('Tết'), r.stockout && t('stockout last week')].filter(Boolean).join(', ') || t('none') })}
            </p>
            <dl className="mt-1 grid grid-cols-5 gap-1 text-center text-[11px] text-slate-600">
              {[
                [t('Last week'), r.lastWeek],
                [t('Baseline'), r.baseline],
                [t('Model'), r.model],
                [t('Open orders'), r.openOrders],
                [t('Proposed'), r.proposed],
              ].map(([k, v]) => (
                <div key={k} className="rounded bg-slate-50 px-1 py-1">
                  <dt className="leading-tight">{k}</dt>
                  <dd className="text-[14px] font-bold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <ul className="mt-2">
        {FORECAST.available.map((a) => (
          <KindRow key={a.batchId} kind="observed">
            {t('{batch}: {cases} cases at the depot, best before {date}, {days} days of shelf life left on the forecast date.', { batch: a.batchId, cases: a.cases, date: formatDay(a.bestBefore), days: a.shelfLifeDays })}
          </KindRow>
        ))}
        <KindRow kind="estimate">
          {t('Error on later weeks ({weeks}): baseline WAPE {baseline} %, model WAPE {model} %. WAPE is weighted absolute percentage error; lower is better.', {
            weeks: t(FORECAST.holdout.weeks),
            baseline: formatNumber(FORECAST.holdout.baselineWape),
            model: formatNumber(FORECAST.holdout.modelWape),
          })}
        </KindRow>
        <KindRow kind="decision">{t(FORECAST.decision)}</KindRow>
        <KindRow kind="untested">{t(FORECAST.untested)}</KindRow>
      </ul>
      <p className="mt-1 text-[12px] text-slate-600">{t(FORECAST.method)}</p>
      <SourceLink source="forecast" />
    </Frame>
  );
}
