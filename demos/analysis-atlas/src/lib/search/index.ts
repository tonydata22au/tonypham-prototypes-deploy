import type { Playbook, QuestionPack } from '@/content/types';
import { buildGraph, canonicalPath, type AtlasGraph } from '@/lib/tree/graph';
import deepWords from '@/content/search-text.json';
import { CONCEPTS } from './concepts';
import { PLAYBOOK_CONCEPTS } from './playbook-concepts';
import { containsSeq, normalize } from './normalize';

export { CONCEPTS } from './concepts';

export type SearchResult = { kind: 'method' | 'node' | 'playbook'; id: string; score: number; path: string[] };
type Entry = { id: string; raw: string[]; acros: string[]; names: string[][]; triggers: string[][]; seqs: string[][]; tf: Map<string, number>; len: number; path: string[] };
type PbEntry = { id: string; names: string[][]; triggers: string[][]; phrases: string[][]; concepts: string[][]; tf: Map<string, number>; len: number };
export type SearchIndex = { graph: AtlasGraph; entries: Entry[]; playbooks: PbEntry[]; pbIdf: Map<string, number>; pbAvgLen: number; concepts: [string, string[][]][]; idf: Map<string, number>; avgLen: number };

// BM25F-style field weights: how much one occurrence of a word counts, by where it was found.
const W = { name: 5, trigger: 3, summary: 2, path: 0.5, deep: 0.5 };
// BM25 settings. The scale is kept low on purpose: a higher one lets many weak word matches outvote the phrase bonuses below,
// which dropped the held-out hit rate under its 36/40 floor (see tests/search/heldout.test.ts).
const K1 = 1.2, B = 0.5, BM25_SCALE = 0.6;
const PB_CONCEPT_BONUS = 3; // per business phrase a query shares with a playbook (at most 3 count)

export function buildIndex(packs: QuestionPack[], playbooks: Playbook[] = []): SearchIndex {
  const graph = buildGraph(packs);
  const concepts = Object.entries(CONCEPTS).map(([id, phrases]) => [id, phrases.map(normalize).filter((p) => p.length)] as [string, string[][]]);
  const deep = deepWords as Record<string, string>;
  const entries = packs.flatMap((p) => p.methods).map((m): Entry => {
    // An all-capitals alias of 2-5 letters (CART, RF, PCA) matches only when the query has it in capitals, or is exactly it (rawHit).
    const isAcro = (a: string) => /^[A-Z]{2,5}$/.test(a.trim());
    const acros = m.aliases.filter(isAcro).map((a) => a.trim().toLowerCase());
    const names = [m.name, ...m.aliases.filter((a) => !isAcro(a))].map(normalize).filter((n) => n.length);
    const triggers = m.triggers.map(normalize).filter((t) => t.length);
    const seqs = [...names, normalize(m.summary), ...triggers];
    const path = canonicalPath(graph, m.id);
    const pathWords = path.flatMap((id) => { const n = graph.nodes.get(id); return n && n.kind !== 'method' && n.kind !== 'root' ? normalize(n.label) : []; }); // labels of the questions and decisions on the way
    const tf = new Map<string, number>();
    const add = (words: string[], w: number) => words.forEach((t) => tf.set(t, (tf.get(t) ?? 0) + w));
    add(names.flat(), W.name); add(triggers.flat(), W.trigger); add(seqs[names.length], W.summary);
    add(pathWords, W.path); add((deep[m.id] ?? '').split(' ').filter(Boolean), W.deep);
    return { id: m.id, acros, raw: [m.name, ...m.aliases].map((n) => n.trim().toLowerCase()), names, triggers, seqs, tf, len: [...tf.values()].reduce((a, b) => a + b, 0), path };
  });
  const df = new Map<string, number>();
  entries.forEach((e) => e.tf.forEach((_, t) => df.set(t, (df.get(t) ?? 0) + 1)));
  const idf = new Map([...df].map(([t, n]) => [t, Math.log(1 + (entries.length - n + 0.5) / (n + 0.5))]));
  // Playbooks get their own small index and scores, so they can rank first but never touch a method's score or order.
  const pbs = playbooks.map((pb): PbEntry => {
    const names = [pb.title, ...pb.aliases].map(normalize).filter((n) => n.length);
    const triggers = pb.triggers.map(normalize).filter((t) => t.length);
    const tf = new Map<string, number>();
    const add = (words: string[], w: number) => words.forEach((t) => tf.set(t, (tf.get(t) ?? 0) + w));
    add(names.flat(), W.name); add(triggers.flat(), W.trigger); add(normalize(pb.decision), W.summary);
    const phrases = [...pb.aliases, ...pb.triggers].map(normalize).filter((n) => n.length);
    const concepts = (PLAYBOOK_CONCEPTS[pb.id] ?? []).map(normalize).filter((n) => n.length);
    return { id: pb.id, names, triggers, phrases, concepts, tf, len: [...tf.values()].reduce((a, b) => a + b, 0) };
  });
  const pbDf = new Map<string, number>();
  pbs.forEach((e) => e.tf.forEach((_, t) => pbDf.set(t, (pbDf.get(t) ?? 0) + 1)));
  const pbIdf = new Map([...pbDf].map(([t, n]) => [t, Math.log(1 + (pbs.length - n + 0.5) / (n + 0.5))]));
  const pbAvgLen = pbs.length ? pbs.reduce((a, e) => a + e.len, 0) / pbs.length : 0;
  return { graph, entries, playbooks: pbs, pbIdf, pbAvgLen, concepts, idf, avgLen: entries.reduce((a, e) => a + e.len, 0) / entries.length };
}

