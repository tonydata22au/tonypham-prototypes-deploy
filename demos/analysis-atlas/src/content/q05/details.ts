import type { MethodDetail } from '../types';
import kaplanMeierEstimator from './methods/kaplan-meier-estimator';
import nelsonAalen from './methods/nelson-aalen';
import logRankTest from './methods/log-rank-test';
import coxPh from './methods/cox-ph';
import timeVaryingCox from './methods/time-varying-cox';
import aftModel from './methods/aft-model';
import fineGray from './methods/fine-gray';
import deepsurv from './methods/deepsurv';
import xgboostAft from './methods/xgboost-aft';
import conformalSurvival from './methods/conformal-survival';
import bgNbdClv from './methods/bg-nbd-clv';
import shiftedBetaGeometric from './methods/shifted-beta-geometric';
import randomSurvivalForest from './methods/random-survival-forest';

const details: Record<string, MethodDetail> = {
  'kaplan-meier-estimator': kaplanMeierEstimator,
  'nelson-aalen': nelsonAalen,
  'log-rank-test': logRankTest,
  'cox-ph': coxPh,
  'time-varying-cox': timeVaryingCox,
  'aft-model': aftModel,
  'fine-gray': fineGray,
  deepsurv,
  'xgboost-aft': xgboostAft,
  'conformal-survival': conformalSurvival,
  'bg-nbd-clv': bgNbdClv,
  'shifted-beta-geometric': shiftedBetaGeometric,
  'random-survival-forest': randomSurvivalForest,
};
export default details;
