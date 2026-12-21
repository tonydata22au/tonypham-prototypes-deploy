export const STOPWORDS = new Set((
  'a an the of to and or in on at by for from with as is are was were be been it its this that these those ' +
  'i me my we our you your they them their he she his her do does did how what which who whom when where why if so ' +
  'can could would should will want wants know find out about into than then there up not no yes just some any ' +
  'need needs get got have has had am also very really actually'
).split(' '));

/** Light stemmer: strips ing|ed|es|s|ly (first match), keeping at least 3 letters. */
export function stem(w: string): string {
  for (const suffix of ['ing', 'ed', 'es', 's', 'ly']) {
    if (w.endsWith(suffix) && w.length - suffix.length >= 3) return w.slice(0, -suffix.length);
  }
  return w;
}

/** Lowercase, strip punctuation, drop stopwords, stem. */
export function normalize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\ba[/-]b\b/g, 'ab') // "a/b" and "a-b" are one word, not the stopword "a" plus "b"
    .replace(/['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !STOPWORDS.has(w))
    .map((w) => stem(w.replace(/^analyz/, 'analys')));
}

/** True when `needle` appears as a contiguous run of tokens in `hay`. */
export function containsSeq(hay: string[], needle: string[]): boolean {
  if (!needle.length || needle.length > hay.length) return false;
  outer: for (let i = 0; i + needle.length <= hay.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}