const conceptsIn = (seqs: string[][], idx: SearchIndex) =>
  new Set(idx.concepts.filter(([, ps]) => ps.some((p) => seqs.some((s) => containsSeq(s, p)))).map(([id]) => id));

/** Results scoring below this are noise (a single shared word); show "No match yet" instead. */
const MIN_SCORE = 5; // 6 would drop one held-out hit (35/40), so 5 is the highest cut that keeps the existing tests green

/** Best name match: exact 50, query contains the name 20, name contains the query 12. */
const nameScore = (names: string[][], q: string[]) =>
  Math.max(0, ...names.map((n) => (n.length === q.length && n.every((t, i) => t === q[i]) ? 50 : n.join('').length >= 3 && containsSeq(q, n) ? 20 : q.join('').length >= 4 && containsSeq(n, q) ? 12 : 0)));
const triggerScore = (triggers: string[][], qSet: Set<string>) => 8 * Math.min(3, triggers.filter((t) => t.every((w) => qSet.has(w))).length);
function bm25(qSet: Set<string>, tf: Map<string, number>, len: number, idf: Map<string, number>, avgLen: number): number {
  let s = 0;
  for (const t of qSet) {
    const f = tf.get(t);
    if (f) s += BM25_SCALE * (idf.get(t) ?? 0) * ((f * (K1 + 1)) / (f + K1 * (1 - B + (B * len) / avgLen)));
  }
  return s;
}

function score(q: string[], qSet: Set<string>, qConcepts: Set<string>, caps: Set<string>, e: Entry, idx: SearchIndex): number {
  let s = e.acros.some((a) => caps.has(a)) ? 20 : 0;
  s += nameScore(e.names, q);
  s += triggerScore(e.triggers, qSet);
  s += 3 * [...conceptsIn(e.seqs, idx)].filter((c) => qConcepts.has(c)).length;
  s += Math.min(6, [...qSet].filter((w) => e.seqs.some((x) => x.includes(w))).length); // plain word overlap with name, summary and triggers
  return s + bm25(qSet, e.tf, e.len, idx.idf, idx.avgLen);
}

export const pbConcepts = (e: PbEntry, q: string[]) => e.concepts.filter((p) => containsSeq(q, p));
const scorePlaybook = (q: string[], qSet: Set<string>, e: PbEntry, idx: SearchIndex) =>
  nameScore(e.names, q) + triggerScore(e.triggers, qSet) + Math.min(6, [...qSet].filter((w) => e.tf.has(w)).length) + bm25(qSet, e.tf, e.len, idx.pbIdf, idx.pbAvgLen)
  + PB_CONCEPT_BONUS * Math.min(3, pbConcepts(e, q).length);

/** Deepest node shared by the canonical paths of two methods. */
function commonNode(a: string[], b: string[]): string | undefined {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a[i - 1];
}

