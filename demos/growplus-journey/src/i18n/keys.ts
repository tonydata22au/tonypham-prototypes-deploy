// Every English string the page can show, so a test can prove each one has a Vietnamese translation.
import { CONSUMER_TEXT, EVENTS, HOTSPOTS, LOTS, PRODUCT, STAGES } from '../data/fixture';
import { AI, APPLY, FACTS, RISKS, ROLE, STAGE_GOALS } from '../data/guide';
import { FORECAST, FOULING } from '../data/research';
import { humanize } from '../data/format';
import { PART_NAMES } from '../scene/layout';

/** Fields that hold identifiers, links, units or verbatim quotes: never translated. */
const SKIP = new Set(['id', 'url', 'source', 'sources', 'hotspot', 'hotspotId', 'stageId', 'unit', 'quote', 'sensorId', 'lotId', 'eventId', 'company', 'fits']);
const HAS_WORDS = /[A-Za-z]{2,}/;

function walk(v: unknown, out: Set<string>, key = '') {
  if (SKIP.has(key)) return;
  if (typeof v === 'string') {
    if (HAS_WORDS.test(v) && !/^https?:/.test(v)) out.add(v);
  } else if (Array.isArray(v)) v.forEach((x) => walk(x, out, key));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, out, k);
}

export function dataKeys(): Set<string> {
  const out = new Set<string>();
  for (const h of HOTSPOTS) for (const k of ['name', 'modelled', 'explanation', 'question', 'awaiting'] as const) out.add(h[k]);
  for (const s of STAGES) out.add(s.name).add(s.place);
  for (const l of LOTS) out.add(l.material).add(l.supplier).add(l.origin);
  Object.values(CONSUMER_TEXT).forEach((s) => out.add(s));
  out.add(PRODUCT.name).add(PRODUCT.format).add(PRODUCT.rankingNote);
  PRODUCT.nutrition.forEach((n) => out.add(n.label));
  Object.values(PART_NAMES).flat().forEach((s) => out.add(s));
  Object.values(APPLY).forEach((a) => out.add(a.id));
  out.add(FORECAST.unit); // a phrase, not a symbol: 'cases of 48' // a sentence here, despite the field name `id`
  for (const e of EVENTS) {
    if (e.note) out.add(e.note);
    if (e.measurement) out.add(e.measurement.material);
    for (const s of e.series ?? []) out.add(s.material);
    // Field labels in the Data record tab are humanized keys, such as "UHT treated" or "Hold time".
    out.add(humanize(e.type.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())));
    for (const k of [...Object.keys(e.quantities ?? {}), ...Object.keys(e.links ?? {}), ...Object.keys(e.dates ?? {})]) out.add(humanize(k));
    for (const c of e.checks ?? []) out.add(c.name).add(c.rule).add(c.observed);
    for (const s of e.series ?? []) out.add(s.label);
  }
  walk({ FACTS, APPLY, AI, STAGE_GOALS, ROLE, RISKS, FOULING, FORECAST }, out);
  return out;
}

/** First-argument string literals of t('…'), tx('…') and msg('…') calls in source text. */
export function literalKeys(source: string): string[] {
  const out: string[] = [];
  const re = /\b(?:tx?|msg)\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
  for (let m = re.exec(source); m; m = re.exec(source)) {
    if (m[1] === '`' && m[2].includes('${')) continue; // dynamic: covered by dataKeys
    out.push(m[2].replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n'));
  }
  return out;
}
