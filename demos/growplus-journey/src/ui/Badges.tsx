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
    pass: ['bg-emerald-100 text-emerald-950', t('✓ Pass')],
    fail: ['bg-red-100 text-red-950', t('✕ Fail')],
    info: ['bg-sky-100 text-sky-950', t('Recorded')],
    pending: ['bg-slate-200/70 text-slate-700', t('Awaiting')],
  }[status];
  return <span className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-semibold leading-tight ${s[0]}`}>{s[1]}</span>;
}

const TONE = {
  blue: ['bg-sky-100 text-sky-950', 'bg-dairy-blue'],
  amber: ['bg-amber-100 text-amber-950', 'bg-amber-500'],
  green: ['bg-emerald-100 text-emerald-950', 'bg-ntf-green'],
  grey: ['bg-slate-200/70 text-slate-700', 'bg-slate-400'],
} as const;

/** What something is doing now: blue moves, amber is being worked on, green passed, grey waits. The words say it too. */
export function TonePill({ tone, children }: { tone: keyof typeof TONE; children: ReactNode }) {
  return (
    <span className={`inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold leading-tight ${TONE[tone][0]}`} data-tone={tone}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${TONE[tone][1]}`} />
      <span className="truncate">{children}</span>
    </span>
  );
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
