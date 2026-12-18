import type { MethodDetail } from '../types';
import apriori from './methods/apriori';
import associationRules from './methods/association-rules';
import chatterjeeXi from './methods/chatterjee-xi';
import cramersV from './methods/cramers-v';
import distanceCorrelation from './methods/distance-correlation';
import fpGrowth from './methods/fp-growth';
import item2vec from './methods/item2vec';
import kendall from './methods/kendall';
import mic from './methods/mic';
import mutualInformation from './methods/mutual-information';
import pearson from './methods/pearson';
import phik from './methods/phik';
import pointBiserial from './methods/point-biserial';
import spearman from './methods/spearman';

import fisherZInterval from './methods/fisher-z-interval';
import partialCorrelation from './methods/partial-correlation';
import vifRegressionChecks from './methods/vif-regression-checks';
import keyDriverAnalysis from './methods/key-driver-analysis';
const details: Record<string, MethodDetail> = {
  pearson, spearman, kendall,
  'point-biserial': pointBiserial, 'cramers-v': cramersV, 'distance-correlation': distanceCorrelation,
  'mutual-information': mutualInformation, mic, apriori, 'fp-growth': fpGrowth,
  'association-rules': associationRules, 'chatterjee-xi': chatterjeeXi, phik, item2vec,
  'fisher-z-interval': fisherZInterval,
  'partial-correlation': partialCorrelation,
  'vif-regression-checks': vifRegressionChecks,
  'key-driver-analysis': keyDriverAnalysis,
};
export default details;
