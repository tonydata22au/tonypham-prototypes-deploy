import checklistJson from './checklist.json';
import type { ColumnType, DataShape, MethodDetail, Playbook, QuestionId, QuestionPack, Tier } from './types';
import { sliderText } from '@/lib/sandbox/slider-text';

export type Checklist = {
  questions: { id: string; title: string; question: string }[];
  methods: { id: string; name: string; question: string; group: string; batch: string; source: 'brief' | 'research'; alsoUnder?: QuestionId[] }[];
};
export type RepoSnapshot = { checkedAt: string; repos: Record<string, { stars: number; url: string; description: string | null }> };
export type ValidateOpts = { batch?: string; question?: QuestionId; full: boolean };

const NO_REPOS_OK = new Set(['delta-method', 'llm-annotation']);

const outOf = (errs: string[], who: string, label: string, n: number, min: number, max = Infinity) => {
  if (n < min || n > max) errs.push(`${who}: ${label} has ${n}, needs ${max === Infinity ? `at least ${min}` : `${min}-${max}`}`);
};

/** Shortest edge count from the question node to each `m:<id>` leaf (BFS). */
function methodDepths(p: QuestionPack): Map<string, number> {
  const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const depth = new Map<string, number>([[p.nodes[0].id, 0]]);
  const found = new Map<string, number>();
  const queue = [p.nodes[0].id];
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    for (const c of byId.get(id)?.children ?? []) {
      const d = depth.get(id)! + 1;
      if (c.startsWith('m:')) { if (!found.has(c.slice(2))) found.set(c.slice(2), d); }
      else if (!depth.has(c)) { depth.set(c, d); queue.push(c); }
    }
  }
  return found;
}

export function validatePacks(packs: QuestionPack[], checklist: Checklist): string[] {
  const errs: string[] = [];
  const stubs = new Map(packs.flatMap((p) => p.methods.map((m) => [m.id, m] as const)));
  const reach = new Map(packs.map((p) => [p.id, methodDepths(p)]));

  for (const p of packs) {
    if (p.nodes[0]?.id !== p.id) errs.push(`${p.id}: nodes[0] must be the question node "${p.id}"`);
    const ids = new Set(p.nodes.map((n) => n.id));
    for (const n of p.nodes) {
      if (n.children.length > 7) errs.push(`${p.id}/${n.id}: too many children (${n.children.length}, max 7)`);
      for (const c of n.children) {
        if (c.startsWith('m:') ? !stubs.has(c.slice(2)) : !ids.has(c)) errs.push(`${p.id}/${n.id}: unknown child ${c}`);
      }
    }
    for (const m of p.methods) {
      const d = reach.get(p.id)!.get(m.id);
      if (d === undefined) errs.push(`${p.id}: unreachable method ${m.id}`);
      else if (d < 2 || d > 5) errs.push(`${p.id}: depth of ${m.id} is ${d} edges, needs 2-5`);
      outOf(errs, m.id, 'triggers', m.triggers.length, 3);
      outOf(errs, m.id, 'aliases', m.aliases.length, 1);
      const words = m.summary.trim().split(/\s+/).length;
      if (words > 35 || /[.!?]\s+\S/.test(m.summary.trim())) errs.push(`${m.id}: summary must be one sentence of at most 35 words`);
    }
  }

  for (const c of checklist.methods) {
    const s = stubs.get(c.id);
    if (!s) { errs.push(`missing method ${c.id}`); continue; }
    if (s.question !== c.question) errs.push(`${c.id}: stub question ${s.question} should be ${c.question}`);
    if (s.source !== c.source) errs.push(`${c.id}: stub source ${s.source} should be ${c.source}`);
    for (const q of [c.question, ...(c.alsoUnder ?? [])]) {
      const d = reach.get(q as QuestionId)?.get(c.id);
      if (d === undefined) errs.push(`${c.id}: unreachable under ${q}`);
      else if (d < 2 || d > 5) errs.push(`${c.id}: depth under ${q} is ${d} edges, needs 2-5`);
    }
  }
  const known = new Set(checklist.methods.map((m) => m.id));
  for (const id of stubs.keys()) if (!known.has(id)) errs.push(`${id}: not in the checklist`);
  return errs;
}

