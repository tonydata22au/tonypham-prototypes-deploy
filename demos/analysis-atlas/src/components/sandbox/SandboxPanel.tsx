'use client';
import { useMemo, useState } from 'react';
import type { MethodDetail, Outputs, Params } from '@/content/types';
import { createRng } from '@/lib/rng';
import { bannerText, formatValue, pickVerdict } from '@/lib/sandbox/verdict';
import { renderTex } from '@/components/drawer/Formula';
import { sliderText } from '@/lib/sandbox/slider-text';
import { Chart } from './charts/Chart';

export const ILLUSTRATIVE_BADGE = 'Illustrative: simulated numbers, not computed by this method';

export function SandboxPanel({ detail }: { detail: MethodDetail }) {
  const { sandbox: spec } = detail;
  const [params, setParams] = useState<Params>(() => Object.fromEntries(spec.params.map((s) => [s.key, s.default])));
  // Recomputed synchronously on every slider change; a throwing compute degrades to "—" and the fallback banner.
  const out = useMemo<Outputs>(() => {
    try { return spec.compute(params, createRng(42)); } catch { return { values: {} }; }
  }, [spec, params]);
  const banner = bannerText(spec, out, pickVerdict(detail.interpretingResults.rules, out));
  const filled = useMemo(() => {
    try { return detail.formula.substituted?.(out, params) ?? null; } catch { return null; }
  }, [detail, out, params]);
  const filledHtml = filled && Object.values(out.values).every(Number.isFinite) ? renderTex(filled) : null;

  return (
    <div className="grid gap-3">
      {spec.mode === 'illustrative' && (
        <p className="m-0 w-fit rounded px-2 py-1 text-xs font-semibold" style={{ background: 'var(--warn-soft, #fef3c7)', color: 'var(--warn-text, #78350f)' }}>{ILLUSTRATIVE_BADGE}</p>
      )}
      <div className="grid gap-2">
        {spec.params.map((s) => {
          const t = sliderText(spec, s), id = `help-${s.key}`;
          return (
            <div key={s.key} className="grid gap-1 text-sm">
              <label className="grid gap-1">
                <span className="flex justify-between"><span>{s.label}</span><span className="font-mono">{formatValue(params[s.key])}</span></span>
                <input type="range" aria-label={s.label} aria-describedby={`${id}-m ${id}-d`} min={s.min} max={s.max} step={s.step} value={params[s.key]}
                  onChange={(e) => setParams((p) => ({ ...p, [s.key]: Number(e.target.value) }))} />
              </label>
              <p id={`${id}-m`} className="m-0 text-xs" style={{ color: 'var(--muted, #475569)' }}>{t.meaning && <><strong>In business terms:</strong> {t.meaning}</>}</p>
              <p id={`${id}-d`} className="m-0 text-xs" style={{ color: 'var(--muted, #475569)' }}>{t.fromData && <><strong>From your data:</strong> {t.fromData}</>}</p>
            </div>
          );
        })}
      </div>
      {spec.prep && spec.prep.length > 0 && (
        <div className="grid gap-1">
          <h4 id="prep-h" className="m-0 text-sm">Before you trust the number</h4>
          <ol aria-labelledby="prep-h" className="m-0 list-decimal pl-5 text-sm">{spec.prep.map((x) => <li key={x}>{x}</li>)}</ol>
        </div>
      )}
      <p role="status" className="m-0 rounded-lg p-2 text-sm font-semibold" style={{ background: 'var(--accent-soft, #dbeafe)' }}>{banner}</p>
      <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        {Object.keys(spec.labels).map((k) => (
          <div key={k} className="contents"><dt style={{ color: 'var(--muted, #475569)' }}>{spec.labels[k]}</dt><dd className="m-0 font-mono">{formatValue(out.values[k], spec.labels[k])}</dd></div>
        ))}
      </dl>
      {filledHtml && <div className="overflow-x-auto" dangerouslySetInnerHTML={{ __html: filledHtml }} />}
      {out.chart && <Chart data={out.chart} />}
    </div>
  );
}
