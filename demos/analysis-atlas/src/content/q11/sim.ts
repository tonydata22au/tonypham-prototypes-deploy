import { tfidf } from '../../lib/stats/text';
import type { ChartData, Outputs, Params, Rng } from '../types';
import { sat } from '../q09/sim';

export { gainRules, noiseSlider, slider, tex, sat } from '../q09/sim';

const draw = (n: number, f: () => number) => Array.from({ length: n }, f);
const bars = (rows: [string, number][]): ChartData => ({ type: 'bars', bars: rows.filter(([, v]) => Number.isFinite(v)).map(([label, value]) => ({ label, value })) });

/* ---------- real sandbox: TF-IDF ---------- */

const BG = Array.from({ length: 40 }, (_, i) => `word${i}`), MAXDOCS = 60, MAXLEN = 60;

/**
 * Made-up reviews: background words, the word "thanks" three times in every review and the word "refund" a few times in some.
 * Weights come from the exact TF-IDF (the same formula as scikit-learn) for the first review that has both words.
 */
export function tfidfRun(p: Params, rng: Rng): Outputs {
  const pick = draw(MAXDOCS * MAXLEN, () => Math.floor(rng.next() * BG.length)), n = Math.round(p.docs), len = Math.round(p.len);
  const rareDocs = Math.max(1, Math.round(n * p.share)), reps = Math.round(p.repeats);
  const docs = Array.from({ length: n }, (_, i) => {
    const w = Array.from({ length: len }, (_, j) => BG[pick[i * MAXLEN + j]]);
    w.push('thanks', 'thanks', 'thanks');
    if (i < rareDocs) for (let k = 0; k < reps; k++) w.push('refund');
    return w.join(' ');
  });
  const r = tfidf(docs), cThanks = r.vocab.indexOf('thanks'), cRefund = r.vocab.indexOf('refund');
  const rare = 100 * r.matrix[0][cRefund], common = 100 * r.matrix[0][cThanks];
  return {
    values: { rareWeight: rare, commonWeight: common, ratio: common > 0 ? rare / common : NaN, rareIdf: r.idf[cRefund], commonIdf: r.idf[cThanks] },
    chart: bars([['"refund" (in some reviews)', rare], ['"thanks" (in every review)', common]]),
  };
}

/* ---------- illustrative sandboxes ---------- */

const out = (baseline: number, w: number, labels: [string, string]): Outputs => {
  const b = Math.min(100, Math.max(0, baseline)), method = b + (100 - b) * Math.min(0.9, Math.max(0, w));
  return { values: { gain: method - b, baseline: b, methodScore: method }, chart: bars([[labels[0], b], [labels[1], method]]) };
};

/** Plain approach for labelling text: one keyword rule. A text carries its label's keyword with chance 1 - ambiguity, otherwise the rule guesses. Exact accuracy on the simulated texts. */
function keywordAccuracy(p: Params, rng: Rng) {
  const N = 300, has = draw(N, () => rng.next()), guess = draw(N, () => rng.next()), n = Math.round(p.texts), k = Math.round(p.classes ?? 3);
  let hit = 0;
  for (let i = 0; i < n; i++) if (has[i] >= p.ambiguity || guess[i] < 1 / k) hit++;
  return 100 * hit / n;
}

/** Each text method: its own made-up rescue weight on top of the exact keyword-rule accuracy. */
const labeller = (labels: [string, string], weight: (p: Params) => number) => (p: Params, rng: Rng) => out(keywordAccuracy(p, rng), weight(p), labels);

export const ldaRun = labeller(['Pick by one keyword', 'LDA topics'], (p) => 0.9 * sat(p.texts, 60) * (1 - 0.05 * (p.classes - 2)) * (1 - 0.3 * p.noise));
export const bertopicRun = labeller(['Pick by one keyword', 'BERTopic'], (p) => 0.9 * sat(p.texts, 40) * (1 - 0.2 * p.noise));
export const nerRun = labeller(['Look names up in a list', 'NER model'], (p) => 0.9 * sat(p.texts, 30) * (1 - 0.3 * p.noise) * (1 - 0.03 * p.classes));
export const absaRun = labeller(['One score per review', 'Aspect-based sentiment'], (p) => 0.9 * sat(p.texts, 50) * (1 - 0.25 * p.noise) * sat(p.classes, 1));
export const embedRun = labeller(['Match on shared words', 'Embedding clusters'], (p) => 0.9 * sat(p.texts, 40) * (1 - 0.2 * p.noise));
export const zeroShotRun = labeller(['Match on category words', 'Zero-shot classifier'], (p) => 0.9 * (1 - 0.35 * p.noise) * (1 - 0.04 * (p.classes - 2)));
export const setfitRun = labeller(['Match on category words', 'SetFit'], (p) => 0.9 * sat(p.perClass, 6) * (1 - 0.3 * p.noise));
export const llmRun = labeller(['Match on category words', 'LLM labels, then checked'], (p) => 0.9 * (1 - 0.3 * p.noise) * sat(p.checked, 10));