export function validateDetails(
  _packs: QuestionPack[],
  details: Record<string, MethodDetail>,
  snapshot: RepoSnapshot,
  opts: ValidateOpts,
  checklist: Checklist = checklistJson as Checklist,
): string[] {
  const errs: string[] = [];
  const scope = checklist.methods.filter((m) =>
    (!opts.batch || m.batch === opts.batch) && (!opts.question || m.question === opts.question));
  for (const m of scope) {
    const d = details[m.id];
    if (!d) { if (opts.full) errs.push(`no detail ${m.id}`); continue; }
    if (d.id !== m.id) errs.push(`${m.id}: detail id is ${d.id}`);
    outOf(errs, m.id, 'steps', d.howToUse.steps.length, 3, 4);
    outOf(errs, m.id, 'benefits', d.benefits.length, 3, 4);
    outOf(errs, m.id, 'watchOutFor', d.watchOutFor.length, 2, 4);
    outOf(errs, m.id, 'examples', d.realWorldExamples.length, 1, 2);
    outOf(errs, m.id, 'repos', d.repos.length, NO_REPOS_OK.has(m.id) ? 0 : 1, 3);
    outOf(errs, m.id, 'sliders', d.sandbox.params.length, 4, 5);
    outOf(errs, m.id, 'rules', d.interpretingResults.rules.length, 2);
    for (const e of d.realWorldExamples) {
      if (e.kind === 'case' && !/^https?:\/\/\S+$/.test(e.sourceUrl)) errs.push(`${m.id}: case example "${e.org}" needs a sourceUrl`);
    }
    for (const r of d.repos) if (!snapshot.repos[r.fullName]) errs.push(`${m.id}: repo ${r.fullName} not in snapshot`);
    if (m.source === 'research' && !d.keyPaper) errs.push(`${m.id}: research method needs keyPaper`);
  }
  return errs;
}

const TIERS: Tier[] = ['baseline', 'classical', 'advanced'];
const SHAPES: DataShape[] = ['one-column', 'two-groups', 'many-groups', 'paired', 'table', 'series', 'journeys', 'documents', 'network', 'map'];
const COLUMNS: ColumnType[] = ['number', 'count', 'yes-no', 'category', 'ordered-scale', 'date', 'time-to-event', 'text', 'network', 'location'];
const CONSTANT_FIELDS = ['value', 'promise', 'whatItIs', 'example', 'takeaway'] as const;

/** Run B schema: tags, fit/assumption text, prep, slider text and fixed constants. Not part of validateDetails, so content can be added in stages. */
const MAX_SENTENCE_WORDS = 35;
const SENTENCE_BREAK = /(?<=[.!?])\s+(?=\S)/;
const NOT_PROSE = new Set(['python', 'sql', 'formula', 'sandbox', 'repos', 'id']);   // code, maths and links are not read as sentences

/** Every sentence-bearing string a technique's detail page shows, with its path. Same sentence rule as the summary check. */
function* onScreenText(v: unknown, path = ''): Generator<[string, string]> {
  if (typeof v === 'string') { if (!/^https?:\/\//.test(v)) yield [path, v]; }
  else if (Array.isArray(v)) for (const [i, x] of v.entries()) yield* onScreenText(x, `${path}[${i}]`);
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) if (!NOT_PROSE.has(k) && !/url$/i.test(k)) yield* onScreenText(x, path ? `${path}.${k}` : k);
  }
}

