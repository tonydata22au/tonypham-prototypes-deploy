import type { MethodDetail } from '../../types';
import { groupsChart, normPool, unifPool } from '../sim';

const clamp = (v: number) => Math.min(100, Math.max(0, v));

const detail: MethodDetail = {
  id: 'fuzzy-matching',
  analogy: 'Two forms carry the same shop name, one with a typo. You still see they match, because only a letter or two would need to change. Fuzzy matching counts those changes for every pair of records, turns the count into a score, and links the pairs that score above your cut-off.',
  formula: {
    latex: '\\sym{S}{S(a,b)} = 1 - \\dfrac{\\sym{d}{d(a,b)}}{\\sym{L}{\\max(|a|,\\,|b|)}}',
    symbols: {
      S: 'The similarity score of two records: 1 means identical text, 0 means nothing in common',
      d: 'The edit distance: the fewest single-letter inserts, deletes or swaps that turn one text into the other',
      L: 'The length of the longer of the two texts',
    },
    substituted: (o, p) => `\\text{real duplicates linked} = ${o.values.found} \\text{ of } ${p.matches}\\ \\ (\\text{wrong links} = ${o.values.falseLinks})`,
  },
  howToUse: {
    inputs: ['Two lists, or one list to tidy, with a text field such as a name or address', 'At least about 10 records in each list', 'A second field, such as postcode, to check each link'],
    steps: [
      'Tidy the text first: lower case, no extra spaces, no punctuation.',
      'Score each pair of records by how many letter edits separate them, as a share of the longer text.',
      'Link pairs that score above your cut-off, and send the pairs just below it to a person.',
      'Check a sample of the links and of the near misses before you merge anything.',
    ],
  },
  keyMetrics: [
    { name: 'Similarity score', range: '0 to 1 (often shown as a percentage)', meaning: 'How alike two texts are. Higher means more alike.' },
    { name: 'Real duplicates linked', range: '0 to all duplicates', meaning: 'How many true matches your cut-off finds.' },
    { name: 'Wrong links', range: '0 or more', meaning: 'Different records that scored above the cut-off and got linked by mistake.' },
  ],
  benefits: [
    'Joins records that share no ID.',
    'Forgives typos, spacing and small spelling differences.',
    'One cut-off is easy to explain and to change.',
    'Fast libraries make long lists practical.',
  ],
  interpretingResults: {
    rules: [
      { when: 'every real duplicate was linked and nothing else', metric: 'mistakes', op: 'lt', value: 1, means: 'the cut-off fits this list: check it again on a sample of your own data' },
      { when: 'different records were linked', metric: 'falseLinks', op: 'gte', value: 1, means: 'the cut-off is too low or the records need more fields: raise it, or compare a second field such as postcode' },
      { when: 'real duplicates were left unlinked', metric: 'missed', op: 'gte', value: 1, means: 'the cut-off is too high or the text is too messy: lower it, or tidy case, spaces and punctuation first' },
    ],
    answerTheQuestion: 'Fuzzy matching answers "which records in these lists describe the same thing, even though they share no ID?".',
    nextAction: 'Hand-check a sample of links and of pairs just below the cut-off, then merge the links you trust and keep a record of the cut-off you used.',
  },
  fitsWhen: [
    'You must join two lists that share no ID, such as customers from two systems.',
    'One list spells the same customer, product or store in several ways.',
    'You want to tidy a list before any other analysis.',
  ],
  assumptions: [
    { text: 'You have at least about 10 records in each list, so you can check the cut-off by eye.', check: 'min-rows' },
    { text: 'Duplicates differ mostly by typos, spacing and word form, not by meaning.' },
    { text: 'You can check a sample of links by hand.' },
  ],
  alternatives: [
    { id: 'tf-idf', pickWhen: 'When records are long text, such as product descriptions, and rare shared words matter more than letter edits.' },
    { id: 'embedding-clustering', pickWhen: 'When the wording differs but the meaning is the same, such as trainers and sneakers.' },
  ],
  cues: {
    tool: 'In Power Query, choose Merge Queries and tick "Use fuzzy matching to perform the merge".',
    sql: 'SELECT a.id, b.id, 1 - levenshtein(lower(a.name), lower(b.name))::float / GREATEST(length(a.name), length(b.name)) AS score FROM shops a JOIN web b ON a.postcode = b.postcode;  -- PostgreSQL, fuzzystrmatch extension',
  },
  fixedConstants: [],
  watchOutFor: [
    'Comparing every record with every other record gets slow. Compare only records that share a block, such as a postcode area.',
    'Different records can score high. Unit 4 and Unit 14 differ by one letter, so check a second field.',
    'Word order hurts the score. Anna Lee and Lee, Anna score low, so use a word-based variant for names.',
    'A cut-off that suits one list may not suit another. Test it on a sample you have matched by hand.',
  ],
  python: {
    snippet: `import numpy as np

def edits(a, b):
    """Fewest one-letter inserts, deletes or swaps that turn a into b."""
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]

def sim(a, b):                                         # the page formula: 1 - distance / longer length
    a, b = a.lower().strip(), b.lower().strip()
    return 1 - edits(a, b) / max(len(a), len(b))

shop = ['Harbour Street Bakery', 'Green Leaf Grocers', 'Northside Hardware', 'Corner Pharmacy', 'Maple Lane Cafe']
web = ['Harbor Street Bakery', 'Green Leaf Grocer', 'North Side Hardware', 'Corner Pharmacy', 'Oak Road Florist']
rng = np.random.default_rng(42)
for i in rng.permutation(len(web)):                    # the second list arrives in a different order
    score, best = max((sim(web[i], s), s) for s in shop)
    verdict = 'link' if score >= 0.8 else 'no link'
    print(f"{web[i]:<22} -> {best:<22} score {score:.2f}  {verdict}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How do you count unique customers when the shop till and the web shop each keep their own list with no shared ID?',
      whatTheyDid: 'An analyst tidies names and addresses, scores every pair within the same postcode area, and links pairs above a cut-off checked on a hand-matched sample. Borderline pairs go to a person, and the merged list gives one count of customers.',
    },
  ],
  repos: [
    { fullName: 'rapidfuzz/RapidFuzz', role: 'implements', module: 'rapidfuzz.distance.Levenshtein.normalized_similarity' },
    { fullName: 'moj-analytical-services/splink', role: 'implements', note: 'Probabilistic linkage over several fields.' },
  ],
  sandbox: {
    prep: ['Tidy the text: lower case, no extra spaces, no punctuation.', 'Pick a second field, such as postcode, to limit and check the comparisons.', 'Hand-match a small sample so you can test the cut-off.'],
    kind: 'fuzzy-matching', mode: 'illustrative', headline: 'found',
    params: [
      { key: 'matches', label: 'Real duplicate pairs', min: 10, max: 100, step: 1, default: 50,
        meaning: 'How many pairs of records describe the same customer, product or store.', fromData: 'Count the pairs you have matched by hand in a sample, or estimate from the size of the smaller list.' },
      { key: 'others', label: 'Pairs that are not duplicates', min: 10, max: 100, step: 1, default: 100,
        meaning: 'How many different records the cut-off must keep apart.', fromData: 'Count the pairs of different records you compare within each block, such as the same postcode area.' },
      { key: 'mess', label: 'How messy the entries are (%)', min: 0, max: 40, step: 1, default: 15,
        meaning: 'How much the texts of one real duplicate differ, as a share of their length.', fromData: 'Take your hand-matched pairs and average the letters changed as a share of the longer text.' },
      { key: 'lookalike', label: 'Different records that look alike (%)', min: 0, max: 30, step: 1, default: 10,
        meaning: 'The share of non-duplicates with nearly the same text, such as Unit 4 and Unit 14.', fromData: 'In a sample, count the different records that your cut-off would link by mistake, and divide by the non-duplicates.' },
      { key: 'cut', label: 'Match cut-off (score, %)', min: 50, max: 95, step: 1, default: 80,
        meaning: 'The lowest similarity score at which two records are linked.', fromData: 'Look at the scores of your hand-matched pairs and of known non-matches, and choose a value between the two groups.' },
    ],
    labels: { found: 'Real duplicates linked', missed: 'Real duplicates missed', falseLinks: 'Different records wrongly linked', mistakes: 'Total mistakes' },
    // Illustrative: scores are drawn from assumed shapes. Real duplicates sit high and fall with mess; look-alikes sit near the cut-off.
    compute: (p, rng) => {
      const u = unifPool(rng, 100), z = normPool(rng, 100);
      const m = Math.round(p.matches), o = Math.round(p.others), look = Math.round((o * p.lookalike) / 100);
      const dup = u.slice(0, m).map((a) => clamp(100 * (1 - (p.mess / 100) * (0.3 + 1.2 * a))));
      const other = z.slice(0, o).map((v, i) => clamp(i < look ? 75 + 10 * v : 25 + 15 * v));
      const found = dup.filter((s) => s >= p.cut).length, falseLinks = other.filter((s) => s >= p.cut).length;
      return {
        values: { found, missed: m - found, falseLinks, mistakes: m - found + falseLinks },
        chart: groupsChart([['Real duplicates', dup], ['Different records', other]]),
      };
    },
  },
};
export default detail;