/** Thematic analysis. Plain approach: one coder reads everything. A theme is found when it comes up in 2+ interviews and the coder notices it (exact on the simulated notes). More coders is a made-up weight. */
export function thematicRun(p: Params, rng: Rng) {
  const T = 10, I = 30, seen = draw(T * I, () => rng.next()), notice = draw(T, () => rng.next()), n = Math.round(p.interviews), t = Math.round(p.themes);
  let found = 0;
  for (let k = 0; k < t; k++) {
    let m = 0;
    for (let i = 0; i < n; i++) if (seen[k * I + i] < p.mention) m++;
    if (m >= 2 && notice[k] < p.skill) found++;
  }
  return out(100 * found / t, 0.9 * (1 - Math.pow(1 - p.skill, Math.round(p.coders))), ['One coder alone', 'Coders comparing codes']);
}

/** Grounded theory. Plain approach: fix the categories from the first three interviews (exact share of all categories they reveal). Going on until nothing new turns up is a made-up weight. */
export function groundedRun(p: Params, rng: Rng) {
  const C = 12, I = 3, seen = draw(C * I, () => rng.next()), c = Math.round(p.categories);
  let found = 0;
  for (let k = 0; k < c; k++) for (let i = 0; i < I; i++) if (seen[k * I + i] < p.mention) { found++; break; }
  return out(100 * found / c, 0.9 * sat(p.interviews, 8) * (1 - 0.3 * p.noise), ['Fixed after 3 interviews', 'Constant comparison']);
}

/** QCA. Plain approach: the best single condition as a rule for the outcome (exact accuracy on the simulated cases, where the outcome needs A and B together, with some flips). The minimised solution is a made-up weight. */
export function qcaRun(p: Params, rng: Rng) {
  const N = 40, a = draw(N, () => rng.next()), b = draw(N, () => rng.next()), c = draw(N, () => rng.next()), flip = draw(N, () => rng.next()), n = Math.round(p.cases);
  const rows = Array.from({ length: n }, (_, i) => {
    const A = a[i] < p.shareA, B = b[i] < 0.5, C = c[i] < 0.5, y = (A && B) !== (flip[i] < p.noise);
    return { A, B, C, y };
  });
  const acc = (f: (r: (typeof rows)[number]) => boolean) => rows.filter((r) => f(r) === r.y).length / n;
  const best = Math.max(acc((r) => r.A), acc((r) => r.B), acc((r) => r.C), acc((r) => !r.A), acc((r) => !r.B), acc((r) => !r.C));
  return out(100 * best, 0.9 * sat(n, 10) * (1 - p.noise) * p.threshold, ['Best single condition', 'QCA solution']);
}

/** Delphi. Plain approach: average the experts once (exact closeness of that average to the true value 100, from simulated guesses). Each feedback round tightening the panel is a made-up weight. */
export function delphiRun(p: Params, rng: Rng) {
  const z = draw(30, () => rng.normal()), n = Math.round(p.experts);
  const mean = z.slice(0, n).reduce((s, v) => s + (100 + p.bias + p.spread * v), 0) / n;
  return out(100 - Math.abs(mean - 100), 0.9 * (1 - Math.pow(0.6, Math.round(p.rounds) - 1)), ['Average of one round', 'Delphi after feedback rounds']);
}

/* ---------- shared slider sets and labels for the illustrative text sandboxes ---------- */

import { noiseSlider, slider as mk } from '../q09/sim';
export const textSliders = (ambiguity: string, noise: string, extra = mk('classes', 'Number of categories', 2, 8, 1, 3)) => [
  { ...mk('texts', 'Texts in the pile', 50, 300, 50, 150), meaning: 'How many texts you analyse or sort in one go.', fromData: 'Count the rows in your text column after removing blanks and duplicates.' },
  { ...mk('ambiguity', ambiguity, 0, 0.8, 0.1, 0.4), meaning: 'Share of texts with none of the obvious keywords a simple rule needs.', fromData: 'Read 50 rows of your text column; count those with no category keyword; divide by 50.' },
  { meaning: 'How many categories or topics the texts are sorted into.', fromData: 'Count the distinct values in your category column, or the topics on your list.', ...extra },
  { ...noiseSlider(0.5), label: noise, meaning: 'How messy or unclear the wording is across the pile.', fromData: 'Read 50 rows of your text column; count those a stranger could not make sense of.' },
];
export const gainLabels = (b: string, m: string) => ({ gain: 'Points gained over the plain approach', baseline: `${b} (% right)`, methodScore: `${m} (% right)` });
