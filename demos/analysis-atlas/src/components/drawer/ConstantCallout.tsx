import type { FixedConstant } from '@/content/types';

const KIND = { math: 'Fixed by the formula', convention: 'A common choice, not a rule' } as const;

/** One declared constant, laid out as in spec 4.5. */
export function ConstantCallout({ c }: { c: FixedConstant }) {
  return (
    <section className="atlas-callout grid gap-1 rounded-lg border-l-4 p-3 text-sm" data-kind={c.kind}
      style={{ background: 'var(--accent-soft, #dbeafe)', borderColor: 'var(--accent, #2563eb)', color: 'var(--text, #0f172a)' }}>
      <h4 className="m-0 text-base">{`Fixed constant · ${c.value}`}</h4>
      <p className="m-0 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--muted, #475569)' }}>{KIND[c.kind]}</p>
      <p className="m-0 font-semibold">{c.promise}</p>
      <p className="m-0">{c.whatItIs}</p>
      <p className="m-0 mt-1 font-semibold">When does it apply?</p>
      <ol className="m-0 list-decimal pl-5">{c.appliesWhen.map((a) => <li key={a}>{a}</li>)}</ol>
      <p className="m-0"><strong>Example:</strong> {c.example}</p>
      <p className="m-0"><strong>Takeaway:</strong> {c.takeaway}</p>
      <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="w-fit break-all underline">Source</a>
    </section>
  );
}
