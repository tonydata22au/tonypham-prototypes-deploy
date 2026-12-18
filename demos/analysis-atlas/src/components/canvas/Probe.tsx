import type { ProbeKind } from '@/content/types';

// Tiny line-art previews (64x32 viewBox) so a choice can be answered by looking, not by knowing a term.
const dots = (pts: [number, number][]) => pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.8} fill="currentColor" stroke="none" />);
const bars = (xs: number[], h: number[]) => xs.map((x, i) => <rect key={i} x={x} y={28 - h[i]} width={5} height={h[i]} />);

const ART: Record<ProbeKind, { label: string; art: React.ReactNode }> = {
  bell: { label: 'Bell-shaped: most values in the middle', art: <path d="M4 28 C20 28 22 4 32 4 S44 28 60 28" /> },
  lopsided: { label: 'Lopsided: a long tail on one side', art: <path d="M4 28 C10 28 12 4 18 4 S34 26 60 28" /> },
  extremes: { label: 'Some extreme values far from the rest', art: <>{dots([[10,22],[16,20],[22,23],[28,21],[34,22],[58,4]])}</> },
  'no-extremes': { label: 'No extreme values', art: <>{dots([[12,18],[18,22],[24,16],[30,21],[36,17],[44,20]])}</> },
  straight: { label: 'Points follow a straight line', art: <><path d="M6 28 L58 6" />{dots([[12,24],[22,21],[32,16],[42,13],[52,8]])}</> },
  curved: { label: 'Points follow a curve', art: <><path d="M6 28 C26 28 44 18 58 4" />{dots([[14,27],[28,25],[40,19],[50,12]])}</> },
  'two-groups': { label: 'Two groups to compare', art: <>{bars([14, 42], [14, 22])}</> },
  'many-groups': { label: 'Three or more groups to compare', art: <>{bars([8, 24, 40, 54], [12, 20, 8, 16])}</> },
  paired: { label: 'The same people measured twice', art: <><path d="M10 24 L26 10 M30 24 L46 10" />{dots([[10,24],[26,10],[30,24],[46,10]])}</> },
  separate: { label: 'Two separate sets of people', art: <><circle cx={20} cy={16} r={9} /><circle cx={44} cy={16} r={9} /></> },
  trend: { label: 'A steady rise or fall over time', art: <path d="M4 26 L16 20 L28 22 L40 12 L60 6" /> },
  seasonal: { label: 'A pattern that repeats over time', art: <path d="M4 16 C10 2 16 2 22 16 S34 30 40 16 S52 2 60 16" /> },
  flat: { label: 'Flat over time', art: <path d="M4 16 L20 15 L34 17 L48 15 L60 16" /> },
  'many-zeros': { label: 'Lots of zeros', art: <>{bars([6, 40], [26, 3])}{dots([[24,26],[32,26],[48,26]])}</> },
  clumped: { label: 'Points bunch up in clusters', art: <>{dots([[14,10],[18,13],[12,14],[46,22],[50,19],[44,25]])}</> },
  scattered: { label: 'Points spread out evenly', art: <>{dots([[8,8],[24,24],[36,10],[50,26],[58,12],[16,18],[44,16]])}</> },
  'before-after-control': { label: 'Before and after, with a comparison group', art: <><path d="M6 24 L30 18 L58 8" /><path d="M6 26 L30 22 L58 18" strokeDasharray="3 3" /></> },
  'before-after-only': { label: 'Before and after, no comparison group', art: <><path d="M6 24 L30 20 M34 10 L58 6" /><path d="M32 4 L32 28" strokeDasharray="2 3" /></> },
};

export function Probe({ kind }: { kind: ProbeKind }) {
  const { label, art } = ART[kind];
  return (
    <svg role="img" aria-label={label} viewBox="0 0 64 32" width={64} height={32} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      {art}
    </svg>
  );
}
