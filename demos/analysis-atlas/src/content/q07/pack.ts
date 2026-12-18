import type { QuestionPack, TreeNode } from '../types';
import { stubs } from '../stub';
import { tags } from './tags';

const n = (id: string, kind: TreeNode['kind'], label: string, children: string[], extra: Partial<TreeNode> = {}): TreeNode =>
  ({ id, kind, label, children, ...extra });

const nodes: TreeNode[] = [
  n('q07', 'question', 'Where is it headed?', ['q07-what']),
  n('q07-what', 'decision', 'What do you want to do with numbers over time?',
    ['q07-what-pattern', 'q07-what-forecast', 'q07-what-swings', 'q07-what-check', 'q07-what-link', 'q07-what-shift', 'q07-what-groups']),

  n('q07-what-pattern', 'answer', 'See the real trend and seasons under the noise', ['m:moving-average', 'm:stl-decomposition', 'm:kalman-filter']),

  n('q07-what-forecast', 'answer', 'Forecast what comes next', ['q07-forecast-shape']),
  n('q07-forecast-shape', 'decision', 'What does your history look like?',
    ['q07-forecast-quick', 'q07-forecast-steady', 'q07-forecast-season', 'q07-forecast-helpers', 'q07-forecast-tied', 'q07-forecast-many', 'q07-forecast-levels']),
  n('q07-forecast-quick', 'answer', 'A trend, with or without a repeating pattern, and I want a quick forecast', ['m:holt-winters', 'm:prophet', 'm:ets', 'm:theta-method'], { probe: 'trend' }),
  n('q07-forecast-steady', 'answer', 'Today depends on the last few days with no strong season, or sales are mostly zero days', ['m:arima', 'm:croston'], { probe: 'flat' }),
  n('q07-forecast-season', 'answer', 'A clear repeating season, such as every week or every year', ['m:sarima', 'm:tbats', 'm:seasonal-naive'], { probe: 'seasonal' }),
  n('q07-forecast-helpers', 'answer', 'Other numbers help explain it, such as promotions or weather', ['m:arimax']),
  n('q07-forecast-tied', 'answer', 'Several series push each other, such as sales and ad spend', ['m:var-model', 'm:vecm']),
  n('q07-forecast-many', 'answer', 'Thousands of series, or a new series with little history', ['m:chronos', 'm:deepar', 'm:timesfm', 'm:bass-diffusion']),
  n('q07-forecast-levels', 'answer', 'Forecasts at several levels must add up, such as store and total', ['m:hierarchical-reconciliation']),

  n('q07-what-swings', 'answer', 'How jumpy the swings will be, not just the average', ['m:garch']),
  n('q07-what-check', 'answer', 'Check the series, or check how good a forecast really is', ['m:stationarity-tests', 'm:forecast-backtesting'], { probe: 'trend' }),

  n('q07-what-link', 'answer', 'Whether two series move together or one leads the other', ['q07-link-kind']),
  n('q07-link-kind', 'decision', 'How are the two series linked?', ['q07-link-tied', 'q07-link-leads']),
  n('q07-link-tied', 'answer', 'Both wander, but they seem tied together in the long run', ['m:johansen-cointegration']),
  n('q07-link-leads', 'answer', 'What one did in the past helps predict the other', ['m:granger-causality']),

  n('q07-what-shift', 'answer', 'Find when the pattern suddenly changed', ['m:changepoint-detection']),
  n('q07-what-groups', 'answer', 'Many people or places, each measured repeatedly', ['m:panel-effects', 'm:mixed-effects']),
];

