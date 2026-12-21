import type { MethodStub } from '@/content/types';

export function ComingSoonCard({ stub }: { stub: MethodStub }) {
  return (
    <div className="rounded-xl border border-dashed p-4" style={{ borderColor: 'var(--border, #cbd5e1)' }}>
      <p className="m-0 mb-2 text-sm font-semibold">Full guide coming</p>
      <p className="m-0 mb-3 text-sm">{stub.summary}</p>
      <p className="m-0 mb-1 text-xs" style={{ color: 'var(--muted, #475569)' }}>You might reach for it when you say:</p>
      <ul className="m-0 list-disc pl-5 text-sm">{stub.triggers.map((t) => <li key={t}>{t}</li>)}</ul>
    </div>
  );
}
