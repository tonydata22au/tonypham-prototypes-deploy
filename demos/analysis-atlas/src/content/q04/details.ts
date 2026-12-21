import type { MethodDetail } from '../types';
import elasticNet from './methods/elastic-net';
import gam from './methods/gam';
import kriging from './methods/kriging';
import lasso from './methods/lasso';
import loess from './methods/loess';
import olsRegression from './methods/ols-regression';
import polynomialRegression from './methods/polynomial-regression';
import quantileRegression from './methods/quantile-regression';
import ridge from './methods/ridge';
import robustRegression from './methods/robust-regression';
import svr from './methods/svr';
import mars from './methods/mars';
import decisionTree from './methods/decision-tree';
import randomForest from './methods/random-forest';
import xgboost from './methods/xgboost';
import lightgbm from './methods/lightgbm';
import catboost from './methods/catboost';
import tabnet from './methods/tabnet';
import poissonRegression from './methods/poisson-regression';
import negativeBinomialRegression from './methods/negative-binomial-regression';
import zeroInflated from './methods/zero-inflated';
import logisticRegression from './methods/logistic-regression';
import probit from './methods/probit';
import linearDiscriminantAnalysis from './methods/linear-discriminant-analysis';
import qda from './methods/qda';
import naiveBayes from './methods/naive-bayes';
import knn from './methods/knn';
import svm from './methods/svm';
import probabilityCalibration from './methods/probability-calibration';
import autogluonStacking from './methods/autogluon-stacking';
import conformalPrediction from './methods/conformal-prediction';
import tabpfn from './methods/tabpfn';

import ordinalLogisticRegression from './methods/ordinal-logistic-regression';
import multinomialLogisticRegression from './methods/multinomial-logistic-regression';
import tweedieGlm from './methods/tweedie-glm';
import tobitRegression from './methods/tobit-regression';
import priceElasticity from './methods/price-elasticity';
import classImbalance from './methods/class-imbalance';
import classifierEvaluation from './methods/classifier-evaluation';
import crossValidation from './methods/cross-validation';
const details: Record<string, MethodDetail> = {
  'ols-regression': olsRegression,
  'polynomial-regression': polynomialRegression,
  ridge, lasso, 'elastic-net': elasticNet,
  'quantile-regression': quantileRegression,
  'robust-regression': robustRegression,
  svr, kriging, gam, loess,
  mars, 'decision-tree': decisionTree, 'random-forest': randomForest, xgboost, lightgbm, catboost, tabnet, 'poisson-regression': poissonRegression, 'negative-binomial-regression': negativeBinomialRegression, 'zero-inflated': zeroInflated,
  'logistic-regression': logisticRegression, probit, 'linear-discriminant-analysis': linearDiscriminantAnalysis, qda, 'naive-bayes': naiveBayes, knn, svm, 'probability-calibration': probabilityCalibration, 'autogluon-stacking': autogluonStacking, 'conformal-prediction': conformalPrediction, tabpfn,
  'ordinal-logistic-regression': ordinalLogisticRegression,
  'multinomial-logistic-regression': multinomialLogisticRegression,
  'tweedie-glm': tweedieGlm,
  'tobit-regression': tobitRegression,
  'price-elasticity': priceElasticity,
  'class-imbalance': classImbalance,
  'classifier-evaluation': classifierEvaluation,
  'cross-validation': crossValidation,
};
export default details;