export function validateSchema(packs: QuestionPack[], details: Record<string, MethodDetail>, scope: Checklist['methods']): string[] {
  const errs: string[] = [];
  const stubs = new Map(packs.flatMap((p) => p.methods.map((m) => [m.id, m] as const)));
  for (const { id } of scope) {
    const t = stubs.get(id)?.tags, d = details[id];
    if (!t) errs.push(`${id}: missing tags`);
    else {
      if (!TIERS.includes(t.tier)) errs.push(`${id}: unknown tier ${t.tier}`);
      if (!SHAPES.includes(t.shape)) errs.push(`${id}: unknown shape ${t.shape}`);
      for (const f of ['outcome', 'inputs', 'checks'] as const) if (!Array.isArray(t[f])) errs.push(`${id}: tags.${f} is missing`);
      for (const c of [...(t.outcome ?? []), ...(t.inputs ?? [])]) if (!COLUMNS.includes(c)) errs.push(`${id}: unknown column type ${c}`);
      if (!(t.minRows >= 1)) errs.push(`${id}: minRows must be at least 1`);
    }
    if (!d) { errs.push(`${id}: no details`); continue; }
    for (const [path, text] of onScreenText(d)) {
      for (const sentence of text.trim().split(SENTENCE_BREAK)) {
        const n = sentence.trim().split(/\s+/).length;
        if (n > MAX_SENTENCE_WORDS) errs.push(`${id}: ${path} has a sentence of ${n} words, max ${MAX_SENTENCE_WORDS}`);
      }
    }
    outOf(errs, id, 'fitsWhen', d.fitsWhen?.length ?? 0, 2, 3);
    outOf(errs, id, 'assumptions', d.assumptions?.length ?? 0, 1);
    outOf(errs, id, 'prep', d.sandbox.prep?.length ?? 0, 2, 3);
    outOf(errs, id, 'alternatives', d.alternatives?.length ?? 0, 1);
    const checks = new Set((d.assumptions ?? []).flatMap((a) => (a.check ? [a.check] : [])));
    for (const c of checks) if (t && !(t.checks ?? []).includes(c)) errs.push(`${id}: assumption check ${c} not in tags.checks`);
    for (const c of t?.checks ?? []) if (!checks.has(c)) errs.push(`${id}: tags.checks ${c} has no assumption`);
    for (const a of d.alternatives ?? []) {
      if (a.id === id) errs.push(`${id}: alternative ${a.id} is the technique itself`);
      else if (!stubs.has(a.id)) errs.push(`${id}: alternative ${a.id} does not exist`);
    }
    for (const s of d.sandbox.params) {
      const txt = sliderText(d.sandbox, s);
      if (!txt.meaning) errs.push(`${id}: slider ${s.key} needs meaning`);
      if (!txt.fromData) errs.push(`${id}: slider ${s.key} needs fromData`);
      if (s.label.trim().toLowerCase() === 'noise') errs.push(`${id}: slider label "${s.label}" is too vague`);
    }
    for (const c of d.fixedConstants ?? []) {
      for (const f of CONSTANT_FIELDS) if (!c[f]) errs.push(`${id}: constant ${c.key} needs ${f}`);
      if (!c.appliesWhen?.length) errs.push(`${id}: constant ${c.key} needs appliesWhen`);
      if (c.kind !== 'math' && c.kind !== 'convention') errs.push(`${id}: constant ${c.key} has unknown kind ${c.kind}`);
      if (!/^https?:\/\/\S+$/.test(c.sourceUrl ?? '')) errs.push(`${id}: constant ${c.key} needs a sourceUrl`);
    }
  }
  return errs;
}

const TIER_ORDER = ['baseline', 'classical', 'advanced'];
const SCORE_KEYS = ['power', 'explain', 'effort', 'upkeep'] as const;
export const MAX_RECIPE_METHODS = 12;

