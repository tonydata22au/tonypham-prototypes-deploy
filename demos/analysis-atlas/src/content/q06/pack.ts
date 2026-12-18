import type { QuestionPack, TreeNode } from '../types';
import { stubs } from '../stub';
import { tags } from './tags';

const n = (id: string, kind: TreeNode['kind'], label: string, children: string[], extra: Partial<TreeNode> = {}): TreeNode =>
  ({ id, kind, label, children, ...extra });

// The pinned chain q06 > q06-ab-test > q06-ab-test-no > q06-before-after > q06-before-after-yes > q06-comparison-group
// is the checkout verdict; other Task 7 siblings keep every method within 5 edges.
const nodes: TreeNode[] = [
  n('q06', 'question', 'Did it really cause the change?', ['q06-ab-test']),
  n('q06-ab-test', 'decision', 'Could you run an A/B test?', ['q06-ab-test-yes', 'q06-ab-test-no']),
  n('q06-ab-test-yes', 'answer', 'Yes, I can pick people at random and compare', ['m:two-sample-t-test', 'm:bayesian-ab-test']),
  n('q06-ab-test-no', 'answer', 'No, the change already happened or cannot be randomised',
    ['q06-before-after', 'q06-groups', 'q06-one-series', 'q06-cutoff', 'q06-nudge', 'q06-people', 'q06-why']),

  n('q06-before-after', 'decision', 'Do you have numbers from before and after the change?', ['q06-before-after-yes', 'q06-before-after-no']),
  n('q06-before-after-yes', 'answer', 'Yes, I have both', ['q06-comparison-group']),
  n('q06-comparison-group', 'decision', "Is there a group that didn't get the change?", ['q06-comparison-group-yes', 'q06-comparison-group-no']),
  n('q06-comparison-group-yes', 'answer', 'Yes, a similar group was left alone', ['m:difference-in-differences']),
  n('q06-comparison-group-no', 'answer', 'No, everyone got the change', ['m:interrupted-time-series']),
  n('q06-before-after-no', 'answer', 'No, I only have numbers from after the change', ['m:regression-discontinuity', 'm:instrumental-variables', 'm:propensity-score-matching']),

  n('q06-groups', 'answer', 'Some places or groups got the change and others did not, tracked over time',
    ['m:difference-in-differences', 'm:event-study', 'm:synthetic-control', 'm:synthetic-did', 'm:staggered-did', 'm:geo-lift'], { probe: 'before-after-control' }),
  n('q06-one-series', 'answer', 'Everyone got it at once and I have one series of numbers over time',
    ['m:interrupted-time-series', 'm:bsts'], { probe: 'before-after-only' }),
  n('q06-cutoff', 'answer', 'A cutoff rule decided who got it, such as a score above 70', ['m:regression-discontinuity']),
  n('q06-nudge', 'answer', 'Something random nudged some people towards it, but did not decide it', ['m:instrumental-variables']),

  n('q06-people', 'decision', 'How do you want to compare people who got it with people who did not?',
    ['q06-people-match', 'q06-people-weight', 'q06-people-ml', 'q06-people-who']),
  n('q06-people-match', 'answer', 'Pair each person with a lookalike who did not get it', ['m:propensity-score-matching']),
  n('q06-people-weight', 'answer', 'Re-weight people so the two groups look alike', ['m:iptw', 'm:aipw', 'm:tmle']),
  n('q06-people-ml', 'answer', 'There are many details per person and I want machine learning to adjust for them', ['m:double-ml']),
  n('q06-people-who', 'answer', 'Find who benefits most from it', ['m:causal-forests', 'm:uplift-meta-learners']),

  n('q06-why', 'decision', 'What do you want to work out?', ['q06-why-draw', 'q06-why-chain', 'q06-why-find', 'q06-why-fragile']),
  n('q06-why-draw', 'answer', 'Draw what I think causes what, to decide what to adjust for', ['m:causal-dags']),
  n('q06-why-chain', 'answer', 'Test a whole chain of causes, such as training leads to skill leads to pay', ['m:sem', 'm:mediation-analysis']),
  n('q06-why-find', 'answer', 'Let the data suggest what causes what', ['m:causal-discovery']),
  n('q06-why-fragile', 'answer', 'I already have an answer and want to know how easily a hidden factor could overturn it', ['m:e-value', 'm:refutation-tests']),
];

