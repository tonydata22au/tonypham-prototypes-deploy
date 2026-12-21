import type { MethodDetail } from '../types';
import centrality from './methods/centrality';
import pagerank from './methods/pagerank';
import communityDetection from './methods/community-detection';
import linkPrediction from './methods/link-prediction';
import dijkstra from './methods/dijkstra';
import maxFlowMinCut from './methods/max-flow-min-cut';
import gnn from './methods/gnn';
import node2vec from './methods/node2vec';
import moransI from './methods/morans-i';
import getisOrd from './methods/getis-ord';
import gwr from './methods/gwr';
import fft from './methods/fft';
import wavelets from './methods/wavelets';
import dtw from './methods/dtw';
import mgwr from './methods/mgwr';
import rocket from './methods/rocket';

const details: Record<string, MethodDetail> = {
  centrality: centrality,
  pagerank: pagerank,
  'community-detection': communityDetection,
  'link-prediction': linkPrediction,
  dijkstra: dijkstra,
  'max-flow-min-cut': maxFlowMinCut,
  gnn: gnn,
  node2vec: node2vec,
  'morans-i': moransI,
  'getis-ord': getisOrd,
  gwr: gwr,
  fft: fft,
  wavelets: wavelets,
  dtw: dtw,
  mgwr: mgwr,
  rocket: rocket,
};
export default details;
