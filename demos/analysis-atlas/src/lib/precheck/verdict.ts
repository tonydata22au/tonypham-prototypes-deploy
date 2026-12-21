import type { CheckId, ColumnType, MethodTags, Playbook } from '@/content/types';
import { COLUMN_LABEL } from '@/content/types';
import type { Answers } from '@/lib/playbook/recipe';
import type { FileProfile } from './profile';

export type FlagLevel = 'ok' | 'at-risk' | 'no-fit' | 'unknown';
/** `rule` is the threshold in plain words, shown on screen next to the flag. */
export interface Flag { check: CheckId | 'outcome-type'; level: FlagLevel; rule: string }

const RULE: Record<Exclude<Flag['check'], 'outcome-type' | 'min-rows' | 'min-rows-per-group'>, string> = {
  'roughly-normal': 'Values bunch up on one side. A lot of lean is a poor fit and a little is a risk (rule of thumb)',
  'no-extreme-outliers': 'More than 1 in 100 values sits far from the rest: a risk. More than 1 in 20: a poor fit (rule of thumb)',
  'interval-scale': 'A rating scale with 7 points or fewer is a risk, because the gaps between points may not be equal (rule of thumb)',
  'few-missing': 'More than 1 in 20 answers is blank: a risk. More than 3 in 10: a poor fit (rule of thumb)',
  'not-many-zeros': 'More than 3 in 10 values are zero: a risk. More than 6 in 10: a poor fit (rule of thumb)',
  'no-duplicates': 'Any row that appears twice, word for word, is a risk (rule of thumb)',
};
const rowsRule = (n: number, where: string) => `Needs about ${n} rows${where}. Fewer is a risk. Fewer than half of that is a poor fit (rule of thumb)`;

const NOT_IN_A_FILE: ColumnType[] = ['time-to-event', 'network', 'location'];
const ACCEPTS: Partial<Record<ColumnType, ColumnType[]>> = {
  number: ['number', 'count', 'ordered-scale'], category: ['category', 'yes-no', 'ordered-scale'], text: ['text', 'category'],
};
export const accepts = (want: ColumnType, got: ColumnType) => (ACCEPTS[want] ?? [want]).includes(got);

const high = (v: number | undefined, risk: number, fit: number): FlagLevel =>
  v === undefined || Number.isNaN(v) ? 'unknown' : v > fit ? 'no-fit' : v > risk ? 'at-risk' : 'ok';
const low = (v: number, min: number): FlagLevel => (v < min / 2 ? 'no-fit' : v < min ? 'at-risk' : 'ok');
const RANK: Record<FlagLevel, number> = { ok: 0, unknown: 1, 'at-risk': 1, 'no-fit': 2 };

export function verdictFor(tags: MethodTags, p: FileProfile): { verdict: 'fits' | 'at-risk' | 'no-fit'; flags: Flag[] } {
  const o = p.outcome, blank = o.filled === 0, flags: Flag[] = [];
  const add = (check: Flag['check'], level: FlagLevel, rule: string) => flags.push({ check, level, rule });
  const on = (c: CheckId) => tags.checks.includes(c);

  // Empty `outcome` = the technique has no answer column (clustering, data checks): nothing to match.
  const measurable = tags.outcome.filter((t) => !NOT_IN_A_FILE.includes(t));
  if (tags.outcome.length) add('outcome-type', blank || !measurable.length ? 'unknown' : measurable.some((t) => accepts(t, o.type)) ? 'ok' : 'no-fit',
    `Needs a column that holds ${tags.outcome.map((t) => COLUMN_LABEL[t]).join(' or ')}${measurable.length ? '' : '. A file cannot show this, so check it yourself'}`);
  add('min-rows', low(p.rows, tags.minRows), rowsRule(tags.minRows, ''));

  if (on('roughly-normal')) add('roughly-normal', blank ? 'unknown' : high(o.skew === undefined ? undefined : Math.abs(o.skew), 1, 2), RULE['roughly-normal']);
  if (on('no-extreme-outliers')) add('no-extreme-outliers', blank ? 'unknown' : high(o.beyondFences, 0.01, 0.05), RULE['no-extreme-outliers']);
  if (on('min-rows-per-group')) {
    const sizes = Object.values(p.groupSizes ?? {});
    add('min-rows-per-group', sizes.length < 2 ? 'unknown' : low(Math.min(...sizes), tags.minRows), rowsRule(tags.minRows, ' in the smallest group'));
  }
  if (on('interval-scale')) add('interval-scale', blank ? 'unknown' : o.type === 'ordered-scale' && (o.scalePoints ?? 0) <= 7 ? 'at-risk' : 'ok', RULE['interval-scale']);
  if (on('few-missing')) add('few-missing', blank ? 'no-fit' : high((p.rows - o.filled) / p.rows, 0.05, 0.3), RULE['few-missing']);
  if (on('not-many-zeros')) add('not-many-zeros', blank ? 'unknown' : high(o.zeroShare, 0.3, 0.6), RULE['not-many-zeros']);
  if (on('no-duplicates')) add('no-duplicates', p.duplicates > 0 ? 'at-risk' : 'ok', RULE['no-duplicates']);

  const worst = Math.max(...flags.map((f) => RANK[f.level]));
  return { verdict: worst === 2 ? 'no-fit' : worst === 1 ? 'at-risk' : 'fits', flags };
}

/** Picks each option whose `when` rule matches what the file shows. A check it cannot measure, or with no matching option, is left out. */
export function detectAnswers(pb: Playbook, p: FileProfile): Answers {
  const out: Answers = {}, sizes = Object.values(p.groupSizes ?? {});
  for (const c of pb.checks) {
    if (!c.detectFrom) continue;
    const value = c.detectFrom === 'zero-share' ? p.outcome.zeroShare : c.detectFrom === 'group-size' ? (sizes.length ? Math.min(...sizes) : undefined) : undefined;
    const hit = c.options.find(({ when: w }) => w && (c.detectFrom === 'outcome-type'
      ? p.outcome.filled > 0 && !!w.types?.includes(p.outcome.type)
      : value !== undefined && !Number.isNaN(value) && (w.below === undefined || value < w.below) && (w.atLeast === undefined || value >= w.atLeast)));
    if (hit) out[c.id] = hit.id;
  }
  return out;
}

export const flagsByCheck = (flags: Flag[]): Partial<Record<CheckId, Flag>> =>
  Object.fromEntries(flags.filter((f) => f.check !== 'outcome-type').map((f) => [f.check, f]));
