import type { MethodDetail } from '../types';
import funnelDecomposition from './methods/funnel-decomposition';
import prefixspan from './methods/prefixspan';
import markovChain from './methods/markov-chain';
import processMining from './methods/process-mining';
import marketingMixModel from './methods/marketing-mix-model';
import shapleyAttribution from './methods/shapley-attribution';
import shap from './methods/shap';
import lime from './methods/lime';
import alePlots from './methods/ale-plots';
import counterfactualExplanations from './methods/counterfactual-explanations';
import predictiveProcessMonitoring from './methods/predictive-process-monitoring';
import permutationImportance from './methods/permutation-importance';
import priceVolumeMix from './methods/price-volume-mix';
import heuristicAttribution from './methods/heuristic-attribution';
import markovAttribution from './methods/markov-attribution';

const details: Record<string, MethodDetail> = {
  'funnel-decomposition': funnelDecomposition,
  prefixspan,
  'markov-chain': markovChain,
  'process-mining': processMining,
  'marketing-mix-model': marketingMixModel,
  'shapley-attribution': shapleyAttribution,
  shap,
  lime,
  'ale-plots': alePlots,
  'counterfactual-explanations': counterfactualExplanations,
  'predictive-process-monitoring': predictiveProcessMonitoring,
  'permutation-importance': permutationImportance,
  'price-volume-mix': priceVolumeMix,
  'heuristic-attribution': heuristicAttribution,
  'markov-attribution': markovAttribution,
};
export default details;