/** Spec 5.2 rules plus the 12-technique cap and the sample-file check. */
export function validatePlaybooks(pbs: Playbook[], checklist: Checklist, sampleFiles: string[]): string[] {
  const errs: string[] = [];
  const known = new Set(checklist.methods.map((m) => m.id));
  const seen = new Set<string>();
  for (const pb of pbs) {
    const who = pb.id;
    const bad = (msg: string) => errs.push(`${who}: ${msg}`);
    if (seen.has(pb.id)) bad('duplicate playbook id'); seen.add(pb.id);
    const need = (id: string, where: string) => { if (!known.has(id)) bad(`${where} has unknown technique "${id}"`); };
    const inDefault = new Set<string>();
    for (const s of ['prep', 'core', 'validate'] as const) {
      const entries = pb.stages[s] ?? [];
      outOf(errs, who, `stage ${s}`, entries.length, 1);
      for (const e of entries as unknown as Record<string, unknown>[]) {
        if (typeof e.why !== 'string' || !e.why) bad(`stage ${s} entry needs a why`);
        if (typeof e.method === 'string') { need(e.method, `stage ${s}`); inDefault.add(e.method); }
        else if (typeof e.step !== 'string' || !e.step) bad(`stage ${s} entry needs a method or a step`);
      }
    }
    if (inDefault.size > MAX_RECIPE_METHODS) bad(`the default recipe has ${inDefault.size} techniques, at most ${MAX_RECIPE_METHODS}`);
    outOf(errs, who, 'checks', pb.checks.length, 1, 2);
    const addedByAnOption = new Set(pb.checks.flatMap((c) => c.options.flatMap((o) => Object.values(o.add ?? {}).flat().flatMap((e) => (e && 'method' in e ? [e.method] : [])))));
    for (const c of pb.checks) {
      const cw = `check ${c.id}`;
      if (new Set(c.options.map((o) => o.id)).size !== c.options.length) bad(`${cw} repeats an option id`);
      let changes = false;
      for (const o of c.options) {
        const swap = Object.entries(o.swap ?? {});
        const adds = Object.values(o.add ?? {}).flat().filter(Boolean);
        if (swap.length || o.remove?.length || adds.length || Object.keys(o.warn ?? {}).length) changes = true;
        for (const [from, to] of swap) {
          if (!inDefault.has(from)) bad(`${cw} option ${o.id}: swap names "${from}", which is not in the default recipe`);
          need(to, `${cw} option ${o.id} swap`);
        }
        // A later check may remove a technique an earlier answer added (survey "Yes or no" adds it, "Under 30" removes it).
        for (const r of o.remove ?? []) if (!inDefault.has(r) && !addedByAnOption.has(r)) bad(`${cw} option ${o.id}: remove names "${r}", which is not in the default recipe`);
        for (const e of adds) if ('method' in e) need(e.method, `${cw} option ${o.id} add`);
      }
      if (!changes) bad(`${cw}: no option changes the recipe`);
    }
    const cands = pb.tradeoffs.candidates;
    outOf(errs, who, 'trade-off candidates', cands.length, 2, 3);
    const order = cands.map((c) => TIER_ORDER.indexOf(c.tier));
    if (order.some((t, i) => t < 0 || (i > 0 && t <= order[i - 1]))) bad('trade-off candidates are not in tier order (baseline, classical, advanced)');
    for (const c of cands) {
      const cw = `${c.tier} candidate`;
      for (const k of SCORE_KEYS) { const v = c.scores[k]; if (!Number.isInteger(v) || v < 1 || v > 5) bad(`${cw} score ${k} is ${v}, needs a whole number 1-5`); }
      if (c.methods) { outOf(errs, who, `${cw} techniques`, c.methods.length, 1, 2); c.methods.forEach((m) => need(m, cw)); }
      else if (!(c.tier === 'baseline' && c.heuristic)) bad(`${cw} needs 1-2 techniques (only a baseline may use a plain heuristic)`);
    }
    if (!sampleFiles.includes(pb.sampleDataset.file)) bad(`sample file "${pb.sampleDataset.file}" does not exist`);
  }
  return errs;
}
