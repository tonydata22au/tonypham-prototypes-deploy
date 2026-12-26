// Line icons for the panels, on a 24 × 24 grid. Each one sits beside a word or inside a named button.
const wheel = (x: number) => `M${x} 19.3a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z`;

const PATHS = {
  overview: 'M4 4h6.5v6.5H4z M13.5 4H20v6.5h-6.5z M4 13.5h6.5V20H4z M13.5 13.5H20V20h-6.5z',
  pin: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  truck: `M4.7 17.5H2.5v-11h11v11H8.3 M13.5 10h4l4 3.6v3.9h-2.3 M15.4 17.5h-1.9 ${wheel(6.5)} ${wheel(17.3)}`,
  van: `M4.7 17.5H2.5V8A1.5 1.5 0 0 1 4 6.5h10.2c2.7 0 4.6 2.4 6 5.3.8 1.6 1.3 2.6 1.3 3.7v2h-2.3 M15.4 17.5H8.3 M13.7 6.5V12h6.4 ${wheel(6.5)} ${wheel(17.3)}`,
  tanker: `M5.5 6.5H11a4 4 0 0 1 0 8H5.5a4 4 0 0 1 0-8z M16 9.5h2.4l3.1 3.3v4.7h-2.3 M16 9.5v8 M2.5 17.5h2.2 M8.3 17.5h7.1 ${wheel(6.5)} ${wheel(17.3)}`,
  forklift: `M4 16V10.5h4.8l2.8 5.5 M8.8 10.5V6H5.2v4.5 M14.5 4.5v13h6.8 ${wheel(5.2)} ${wheel(11.3)}`,
  checks: 'M8.5 5h-2A1.5 1.5 0 0 0 5 6.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V6.5A1.5 1.5 0 0 0 17.5 5h-2 M8.5 3.5h7v3h-7z M8.8 13.4l2.3 2.3 4.2-4.6',
  trace: 'M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15 M6 21.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M18 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  spark: 'M12 3.5l1.9 6.6 6.6 1.9-6.6 1.9-1.9 6.6-1.9-6.6L3.5 12l6.6-1.9z',
  book: 'M12 6.5C10 5 7 4.5 3.5 4.5V18c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.5C17 4.5 14 5 12 6.5z M12 6.5V20',
  record: 'M12 3.5c4.4 0 7.5 1.3 7.5 3s-3.1 3-7.5 3-7.5-1.3-7.5-3 3.1-3 7.5-3z M4.5 6.5v11c0 1.7 3.1 3 7.5 3s7.5-1.3 7.5-3v-11 M4.5 12c0 1.7 3.1 3 7.5 3s7.5-1.3 7.5-3',
  cloud: 'M7 18.5a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.6-.8 4.9 4.9 0 0 1-.8 9.8z',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M15.3 15.3l5.2 5.2',
  close: 'M6 6l12 12 M18 6L6 18',
  left: 'M14.5 5.5L8 12l6.5 6.5',
  right: 'M9.5 5.5L16 12l-6.5 6.5',
  down: 'M5.5 9.5L12 16l6.5-6.5',
  up: 'M5.5 14.5L12 8l6.5 6.5',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d={PATHS[name]} />
    </svg>
  );
}
