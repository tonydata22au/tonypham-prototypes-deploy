import { getLang } from '../i18n';
import { TIME_ZONE } from './fixture';
import type { Quantity } from './types';

const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function pick(ms: number) {
  const p = Object.fromEntries(parts.formatToParts(ms).map((x) => [x.type, x.value]));
  return p as Record<'day' | 'month' | 'year' | 'hour' | 'minute', string>;
}

const toMs = (t: string | number) => (typeof t === 'number' ? t : Date.parse(t));

const vi = () => getLang() === 'vi';
/** Month number "10" for the Vietnamese day/month/year style. */
const monthNum = (ms: number) => new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, month: 'numeric' }).format(ms);

/** "21 Oct 2026, 07:15 ICT" (Vietnamese: "21/10/2026, 07:15 ICT"), always in Asia/Ho_Chi_Minh whatever the viewer's time zone. */
export function formatTime(t: string | number): string {
  const ms = toMs(t);
  const p = pick(ms);
  return vi() ? `${p.day}/${monthNum(ms)}/${p.year}, ${p.hour}:${p.minute} ICT` : `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ICT`;
}

/** "07:15" in Asia/Ho_Chi_Minh. */
export function formatClock(t: string | number): string {
  const p = pick(toMs(t));
  return `${p.hour}:${p.minute}`;
}

/** "21 Oct 07:15" in Asia/Ho_Chi_Minh, for chart axes. */
export function formatShort(t: string | number): string {
  const ms = toMs(t);
  const p = pick(ms);
  return vi() ? `${p.day}/${monthNum(ms)} ${p.hour}:${p.minute}` : `${p.day} ${p.month} ${p.hour}:${p.minute}`;
}

/** A calendar date such as "2027-06-22" -> "22 Jun 2027", with no time-zone shift. */
export function formatDay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (vi()) return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  const month = new Date(Date.UTC(y, m - 1, d)).toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
  return `${String(d).padStart(2, '0')} ${month} ${y}`;
}

/** Whole days from `nowMs` to the end of the best-before day in Vietnam. */
export function daysRemaining(bestBefore: string, nowMs: number): number {
  const end = Date.parse(`${bestBefore}T23:59:59+07:00`);
  return Math.floor((end - nowMs) / 86_400_000);
}

export function formatNumber(v: number): string {
  return v.toLocaleString(vi() ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 });
}

export function formatQuantity(q: Quantity): string {
  return `${formatNumber(q.value)} ${q.unit}`;
}

/** "netWeight" -> "Net weight". */
export function humanize(key: string): string {
  const s = key.replace(/([A-Z])/g, ' $1').toLowerCase();
  return (s.charAt(0).toUpperCase() + s.slice(1)).replace(/\buht\b/i, 'UHT').replace(/\brfid\b/i, 'RFID').replace(/\bepc\b/i, 'EPC');
}

/** "pallet_stored" -> "Pallet stored". */
export const eventName = (type: string) => humanize(type.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()));