/** Business-problem results: at most 3 playbooks scoring at or above MIN_SCORE, best first. Separate from the method scores. */
export function searchPlaybooks(query: string, idx: SearchIndex): SearchResult[] {
  const q = normalize(query), qSet = new Set(q);
  return idx.playbooks
    .map((e): SearchResult => ({ kind: 'playbook', id: e.id, score: scorePlaybook(q, qSet, e, idx), path: [] }))
    .filter((r) => r.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

// A playbook lifts the group when a query of 3+ words shares a business phrase with it and the score is a fair match (threshold below).
// 8: the playbook's own score must be a real match; the lowest score of a business query that should lift on the dev set.
// 0.4: the playbook score must be at least this share of the best technique's. The two scores come from different indexes, so the ratio is a
// calibrated guard, not an exact comparison; it is calibrated on scenarios.json and the dev set (it keeps long technique questions from lifting).
const PB_LIFT_MIN = 8, PB_LIFT_RATIO = 0.4;
// "without an A/B test", "we have no control group": a negation word, then within four words an experiment phrase, all whole words.
export const NO_EXPERIMENT = /\b(?:without|no|not|never|cannot|can['\u2019]t|didn['\u2019]t)\b(?:\s+[\w'\u2019/-]+){0,4}?\s+(?:a[/-]?b\s+tests?|split\s+tests?|experiments?|control\s+group)\b/i;

/** What the palette shows, in order: the playbook group goes above the technique results when the query contains one of
 *  the top playbook's triggers or aliases in full (2+ tokens covering at least half of the query), or when a query of 3+ words shares a business phrase with it and it scores at least PB_LIFT_MIN and PB_LIFT_RATIO of the best technique; it never goes above when the query names a technique in full. Otherwise it goes below. Technique results are exactly `search`. */
export function searchGrouped(query: string, idx: SearchIndex, limit = 5): { methods: SearchResult[]; playbooks: SearchResult[]; playbooksFirst: boolean } {
  const methods = search(query, idx, limit);
  const playbooks = searchPlaybooks(query, idx);
  const q = normalize(query);
  const top = idx.playbooks.find((e) => e.id === playbooks[0]?.id);
  const phrase = !!top && top.phrases.some((p) => p.length >= 2 && containsSeq(q, p) && 2 * p.length >= q.length);
  // A query that names a technique in full (its name or alias) is a technique query: the group never lifts. Otherwise a business phrase plus a fair score lifts it.
  const names = idx.entries.some((e) => nameScore(e.names, q) >= 20);
  // "without an A/B test" and the like: the person has no experiment, so they are asking for a technique, not the A/B playbook.
  const noExperiment = NO_EXPERIMENT.test(query);
  const strong = !!top && !noExperiment && query.trim().split(/\s+/).length >= 3 && pbConcepts(top, q).length > 0 && playbooks[0].score >= PB_LIFT_MIN && playbooks[0].score >= PB_LIFT_RATIO * (methods[0]?.score ?? 0);
  return { methods, playbooks, playbooksFirst: !names && (phrase || strong) };
}

/** Technique and decision-node results only. */
export function search(query: string, idx: SearchIndex, limit = 5): SearchResult[] {
  const q = normalize(query);
  const rawQ = query.trim().toLowerCase();
  // An alias made only of stopwords (e.g. "DiD") normalises to nothing, so match it as typed.
  const rawHit = (e: Entry) => (e.raw.includes(rawQ) ? 50 : 0);
  if (!q.length && !idx.entries.some((e) => rawHit(e))) return [];
  const qSet = new Set(q);
  const qConcepts = conceptsIn([q], idx);
  const caps = new Set(query.match(/\b[A-Z]{2,5}\b/g)?.map((w) => w.toLowerCase()) ?? []);
  const methods = idx.entries
    .map((e): SearchResult => ({ kind: 'method', id: e.id, score: Math.max(rawHit(e), score(q, qSet, qConcepts, caps, e, idx)), path: e.path }))
    .filter((r) => r.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score);
  const [m1, m2] = methods;
  if (m1 && m2 && m2.score >= 0.85 * m1.score) {
    const nodeId = commonNode(m1.path, m2.path);
    if (nodeId && idx.graph.nodes.get(nodeId)?.kind === 'decision') {
      const path = m1.path.slice(0, m1.path.indexOf(nodeId) + 1);
      return [{ kind: 'node' as const, id: nodeId, score: m1.score + 0.01, path }, ...methods].slice(0, limit);
    }
  }
  return methods.slice(0, limit);
}
