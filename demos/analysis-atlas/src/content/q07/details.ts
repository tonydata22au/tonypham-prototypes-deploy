import type { MethodDetail } from '../types';
import garch from './methods/garch';
import stationarityTests from './methods/stationarity-tests';
import johansenCointegration from './methods/johansen-cointegration';
import grangerCausality from './methods/granger-causality';
import changepointDetection from './methods/changepoint-detection';
import panelEffects from './methods/panel-effects';
import mixedEffects from './methods/mixed-effects';
import chronos from './methods/chronos';
import deepar from './methods/deepar';
import hierarchicalReconciliation from './methods/hierarchical-reconciliation';
import timesfm from './methods/timesfm';
import arima from './methods/arima';
import arimax from './methods/arimax';
import holtWinters from './methods/holt-winters';
import kalmanFilter from './methods/kalman-filter';
import movingAverage from './methods/moving-average';
import prophet from './methods/prophet';
import sarima from './methods/sarima';
import stlDecomposition from './methods/stl-decomposition';
import tbats from './methods/tbats';
import varModel from './methods/var-model';
import vecm from './methods/vecm';
import seasonalNaive from './methods/seasonal-naive';
import ets from './methods/ets';
import croston from './methods/croston';
import thetaMethod from './methods/theta-method';
import forecastBacktesting from './methods/forecast-backtesting';
import bassDiffusion from './methods/bass-diffusion';

const details: Record<string, MethodDetail> = {
  'moving-average': movingAverage,
  'holt-winters': holtWinters,
  'stl-decomposition': stlDecomposition,
  'kalman-filter': kalmanFilter,
  arima,
  sarima,
  arimax,
  'var-model': varModel,
  vecm,
  prophet,
  tbats,
  garch,
  'stationarity-tests': stationarityTests,
  'johansen-cointegration': johansenCointegration,
  'granger-causality': grangerCausality,
  'changepoint-detection': changepointDetection,
  'panel-effects': panelEffects,
  'mixed-effects': mixedEffects,
  chronos,
  deepar,
  'hierarchical-reconciliation': hierarchicalReconciliation,
  timesfm,
  'seasonal-naive': seasonalNaive,
  'ets': ets,
  'croston': croston,
  'theta-method': thetaMethod,
  'forecast-backtesting': forecastBacktesting,
  'bass-diffusion': bassDiffusion,
};
export default details;
