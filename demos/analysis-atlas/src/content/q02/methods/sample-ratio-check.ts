import { noisyCount, sampleRatio } from '../../../lib/stats/rb2';
import type { MethodDetail } from '../../types';
import { barsChart, tex } from '../sim';

/** A p-value for KaTeX, in powers of ten when it is tiny. */
const pTex = (v: number) => {
  if (!Number.isFinite(v)) return '\\text{n/a}';
  if (v >= 0.001) return tex(v, 3);
  const [m, e] = v.toExponential(1).split('e');
  return `${m} \\times 10^{${Number(e)}}`;
};

const detail: MethodDetail = {
  id: 'sample-ratio-check',
  analogy: 'You deal a deck into two piles and expect about the same number of cards in each. If one pile ends up far taller, you suspect the dealing went wrong long before you look at which pile has the better cards. A split check does the same for your experiment.',
  formula: {
    latex: '\\sym{chi}{\\chi^2} = \\sum_i \\dfrac{(\\sym{o}{O_i} - \\sym{e}{E_i})^2}{E_i},\\qquad E_i = \\sym{n}{N} \\times \\sym{s}{\\text{planned share}_i}',
    symbols: {
      chi: 'The mismatch score. It is 0 when the counts match the plan exactly and grows as they drift apart',
      o: 'The number of people you actually see in version i',
      e: 'The number of people you would expect in version i if the plan held exactly',
      n: 'The total number of people across all versions',
      s: 'The share of traffic you planned for version i, such as 50%',
    },
    substituted: (o) => `\\chi^2 = ${tex(o.values.chi2)},\\ p = ${pTex(o.values.p)}`,
  },
  howToUse: {
    inputs: [
      'The number of people seen in each version',
      'The split you planned, such as 50/50, written down before the test',
      'At least 100 people in total',
    ],
    steps: [
      'Count the people in each version, using the same rows you will use for the result.',
      'Work out how many you expected in each version: the total times the planned share.',
      'Add up (seen minus expected) squared, divided by expected, over the versions. Look up the p-value for that score.',
      'If the p-value is tiny, stop and find the cause before you read any result.',
    ],
  },
  keyMetrics: [
    { name: 'p-value', range: '0 to 1', meaning: 'How likely a split this lopsided would be if people were assigned exactly as planned. Tiny means the plan was not followed.' },
    { name: 'Mismatch score (chi-square)', range: '0 or more', meaning: 'The total gap between seen and expected counts, scaled by size. Bigger means a worse mismatch.' },
    { name: 'Seen versus expected', range: 'counts', meaning: 'The raw numbers. Look at which version is short and by how many people.' },
  ],
  benefits: [
    'Catches broken tracking, bot filters, redirects and bugs before they fool you.',
    'Needs only the counts per version, so it takes seconds.',
    'Protects every later number: a lopsided split can flip a result.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the p-value is below 0.001 (a strict rule of thumb, set low so that routine luck rarely raises a false alarm)', metric: 'p', op: 'lt', value: 0.001, means: 'the split does not match the plan: do not trust the result until you find the cause' },
      { when: 'the p-value is 0.001 or higher', metric: 'p', op: 'gte', value: 0.001, means: 'no sign the split broke: the counts are consistent with the plan' },
    ],
    answerTheQuestion: 'The split is wrong when the p-value is tiny. The cut-off is a team rule of thumb, set low on purpose so that routine luck rarely raises a false alarm.',
    nextAction: 'If the check fails, look for what drops or adds people in one version only: bot removal, a slow page, a redirect, or a logging bug. Fix it and rerun the test. Do not just ignore the warning.',
  },
  watchOutFor: [
    'A pass does not prove the test is sound. It only shows that the counts match the plan.',
    'With a very large sample, even a small harmless gap gives a tiny p-value. Look at the size of the gap too.',
    'Use the planned split, not the split you see. If someone changed traffic partway through, say so first.',
    'Run the check on the same rows you analyse, not on the number of people assigned.',
  ],
  fitsWhen: [
    'You planned how to split people between versions and want to confirm it held.',
    'You are about to read the result of an A/B test and want to know whether to trust it.',
    'One version looks bigger or smaller than you expected.',
  ],
  assumptions: [
    { text: 'Your file has at least 100 people in total, so every expected count is comfortably large.', check: 'min-rows' },
    { text: 'You wrote down the planned split before the test began.' },
    { text: 'Each person is counted once, in the version they were assigned.' },
    { text: 'The split stayed the same for the whole test, with no change in the middle.' },
  ],
  alternatives: [
    { id: 'chi-square', pickWhen: 'When you are comparing results across groups, not checking a planned split.' },
    { id: 'g-test', pickWhen: 'When you prefer the likelihood-based score. It gives nearly the same answer on large counts.' },
  ],
  cues: { tool: 'In a spreadsheet: =CHISQ.TEST(observed_range, expected_range) returns the p-value directly.' },
  python: {
    snippet: `import numpy as np
from scipy.stats import chisquare

rng = np.random.default_rng(42)
planned = np.array([0.5, 0.5])
n = 50000
a = rng.binomial(n, planned[0])      # people assigned to A
b = int((n - a) * 0.95)              # a tracking bug loses 5% of B
observed = np.array([a, b])
expected = planned * observed.sum()
chi2, p = chisquare(observed, f_exp=expected)
print(f"A = {a}, B = {b}, chi-square = {chi2:.2f}, p = {p:.2g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Microsoft (MSN)',
      year: 2019,
      question: 'Why did a test with 16 cards on the MSN carousel, up from 12, show fewer clicks when earlier tests had shown more?',
      whatTheyDid: 'The experimentation platform warned that the 16-card version had fewer users than the plan said. The team traced it to bot detection: some users in that version clicked so much that they crossed the bot threshold and were removed from the analysis.',
      outcome: 'After accounting for the bot classification, the result flipped and the team made the correct decision to ship the feature.',
      sourceTitle: 'Diagnosing Sample Ratio Mismatch in Online Controlled Experiments: A Taxonomy and Rules of Thumb for Practitioners (KDD 2019)',
      sourceUrl: 'https://exp-platform.com/Documents/2019_KDDFabijanGupchupFuptaOmhoverVermeerDmitriev.pdf',
    },
    {
      kind: 'typical',
      question: 'Did our 50/50 email test really send half the list to each subject line?',
      whatTheyDid: 'An analyst counts the people who received each version. Version B has far fewer than A. She finds that a filter dropped addresses that bounced only in B, fixes it and resends before she reads any open rates.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.chisquare' },
    { fullName: 'e10v/tea-tasting', role: 'implements', module: 'tea_tasting.metrics.SampleRatio' },
  ],
  sandbox: {
    kind: 'sample-ratio-check',
    mode: 'real',
    headline: 'p',
    prep: [
      'Put each person\'s assigned version in one column.',
      'Delete blank rows and rows with no version.',
      'Write down the split you planned, such as 50% to A.',
    ],
    params: [
      { key: 'n', label: 'People assigned in total', min: 100, max: 200000, step: 100, default: 50000, meaning: 'How many people the system sent into the test.', fromData: 'The number of rows in your assignment file.' },
      { key: 'planned', label: 'Planned share to version A (%)', min: 10, max: 90, step: 5, default: 50, meaning: 'The share of traffic you planned to send to A.', fromData: 'The planned split from your experiment set-up, to set beside the number of rows in your assignment file for each version.' },
      { key: 'dropB', label: 'Version B people lost before analysis (%)', min: 0, max: 10, step: 0.5, default: 5, meaning: 'The share of B people that a bug or filter removes from the data.', fromData: 'The number of B rows in your analysis file against the number of people assigned to B.' },
      { key: 'dropA', label: 'Version A people lost before analysis (%)', min: 0, max: 10, step: 0.5, default: 0, meaning: 'The share of A people that a bug or filter removes from the data.', fromData: 'The number of A rows in your analysis file against the number of people assigned to A.' },
    ],
    labels: { p: 'p-value', chi2: 'Mismatch score (chi-square)', a: 'People seen in A', b: 'People seen in B' },
    compute: (p, rng) => {
      const n = Math.round(p.n), share = p.planned / 100;
      const assignedA = noisyCount(n, share, rng.normal());
      const a = Math.round(assignedA * (1 - p.dropA / 100)), b = Math.round((n - assignedA) * (1 - p.dropB / 100));
      const r = sampleRatio([a, b], [share, 1 - share]);
      const seen = a + b;
      return {
        values: { p: r.p, chi2: r.chi2, a, b },
        chart: barsChart([['A seen', a], ['A expected', Math.round(seen * share)], ['B seen', b], ['B expected', Math.round(seen * (1 - share))]]),
      };
    },
  },
};
export default detail;