const R = ['synthetic-did', 'staggered-did', 'e-value'];
const methods = stubs('q06', [
  ['difference-in-differences', 'Difference-in-Differences', ['DiD', 'diff-in-diff', 'DD'], 'Compares how much a group that got the change moved against how much a similar group that did not get it moved over the same period.',
    ['did the price change cause the drop', 'one store changed and another did not', 'effect of a new policy in one region', 'compare before and after against a control', 'without an a b test', 'sales went up after a change', 'changed a button on our app']],
  ['interrupted-time-series', 'Interrupted Time Series', ['ITS', 'segmented regression'], 'Checks whether a series of numbers changed its level or slope right after a change, compared with where its earlier trend was heading.',
    ['everyone got the change at once', 'did sales jump after the launch', 'effect of a new rule on weekly numbers', 'no group left untouched', 'without an a b test', 'sales went up after a change', 'changed a button on our app']],
  ['event-study', 'Event study', ['event-time analysis', 'abnormal returns'], 'Lines up many cases by the moment of an event and shows how the numbers moved before and after it.',
    ['how did the share price react to the news', 'what happened in the weeks around the launch', 'check no change before the event']],
  ['synthetic-control', 'Synthetic control', ['synthetic control method', 'SCM'], 'Builds a stand-in for the treated place by blending untreated places, then compares the two after the change.',
    ['one city changed and no single city matches it', 'effect of a law in one state', 'build a fake twin from other regions']],
  ['bsts', 'Bayesian structural time series (CausalImpact)', ['CausalImpact', 'BSTS', 'Bayesian structural time series'], 'Predicts what the numbers would have been without the change from related series, and reports the gap with a range of uncertainty.',
    ['what would traffic have been without the campaign', 'estimate lift from a marketing launch', 'use other markets as a baseline']],
  ['regression-discontinuity', 'Regression discontinuity (RDD)', ['RDD', 'regression discontinuity design'], 'Compares people just above and just below a cutoff, who are alike except for who got the change.',
    ['scholarship for scores above a line', 'people just over the age limit', 'benefit for incomes under a threshold']],
  ['instrumental-variables', 'Instrumental variables (IV / 2SLS)', ['IV', '2SLS', 'two-stage least squares'], 'Uses something that nudges people towards the change but does not affect the result directly to work out the true effect.',
    ['hidden factors muddy the effect', 'random nudge such as a reminder email', 'lottery that affects who takes part']],
  ['synthetic-did', 'Synthetic Difference-in-Differences (SDID)', ['SDID', 'synthetic diff-in-diff'], 'Blends difference-in-differences with synthetic control, weighting both places and time periods so the untreated group is a closer match.',
    ['difference-in-differences but groups were not alike before', 'many untreated places and one treated', 'more robust comparison than DiD']],
  ['staggered-did', "Staggered-rollout DiD (Callaway-Sant'Anna)", ["Callaway-Sant'Anna", 'staggered adoption', 'heterogeneous DiD'], 'Handles changes rolled out to different groups at different dates by comparing each group only against groups not yet changed.',
    ['rolled out to stores in waves', 'different start dates for each region', 'difference-in-differences with staggered timing']],
  ['propensity-score-matching', 'Propensity score matching (PSM)', ['PSM', 'matching'], 'Pairs each person who got the change with a lookalike who did not, so the comparison is fair.',
    ['compare customers who used the feature with lookalikes', 'nobody was randomised', 'make two groups comparable']],
  ['iptw', 'Inverse probability weighting (IPTW)', ['IPW', 'inverse probability of treatment weighting'], 'Gives more weight to people who were unlikely to get the change so the two groups end up looking alike.',
    ['groups differ in who they contain', 'adjust without throwing data away', 'rebalance treated and untreated']],
  ['aipw', 'Doubly robust estimation (AIPW)', ['AIPW', 'augmented IPW', 'doubly robust'], 'Combines a prediction model with re-weighting, so the answer stays sound if either one is wrong.',
    ['not sure my model is right', 'safer estimate of the effect', 'combine matching and prediction']],
  ['double-ml', 'Double machine learning (DML)', ['DML', 'debiased machine learning'], 'Uses machine learning to strip out the influence of many other details, then measures the effect of the change on what is left.',
    ['hundreds of columns to adjust for', 'effect of the change with flexible models', 'avoid picking the wrong adjustments']],
  ['causal-forests', 'Causal forests', ['generalized random forests', 'causal forest'], 'Grows many trees to find which kinds of people the change helps most and which it does not help.',
    ['who benefits most from the offer', 'effect differs by customer type', 'find segments where it works']],
  ['uplift-meta-learners', 'Uplift meta-learners (S, T, X, R)', ['uplift modelling', 'meta-learners', 'CATE learners'], 'Predicts for each person how much the change would add, so you can target only the people it helps.',
    ['who should get the discount', 'target only persuadable customers', 'rank people by extra effect']],
  ['causal-dags', 'Causal diagrams (DAGs)', ['DAG', 'directed acyclic graph', 'causal graph'], 'Draws arrows from causes to effects so you can see which other factors you must adjust for and which you must leave alone.',
    ['what should I control for', 'draw what causes what', 'avoid adjusting for the wrong thing']],
  ['sem', 'Structural equation modelling (SEM)', ['SEM', 'path analysis'], 'Fits a whole web of causes at once, including hidden traits measured through several questions.',
    ['test a chain of causes', 'hidden trait behind survey answers affects outcome', 'model direct and indirect effects']],
  ['causal-discovery', 'Causal discovery (PC, LiNGAM)', ['PC algorithm', 'LiNGAM', 'structure learning'], 'Searches the data for which factors seem to cause which, as a starting map that you then check with experts.',
    ['I do not know what causes what', 'let the data suggest the arrows', 'explore possible causes']],
  ['e-value', 'E-value sensitivity analysis', ['E-value', 'sensitivity analysis'], 'Tells you how strong a hidden factor would need to be to explain away the effect you found.',
    ['could a hidden factor explain this', 'how robust is my result', 'reviewers ask about confounding']],
  ['geo-lift', 'Geo-lift experiment', ['geo experiment', 'matched-market test', 'GeoLift', 'incrementality test'], 'Measures the extra sales a campaign adds by switching it on in some markets only and comparing them with a blend of markets that stayed quiet.',
    ['did my radio campaign actually add sales', 'test an ad in a few cities only', 'how many sales came from my billboard', 'is my advertising really working or would sales happen anyway', 'measure ad lift without tracking individual people', 'compare cities with and without a campaign']],
  ['mediation-analysis', 'Mediation analysis', ['causal mediation', 'indirect effect', 'mediation_analysis'], 'Splits an effect into the part that travels through a step in between and the part that does not, so you can see why a change works.',
    ['why did my email lift sales', 'does the effect run through site visits', 'is the offer working because of app use', 'which step in my funnel carries the effect', 'direct versus indirect effect', 'the part of the effect that goes through a middle step']],
  ['refutation-tests', 'Refutation and placebo tests', ['placebo test', 'negative control', 'refute estimate'], 'Stress-test a causal estimate by swapping in a fake change or an outcome the change cannot affect, then check the effect disappears.',
    ['is my result real or a fluke', 'test if my causal estimate holds up', 'check my analysis for hidden problems', 'does my result survive a sanity check', 'prove the effect is not just luck', 'fake test to check my model']],
  ['tmle', 'Targeted maximum likelihood estimation (TMLE)', ['TMLE', 'targeted learning'], 'A doubly robust effect estimate that fits two models, then nudges the result model once so it targets the average effect you want.',
    ['did my retention call lower churn', 'effect of a discount when only some customers got it', 'causal effect from messy observational data', 'right answer even if one of my models is wrong', 'what would churn be if we had not called them', 'measure an offer effect without an A/B test']],
], R, tags);

export const pack: QuestionPack = {
  id: 'q06', title: 'Prove cause & effect', question: 'Did X actually cause Y without an A/B test?',
  icon: 'git-compare', nodes, methods,
};
