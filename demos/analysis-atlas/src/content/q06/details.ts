import type { MethodDetail } from '../types';
import bsts from './methods/bsts';
import differenceInDifferences from './methods/difference-in-differences';
import eventStudy from './methods/event-study';
import instrumentalVariables from './methods/instrumental-variables';
import interruptedTimeSeries from './methods/interrupted-time-series';
import regressionDiscontinuity from './methods/regression-discontinuity';
import staggeredDid from './methods/staggered-did';
import syntheticControl from './methods/synthetic-control';
import syntheticDid from './methods/synthetic-did';

import aipw from './methods/aipw';
import causalDags from './methods/causal-dags';
import causalDiscovery from './methods/causal-discovery';
import causalForests from './methods/causal-forests';
import doubleMl from './methods/double-ml';
import eValue from './methods/e-value';
import iptw from './methods/iptw';
import propensityScoreMatching from './methods/propensity-score-matching';
import sem from './methods/sem';
import upliftMetaLearners from './methods/uplift-meta-learners';
import geoLift from './methods/geo-lift';
import mediationAnalysis from './methods/mediation-analysis';
import refutationTests from './methods/refutation-tests';
import tmle from './methods/tmle';

const details: Record<string, MethodDetail> = {
  'difference-in-differences': differenceInDifferences,
  'interrupted-time-series': interruptedTimeSeries,
  'event-study': eventStudy,
  'synthetic-control': syntheticControl,
  bsts,
  'regression-discontinuity': regressionDiscontinuity,
  'instrumental-variables': instrumentalVariables,
  'synthetic-did': syntheticDid,
  'staggered-did': staggeredDid,
  'aipw': aipw,
  'causal-dags': causalDags,
  'causal-discovery': causalDiscovery,
  'causal-forests': causalForests,
  'double-ml': doubleMl,
  'e-value': eValue,
  'iptw': iptw,
  'propensity-score-matching': propensityScoreMatching,
  'sem': sem,
  'uplift-meta-learners': upliftMetaLearners,
  'geo-lift': geoLift,
  'mediation-analysis': mediationAnalysis,
  'refutation-tests': refutationTests,
  'tmle': tmle,
};
export default details;
