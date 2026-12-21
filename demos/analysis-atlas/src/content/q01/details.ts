import type { MethodDetail } from '../types';
import kolmogorovSmirnovTest from './methods/kolmogorov-smirnov-test';
import skewness from './methods/skewness';
import kurtosis from './methods/kurtosis';
import paretoAbc from './methods/pareto-abc';
import cohortAnalysis from './methods/cohort-analysis';
import rfm from './methods/rfm';
import zScore from './methods/z-score';
import modifiedZScore from './methods/modified-z-score';
import tukeyFences from './methods/tukey-fences';
import andersonDarlingTest from './methods/anderson-darling-test';
import iqr from './methods/iqr';
import kde from './methods/kde';
import mad from './methods/mad';
import mean from './methods/mean';
import median from './methods/median';
import mode from './methods/mode';
import qQPlot from './methods/q-q-plot';
import shapiroWilkTest from './methods/shapiro-wilk-test';
import standardDeviation from './methods/standard-deviation';
import grubbsTest from './methods/grubbs-test';
import mahalanobisDistance from './methods/mahalanobis-distance';
import localOutlierFactor from './methods/local-outlier-factor';
import isolationForest from './methods/isolation-forest';
import oneClassSvm from './methods/one-class-svm';
import autoencoderAnomaly from './methods/autoencoder-anomaly';
import dataDriftDetection from './methods/data-drift-detection';
import ecod from './methods/ecod';
import matrixProfile from './methods/matrix-profile';
import fuzzyMatching from './methods/fuzzy-matching';
import surveyDataChecks from './methods/survey-data-checks';
import carelessResponses from './methods/careless-responses';
import multipleImputation from './methods/multiple-imputation';
import winsorising from './methods/winsorising';
import powerTransforms from './methods/power-transforms';
import crossTab from './methods/cross-tab';
import netPromoterScore from './methods/net-promoter-score';
import surveyWeighting from './methods/survey-weighting';

const details: Record<string, MethodDetail> = {
  mean,
  median,
  mode,
  'standard-deviation': standardDeviation,
  iqr,
  mad,
  kde,
  'q-q-plot': qQPlot,
  'shapiro-wilk-test': shapiroWilkTest,
  'anderson-darling-test': andersonDarlingTest,
  'kolmogorov-smirnov-test': kolmogorovSmirnovTest,
  skewness,
  kurtosis,
  'pareto-abc': paretoAbc,
  'cohort-analysis': cohortAnalysis,
  rfm,
  'z-score': zScore,
  'modified-z-score': modifiedZScore,
  'tukey-fences': tukeyFences,
  'grubbs-test': grubbsTest,
  'mahalanobis-distance': mahalanobisDistance,
  'local-outlier-factor': localOutlierFactor,
  'isolation-forest': isolationForest,
  'one-class-svm': oneClassSvm,
  'autoencoder-anomaly': autoencoderAnomaly,
  'data-drift-detection': dataDriftDetection,
  ecod,
  'matrix-profile': matrixProfile,
  'fuzzy-matching': fuzzyMatching,
  'survey-data-checks': surveyDataChecks,
  'careless-responses': carelessResponses,
  'multiple-imputation': multipleImputation,
  'winsorising': winsorising,
  'power-transforms': powerTransforms,
  'cross-tab': crossTab,
  'net-promoter-score': netPromoterScore,
  'survey-weighting': surveyWeighting,
};
export default details;
