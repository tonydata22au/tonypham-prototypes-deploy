import type { ReactNode } from 'react';
import { SOURCES } from '../data/fixture';
import { msg } from '../i18n';
import { useT } from './useT';

export type Kind = 'observed' | 'estimate' | 'proposal' | 'decision' | 'untested';

const STYLE: Record<Kind, string> = {
  observed: 'bg-dairy-blue text-white',
  estimate: 'border border-dashed border-dairy-blue text-dairy-blue bg-white',
  proposal: 'border border-ink text-ink bg-amber-50',
  decision: 'bg-ink text-white',
  untested: 'border border-slate-400 text-slate-700 bg-white',
};
const TEXT: Record<Kind, string> = {
  observed: msg('Observed'),
  estimate: msg('Estimate'),
  proposal: msg('Proposal'),
  decision: msg('Decision'),
  untested: msg('Not tested'),
};

/** Observed, estimated and decided information always carry a text label, never colour alone. */
export function KindBadge({ kind }: { kind: Kind }) {
  const t = useT();
  return <span className={`inline-block shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${STYLE[kind]}`}>{t(TEXT[kind])}</span>;
}

export function KindRow({ kind, children }: { kind: Kind; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 py-1 text-[13px] leading-snug text-slate-800">
      <KindBadge kind={kind} />
      <span>{children}</span>
    </li>
  );
}

export function StatusBadge({ status }: { status: 'pass' | 'fail' | 'info' | 'pending' }) {
  const t = useT();
  const s = {
    pass: ['bg-fresh-green text-white', t('✓ Pass')],
    fail: ['bg-ntf-red text-white', t('✕ Fail')],
    info: ['bg-dairy-blue text-white', t('Recorded')],
    pending: ['border border-dashed border-slate-400 text-slate-600', t('Awaiting')],
  }[status];
  return <span className={`inline-block shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold ${s[0]}`}>{s[1]}</span>;
}

export function SourceLink({ source }: { source: keyof typeof SOURCES }) {
  const t = useT();
  const s = SOURCES[source];
  return (
    <a href={s.url} target="_blank" rel="noreferrer" className="text-[12px] font-medium text-dairy-blue underline underline-offset-2">
      {t('Source: {label}', { label: s.label })}
    </a>
  );
}