const R = ['chronos', 'deepar', 'hierarchical-reconciliation', 'timesfm'];
const methods = stubs('q07', [
  ['moving-average', 'Moving average', ['rolling average', 'running mean', 'smoothing'], 'Averages the last few values at each step so the ups and downs even out and the trend shows.',
    ['smooth out my daily numbers', 'show the trend not the noise', 'seven-day rolling average', 'too jumpy to read']],
  ['holt-winters', 'Holt-Winters', ['triple exponential smoothing', 'exponential smoothing'], 'Forecasts by blending the latest level, trend and repeating season, giving recent days more weight than old ones.',
    ['forecast next quarter with a trend and season', 'simple forecast for monthly sales', 'weekly pattern forecast']],
  ['stl-decomposition', 'STL decomposition', ['seasonal decomposition', 'trend and season split'], 'Splits a series into a trend, a repeating season and what is left over, so you can see each part on its own.',
    ['separate the trend from the season', 'what is normal for this time of year', 'spot the unusual leftovers']],
  ['kalman-filter', 'Kalman filter', ['Kalman smoothing', 'state space filter'], 'Keeps a running best guess of the true value from noisy readings and updates it as each new reading arrives.',
    ['noisy sensor readings', 'track the true level live', 'combine a prediction with a measurement']],
  ['arima', 'ARIMA', ['ARMA', 'Box-Jenkins'], 'Forecasts from the last few values and the last few mistakes, after removing any steady upward or downward drift.',
    ['forecast from past values only', 'classic forecast with no season', 'tomorrow depends on today']],
  ['sarima', 'SARIMA', ['seasonal ARIMA'], 'ARIMA with an added repeating season, so it learns that this month looks like the same month last year.',
    ['monthly numbers with a yearly pattern', 'forecast with a strong season', 'weekly cycle in demand']],
  ['arimax', 'ARIMAX', ['ARIMA with regressors', 'dynamic regression'], 'ARIMA that also uses outside numbers such as price or weather to improve the forecast.',
    ['forecast that accounts for promotions', 'use weather to predict demand', 'other columns help predict the series']],
  ['var-model', 'Vector autoregression (VAR)', ['VAR', 'multivariate autoregression'], 'Forecasts several series together, letting each one depend on the recent past of all of them.',
    ['sales and ad spend affect each other', 'forecast several linked series', 'how a shock in one spreads to others']],
  ['vecm', 'Vector error correction (VECM)', ['VECM', 'error correction model'], 'Forecasts several series that wander but stay tied together, pulling them back whenever they drift apart.',
    ['two prices that move together long term', 'series that drift apart then return', 'forecast linked wandering series']],
  ['prophet', 'Prophet', ['Facebook Prophet', 'Meta Prophet'], 'A forgiving forecasting tool that handles holidays, missing days and trend changes with little tuning.',
    ['forecast with holidays', 'business numbers with gaps', 'quick forecast without statistics expertise']],
  ['tbats', 'TBATS', ['BATS', 'multiple seasonality model'], 'Forecasts series with several repeating seasons at once, such as a daily and a weekly pattern.',
    ['daily and weekly cycles together', 'seasons that are not whole numbers', 'hourly data with a weekly pattern']],
  ['garch', 'GARCH / ARCH', ['GARCH', 'ARCH', 'volatility model'], 'Forecasts how wild the swings will be next, since calm and stormy periods tend to come in clusters.',
    ['how risky will tomorrow be', 'volatility of returns', 'calm periods and stormy periods']],
  ['stationarity-tests', 'Stationarity tests (ADF, KPSS)', ['ADF test', 'KPSS test', 'unit root test'], 'Checks whether a series keeps a steady level and spread over time or drifts, which tells you how to model it.',
    ['is my series steady', 'do I need to difference the data', 'does it have a unit root']],
  ['johansen-cointegration', 'Johansen cointegration test', ['cointegration', 'Johansen test'], 'Tests whether several wandering series are tied together by a long-run relationship that they keep returning to.',
    ['two prices that stay close together', 'pairs trading', 'do these series share a long-run link']],
  ['granger-causality', 'Granger causality', ['Granger test', 'predictive causality'], "Tests whether the past of one series helps predict another beyond what the other's own past already does.",
    ['does ad spend lead sales', 'which series moves first', 'does X help predict Y']],
  ['changepoint-detection', 'Changepoint detection (PELT, CUSUM)', ['PELT', 'CUSUM', 'break detection'], 'Finds the moments when the average or spread of a series jumped to a new level.',
    ['when did the pattern change', 'detect a sudden shift', 'find the date something broke', 'when did the pattern suddenly change', 'traffic suddenly changed']],
  ['panel-effects', 'Panel fixed / random effects', ['fixed effects', 'random effects', 'panel regression'], 'Fits one relationship across many people or places measured repeatedly, while allowing each to have its own starting level.',
    ['same stores measured every month', 'effect within each person over time', 'repeated measures on many customers']],
  ['mixed-effects', 'Linear mixed-effects model', ['mixed model', 'multilevel model', 'hierarchical linear model'], 'Fits an overall pattern while letting each person, school or site have its own starting point and slope.',
    ['students nested in schools', 'repeated measures per patient', 'each group has its own baseline']],
  ['chronos', 'Chronos (language-model style forecasting)', ['Chronos forecasting', 'pretrained forecaster'], 'Turns a series into a sentence of tokens and lets a pretrained language-model style network predict the next ones, with no training of your own.',
    ['forecast with no model fitting', 'zero-shot forecast of a new series', 'pretrained forecasting model']],
  ['deepar', 'DeepAR (global probabilistic forecasting)', ['DeepAR', 'probabilistic forecasting network'], 'Trains one neural network on thousands of related series and forecasts each with a range of likely outcomes.',
    ['forecast thousands of products', 'new product with little history', 'range of forecasts for each item']],
  ['hierarchical-reconciliation', 'Hierarchical forecast reconciliation (MinT)', ['MinT', 'forecast reconciliation', 'hierarchical forecasting'], 'Adjusts forecasts made at every level, such as store, region and total, so they add up and each gets more accurate.',
    ['store forecasts must sum to the total', 'forecast by region and by product', 'make levels agree']],
  ['timesfm', 'TimesFM (time-series foundation model)', ['TimesFM', 'time series foundation model'], 'A single pretrained model that forecasts many kinds of series straight away, with no fitting on your data.',
    ['forecast without training', 'one model for lots of different series', 'quick baseline for a new series']],
  ['seasonal-naive', 'Seasonal naive forecast', ['seasonal naive', 'SNAIVE', 'same as last year forecast', 'benchmark forecast'], 'Forecasts each period as the value from the same point in the last cycle, which sets the benchmark every other forecast has to beat.',
    ['forecast next month using same month last year', 'is my forecasting model better than last year repeated', 'simple baseline forecast for seasonal sales', 'predict next week from the same weekday last week', 'what should I compare my forecast against']],
  ['ets', 'ETS (error-trend-seasonal smoothing)', ['AutoETS', 'exponential smoothing state space', 'ETSModel', 'Holt linear trend'], 'Forecasts a series from a smoothed level and trend, each nudged by a share of the latest miss, shown here in its additive trend form.',
    ['forecast next quarter if growth keeps its pace', 'my sales keep drifting up, how do I project them', 'simple trend forecast for many products', 'automatic exponential smoothing forecast', 'forecast without a repeating season']],
  ['croston', "Croston's method", ['Croston', 'SBA', 'ADIDA', 'IMAPA', 'TSB', 'sparse demand', 'intermittent demand'], 'Forecasts slow-moving items that sell rarely, by smoothing the size of a sale and the gap between sales separately, then dividing one by the other.',
    ['forecast for an item that rarely sells', 'most days I sell zero of this product', 'how much stock for slow-moving items', 'forecast spare parts demand', 'sales are lumpy with lots of zero days', 'how many to reorder when sales come in bursts']],
  ['theta-method', 'Theta method', ['Theta', 'AutoTheta', 'ThetaModel'], 'A simple, strong monthly or quarterly forecast that averages a straight trend line with a smoothed line that follows recent swings.',
    ['quick monthly sales forecast', 'simple benchmark forecast to beat', 'forecast next six months with a steady climb', 'forecast many products without tuning each', 'is my fancy forecast better than a simple one', 'predict quarterly sales from history']],
  ['forecast-backtesting', 'Forecast backtesting (time-series cross-validation, MASE)', ['rolling-origin evaluation', 'time series CV', 'MASE', 'MAPE / sMAPE', 'TimeSeriesSplit'], 'Test a forecast on past weeks it has not seen, rolling forward one step at a time, and score it against the simple "same as last period" guess using MASE.',
    ['how good is my sales forecast', 'is my forecast better than just using last week', 'test my forecast on past data', 'which forecasting method is more accurate', 'how far off is my demand forecast', 'compare two forecasts for my products']],
  ['bass-diffusion', 'Bass diffusion model', ['Bass model', 'new-product adoption curve'], 'Forecast how a new product spreads: early adopters buy on their own, then others copy them, giving a hump-shaped sales curve with a peak time and a market size.',
    ['forecast sales for a new product with no history', 'when will my new product sales peak', 'how many people will ever buy my new product', 'how fast will a new launch take off', 'will word of mouth drive my new product', 'predict adoption of a new app or device']],
], R, tags);

export const pack: QuestionPack = {
  id: 'q07', title: 'Forecast & track over time', question: 'How is this evolving, and where is it headed?',
  icon: 'line-chart', nodes, methods,
};
