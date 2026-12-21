/* rb6c: Cohen's kappa, keyword-list scoring and lexicon sentiment scoring. Pure functions, no randomness. */

/** Cohen's kappa for two coders: (po - pe) / (1 - pe). Same as scikit-learn cohen_kappa_score (unweighted). 0 when chance agreement is 1 (both coders use one label only). */
export function cohenKappa(a: number[], b: number[]) {
  const n = a.length, labels = [...new Set([...a, ...b])];
  const po = a.reduce((s, v, i) => s + (v === b[i] ? 1 : 0), 0) / n;
  const pe = labels.reduce((s, l) => s + (a.filter((v) => v === l).length / n) * (b.filter((v) => v === l).length / n), 0);
  return { po, pe, kappa: 1 - pe > 1e-12 ? (po - pe) / (1 - pe) : 0 };
}

/** A comment is coded when any of its words is in the list. Precision, recall and share coded against a hidden 0/1 truth; 0 (not NaN) when a ratio has no rows. */
export function keywordScore(texts: string[], list: string[], truth: number[]) {
  const kw = new Set(list), pred = texts.map((t) => (t.split(' ').some((w) => kw.has(w)) ? 1 : 0));
  let tp = 0, fp = 0, fn = 0;
  pred.forEach((p, i) => { if (p && truth[i]) tp++; else if (p) fp++; else if (truth[i]) fn++; });
  return { pred, tp, fp, fn, precision: tp + fp ? tp / (tp + fp) : 0, recall: tp + fn ? tp / (tp + fn) : 0, share: texts.length ? (tp + fp) / texts.length : 0 };
}

/**
 * Sum of word valences. A negation word flips the next listed word by (1 - 2 x strength): strength 0 ignores it, 1 flips the sign.
 * An intensifier multiplies the next listed word by boost. Any other word ends the window.
 */
export function scoreLexicon(text: string, lex: Record<string, number>, neg: string[], boostWords: string[], strength: number, boost: number): number {
  let total = 0, flip = false, big = false;
  for (const w of text.split(' ')) {
    if (neg.includes(w)) flip = true;
    else if (boostWords.includes(w)) big = true;
    else if (w in lex) { total += lex[w] * (big ? boost : 1) * (flip ? 1 - 2 * strength : 1); flip = big = false; }
    else flip = big = false;
  }
  return total;
}

/** Share of texts called right (score above 0 for label 1, below 0 for label 0) and share scoring exactly 0, both in %. */
export function lexiconAccuracy(scores: number[], labels: number[]) {
  const n = scores.length || 1;
  return {
    accuracy: (100 * scores.filter((s, i) => (s > 0 && labels[i] === 1) || (s < 0 && labels[i] === 0)).length) / n,
    zero: (100 * scores.filter((s) => s === 0).length) / n,
  };
}
