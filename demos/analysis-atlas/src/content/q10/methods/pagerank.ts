import type { MethodDetail } from '../../types';
import { slider, tex, pagerankRun } from '../sim';

const detail: MethodDetail = {
  id: "pagerank",
  analogy: "Imagine a visitor who clicks a random link on each page, forever, and sometimes jumps to a random page instead. After a long time, the pages where the visitor spends the most time are the pages that matter most. PageRank is that share of time.",
  formula: { latex: "\\sym{PR}{PR(i)} = \\frac{1 - \\sym{d}{d}}{\\sym{n}{N}} + d \\sum_{j \\to i} \\frac{PR(j)}{\\sym{L}{L(j)}}", symbols: {"PR": "The PageRank of page i, which is its share of the visitor's time", "d": "The damping factor: the chance the visitor follows a link instead of jumping to a random page, usually 0.85", "n": "The number of pages in the network", "L": "The number of links going out of page j"}, substituted: (o) => `\\text{the first page share} = ${tex(o.values.page0, 1)}\\%,\\ \\text{fair share} = ${tex(o.values.fair, 1)}\\%` },
  howToUse: { inputs: ["A list of directed links: from page A to page B", "The damping factor, usually 0.85", "Optional: weights on links"], steps: ["List every link as a pair: who points to whom.", "Start every page with an equal share of 1.", "Repeat: each page passes its share equally along its outgoing links, and every page also gets a small equal share from the random jump.", "Stop when the shares stop changing. The shares add to 1 and are the PageRank scores."] },
  keyMetrics: [{"name": "PageRank score", "range": "0 to 1", "meaning": "The share of the visitor's time spent on the page. All scores add to 1."}, {"name": "Fair share", "range": "1 divided by the number of pages", "meaning": "What each page would get if links did not matter. Compare a page's score with it."}, {"name": "Damping factor", "range": "0 to 1", "meaning": "How often the visitor follows a link. Higher values give links more weight."}],
  benefits: ["It rewards links from important pages more than links from unknown pages.", "It uses the whole network, not only a page's own links.", "It is simple to compute and explain.", "It works for any directed links: web pages, citations, payments or follows."],
  interpretingResults: {
    rules: [
      { when: 'the first page holds twice its fair share or more', metric: 'lift', op: 'gte', value: 2, means: 'links from other pages push the first page well above the pack' },
      { when: 'the first page holds less than twice its fair share', metric: 'lift', op: 'lt', value: 2, means: 'the first page is not far above what an average page would get' },
    ],
    answerTheQuestion: "A page with a PageRank well above the fair share is one that many pages, or a few important pages, point to. Compare scores to the fair share, not to zero.",
    nextAction: "Pick the top ranked items and check them against what you know. If a surprising item ranks high, look at which pages link to it.",
  },
  watchOutFor: ["Link spam can raise a rank: many fake pages pointing at one page.", "Old pages collect links over time, so new pages rank low even when they are good.", "The score says who is linked to, not whether the page is good or true.", "Pages with no outgoing links need a rule; the standard fix is to share their rank with every page."],
  python: { snippet: `import numpy as np

rng = np.random.default_rng(42)
n = 8
A = (rng.random((n, n)) < 0.3).astype(float)    # A[i, j] = 1 means page i links to page j
np.fill_diagonal(A, 0)
out = A.sum(axis=1)
M = np.where(out[:, None] > 0, A / np.where(out > 0, out, 1)[:, None], 1.0 / n).T   # pages with no links share with everyone
d = 0.85
pr = np.full(n, 1.0 / n)
for _ in range(200):
    pr = (1 - d) / n + d * M @ pr
print("PageRank:", np.round(pr, 3))
print("sum:", round(pr.sum(), 6))
print("top page:", int(pr.argmax()))
`, packages: ["numpy"] },
  realWorldExamples: [
    { kind: 'case', org: "Chen, Xie, Maslov and Redner (academic researchers)", year: 2006, question: "Which papers in a century of physics journals are the most important, beyond raw citation counts?", whatTheyDid: "The authors applied the Google PageRank algorithm to the citation network of all publications in the Physical Review family of journals from 1893 to 2003.", outcome: "PageRank and citation counts were positively correlated, and outliers from that relation picked out exceptional papers (\"gems\") familiar to physicists.", sourceTitle: "Finding Scientific Gems with Google (arXiv)", sourceUrl: "https://arxiv.org/abs/physics/0604130" },
    {"kind": "typical", "question": "Which pages on our help site do other pages rely on most?", "whatTheyDid": "A content team lists every link between help pages. They compute PageRank and find that an old setup page has a score three times the fair share, because dozens of articles point to it. They update that page first so the fix reaches the most readers."}],
  repos: [{"fullName": "networkx/networkx", "role": "implements", "module": "networkx.pagerank"}],
  fitsWhen: ['Links have a direction, such as citations, follows or payments.', 'A link from an important item should count for more than one from an unknown item.', 'You want one score that uses the whole network.'],
  assumptions: [
    { text: 'List each directed link once. Repeated rows give an item extra credit.', check: 'no-duplicates' },
    { text: 'A link must mean endorsement or attention. If it does not, the ranking has no clear meaning.' },
    { text: 'Use at least about 20 links so scores can separate.' },
  ],
  alternatives: [
    { id: 'centrality', pickWhen: 'When you need a plain link count or a measure of bridging, not importance that spreads.' },
    { id: 'node2vec', pickWhen: 'When you need numbers for each member to feed into a model, not a ranking.' },
  ],
  sandbox: {
    prep: ['Keep the direction of each link, from source to target.', 'Remove repeated rows and links from an item to itself.', 'Decide how to treat items with no outgoing links.'],
    kind: "pagerank", mode: "real", headline: "lift",
    params: [
      slider("pages", "Pages in the network", 6, 20, 2, 12),
      slider("links", "Links each page sends out", 1, 4, 1, 2),
      slider("damping", "Damping factor (chance of following a link)", 0.5, 0.95, 0.05, 0.85),
      slider("boost", "Extra pages that also link to the first page", 0, 6, 1, 0),
    ],
    labels: {"lift": "The first page's PageRank as a multiple of its fair share", "page0": "First-page PageRank (%)", "top": "Highest PageRank (%)", "position": "Rank position of the first page", "fair": "Fair share per page (%)"},
    // Real: the PageRank scores are the exact power-iteration result, tested against a numpy linear solve.
    compute: pagerankRun,
  },
};
export default detail;
