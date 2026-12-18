import type { QuestionPack, TreeNode } from '../types';
import { stubs } from '../stub';
import { tags } from './tags';

const n = (id: string, kind: TreeNode['kind'], label: string, children: string[], extra: Partial<TreeNode> = {}): TreeNode =>
  ({ id, kind, label, children, ...extra });

const nodes: TreeNode[] = [
  n('q03', 'question', 'What moves together?', ['q03-what']),
  n('q03-what', 'decision', 'What are you relating?',
    ['q03-what-numbers', 'q03-what-drivers', 'q03-what-yesno', 'q03-what-categories', 'q03-what-baskets']),
  n('q03-what-numbers', 'answer', 'Two columns of numbers, such as price and sales', ['q03-numbers-shape']),
  n('q03-numbers-shape', 'decision', 'When one goes up, how does the other behave?', ['q03-numbers-straight', 'q03-numbers-steady', 'q03-numbers-any']),
  n('q03-numbers-straight', 'answer', 'It rises or falls along a straight line', ['m:pearson', 'm:fisher-z-interval', 'm:partial-correlation'], { probe: 'straight' }),
  n('q03-numbers-steady', 'answer', 'It generally rises or falls, but not in a straight line, or a few values are extreme', ['m:spearman', 'm:kendall'], { probe: 'extremes' }),
  n('q03-numbers-any', 'answer', 'It could be any shape, even a curve or a U', ['m:distance-correlation', 'm:mutual-information', 'm:mic', 'm:chatterjee-xi'], { probe: 'curved' }),
  n('q03-what-drivers', 'answer', 'Several inputs, and I want to know which one matters most for an outcome', ['m:key-driver-analysis', 'm:vif-regression-checks']),
  n('q03-what-yesno', 'answer', 'A number and a yes or no, such as spend and whether they renewed', ['m:point-biserial']),
  n('q03-what-categories', 'answer', 'Two columns of categories, such as region and plan', ['m:cramers-v', 'm:phik']),
  n('q03-what-baskets', 'answer', 'Items that are bought or used together', ['q03-baskets-goal']),
  n('q03-baskets-goal', 'decision', 'What do you want from the baskets?', ['q03-baskets-combos', 'q03-baskets-rules', 'q03-baskets-similar']),
  n('q03-baskets-combos', 'answer', 'A list of the combinations that show up often', ['m:apriori', 'm:fp-growth']),
  n('q03-baskets-rules', 'answer', 'Rules such as "people who buy A also buy B"', ['m:association-rules']),
  n('q03-baskets-similar', 'answer', 'A sense of which items are alike', ['m:item2vec']),
];

