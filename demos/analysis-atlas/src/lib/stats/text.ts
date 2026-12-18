/**
 * TF-IDF as in scikit-learn's TfidfVectorizer defaults: lower-cased words of 2+ letters or digits, idf = ln((1+n)/(1+df)) + 1,
 * raw counts as tf, each document scaled to length 1. The vocabulary is sorted. An empty document gives a row of zeros.
 */
export function tfidf(docs: string[]) {
  const toks = docs.map((d) => d.toLowerCase().match(/\b\w\w+\b/gu) ?? []);
  const vocab = [...new Set(toks.flat())].sort(), col = new Map(vocab.map((w, j) => [w, j]));
  const df = vocab.map(() => 0);
  for (const t of toks) for (const w of new Set(t)) df[col.get(w)!]++;
  const n = docs.length, idf = df.map((c) => Math.log((1 + n) / (1 + c)) + 1);
  const matrix = toks.map((t) => {
    const row = vocab.map(() => 0);
    for (const w of t) row[col.get(w)!]++;
    const v = row.map((c, j) => c * idf[j]), len = Math.hypot(...v);
    return len > 0 ? v.map((x) => x / len) : v;
  });
  return { vocab, matrix, idf };
}
