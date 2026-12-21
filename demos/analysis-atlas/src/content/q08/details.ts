import type { MethodDetail } from '../types';
import kMeans from './methods/k-means';
import kMedoids from './methods/k-medoids';
import kPrototypes from './methods/k-prototypes';
import fuzzyCMeans from './methods/fuzzy-c-means';
import gmm from './methods/gmm';
import hierarchicalClustering from './methods/hierarchical-clustering';
import birch from './methods/birch';
import dbscan from './methods/dbscan';
import hdbscan from './methods/hdbscan';
import optics from './methods/optics';
import spectralClustering from './methods/spectral-clustering';
import deepEmbeddedClustering from './methods/deep-embedded-clustering';
import pca from './methods/pca';
import kernelPca from './methods/kernel-pca';
import svd from './methods/svd';
import ica from './methods/ica';
import nmf from './methods/nmf';
import tSne from './methods/t-sne';
import umap from './methods/umap';
import mds from './methods/mds';
import pacmap from './methods/pacmap';
import factorAnalysis from './methods/factor-analysis';
import cca from './methods/cca';
import pls from './methods/pls';
import correspondenceAnalysis from './methods/correspondence-analysis';
import irt from './methods/irt';
import latentClassAnalysis from './methods/latent-class-analysis';
import cronbachsAlpha from './methods/cronbachs-alpha';
import featureScaling from './methods/feature-scaling';
import clusterQualityChecks from './methods/cluster-quality-checks';

const details: Record<string, MethodDetail> = {
  'k-means': kMeans,
  'k-medoids': kMedoids,
  'k-prototypes': kPrototypes,
  'fuzzy-c-means': fuzzyCMeans,
  gmm,
  'hierarchical-clustering': hierarchicalClustering,
  birch,
  dbscan,
  hdbscan,
  optics,
  'spectral-clustering': spectralClustering,
  'deep-embedded-clustering': deepEmbeddedClustering,
  pca: pca,
  'kernel-pca': kernelPca,
  svd: svd,
  ica: ica,
  nmf: nmf,
  't-sne': tSne,
  umap: umap,
  mds: mds,
  pacmap: pacmap,
  'factor-analysis': factorAnalysis,
  cca: cca,
  pls: pls,
  'correspondence-analysis': correspondenceAnalysis,
  irt: irt,
  'latent-class-analysis': latentClassAnalysis,
  'cronbachs-alpha': cronbachsAlpha,
  'feature-scaling': featureScaling,
  'cluster-quality-checks': clusterQualityChecks,
};
export default details;