const R = ['chatterjee-xi', 'phik', 'item2vec'];
const methods = stubs('q03', [
  ['pearson', "Pearson's r", ['Pearson correlation', 'correlation coefficient', 'r'], 'A score from minus one to one for how closely two number columns follow a straight line together.',
    ['do these two move together', 'correlation between price and sales', 'is there a linear relationship', 'how strongly are they related', 'how strong is the relationship']],
  ['spearman', "Spearman's rank correlation", ['Spearman rho', 'rank correlation'], 'Scores how consistently two columns rise together by comparing ranks, so curves and extreme values matter less.',
    ['relationship that is not a straight line', 'correlation with outliers', 'do rankings agree', 'not a straight line', 'keeps going one way', 'higher prices and lower demand', 'how strongly are they related']],
  ['kendall', "Kendall's tau", ['Kendall tau', 'tau correlation'], 'Scores how often pairs of items are ordered the same way in two columns, which works well for small samples with ties.',
    ['do two judges rank things alike', 'small data with many ties', 'agreement between two rankings']],
  ['point-biserial', 'Point-biserial correlation', ['biserial correlation'], 'Measures how strongly a number goes along with a yes or no outcome.',
    ['does spend relate to renewing', 'number versus yes or no', 'does score separate pass from fail']],
  ['cramers-v', 'Cramér\'s V', ['Cramer V', 'categorical association'], 'A score from zero to one for how strongly two category columns are linked.',
    ['is region linked to plan type', 'strength of link between categories', 'compare two category columns']],
  ['distance-correlation', 'Distance correlation', ['dCor', 'energy correlation'], 'Detects any kind of link between two columns, straight or curved, and is zero only when they are truly unrelated.',
    ['relationship of any shape', 'curved or U-shaped link', 'is there any link at all']],
  ['mutual-information', 'Mutual information', ['MI', 'information gain'], 'Measures how much knowing one column tells you about another, for any kind of link.',
    ['how much does one column tell me about another', 'which features matter', 'rank inputs by how informative they are']],
  ['mic', 'Maximal information coefficient (MIC)', ['MIC', 'maximal information'], 'Searches for the strongest pattern of any shape between two columns and scores how clean it is.',
    ['find hidden patterns between columns', 'scan many pairs for any link', 'non-linear relationship']],
  ['apriori', 'Apriori', ['Apriori algorithm', 'frequent itemsets'], 'Finds the item combinations that appear together in many baskets by growing them one item at a time.',
    ['what is often bought together', 'common combinations in orders', 'frequent item sets']],
  ['fp-growth', 'FP-Growth', ['frequent pattern growth', 'FP tree'], 'Finds frequent item combinations in baskets faster than Apriori, which helps with large data.',
    ['market basket on lots of orders', 'fast frequent combinations', 'big shopping data']],
  ['association-rules', 'Association rules (support, confidence, lift)', ['market basket analysis', 'support confidence lift', 'rules mining'], 'Turns baskets into rules such as "buy A, then likely buy B" and scores how strong each rule is.',
    ['people who bought this also bought', 'cross-sell ideas', 'what should I recommend next to a shopper', 'bought together in the same basket', 'which products go together', 'products often bought together', 'items in the same basket']],
  ['chatterjee-xi', "Chatterjee's xi correlation", ['xi correlation', 'Chatterjee correlation'], 'Scores how well one column can predict another through any pattern, straight or wiggly, even in noisy data.',
    ['is y a function of x', 'detect wiggly relationship', 'simple score for any kind of link']],
  ['phik', 'Phi-K correlation', ['PhiK', 'phi k'], 'A single correlation score that works across number, category and ordered columns in the same table.',
    ['correlation across mixed columns', 'numbers and categories together', 'correlation matrix for a messy table']],
  ['item2vec', 'Item2Vec (item embeddings from baskets)', ['item embeddings', 'product embeddings'], 'Learns a numeric fingerprint for each item from the baskets it appears in, so alike items sit close together.',
    ['find similar products', 'recommend items from past baskets', 'which items are interchangeable']],
  ['fisher-z-interval', 'Fisher-z confidence interval for a correlation', ['Fisher transformation', 'r-to-z', 'CI for Pearson r'], 'Gives a low and high end for a correlation, so you can say how far it could move if you measured again, and whether it could be zero.', ['how sure am I about this correlation', 'is this correlation just luck', 'margin of error on a correlation']],
  ['partial-correlation', 'Partial correlation', ['partial_corr', 'correlation controlling for covariates'], 'Checks whether two metrics still go hand in hand after you take out a shared driver such as season or store size.', ['is this just seasonality', 'do ads still matter once I remove the busy season', 'are sales and staff linked or do big stores have both']],
  ['vif-regression-checks', 'Variance inflation factor and regression diagnostics', ['VIF', 'multicollinearity check', 'Breusch-Pagan', 'Durbin-Watson', 'cluster-robust standard errors'], 'Checks whether the inputs of a regression overlap so much that you cannot trust the effect of each one alone.', ['which of my inputs can I trust in the regression', 'my price coefficient has the wrong sign', 'two of my inputs overlap a lot']],
  ['key-driver-analysis', 'Key-driver analysis', ['relative importance', 'dominance analysis', 'LMG / Shapley regression', 'relative weights'], 'Splits the credit for an outcome, such as overall satisfaction, among several related inputs, so you can see which one matters most.', ['which of my survey questions drives satisfaction', 'what matters most for customer loyalty', 'which factor drives my score the most', 'rank the reasons behind my result']],
], R, tags);

export const pack: QuestionPack = {
  id: 'q03', title: 'Measure relationships', question: 'What moves together?',
  icon: 'link', nodes, methods,
};
