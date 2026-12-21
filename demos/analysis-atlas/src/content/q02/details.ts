import type { MethodDetail } from '../types';
import mannWhitneyUTest from './methods/mann-whitney-u-test';
import wilcoxonSignedRank from './methods/wilcoxon-signed-rank';
import kruskalWallis from './methods/kruskal-wallis';
import friedmanTest from './methods/friedman-test';
import moodsMedianTest from './methods/moods-median-test';
import signTest from './methods/sign-test';
import chiSquare from './methods/chi-square';
import fisherExact from './methods/fisher-exact';
import mcnemar from './methods/mcnemar';
import cochransQTest from './methods/cochrans-q-test';
import gTest from './methods/g-test';
import mantelHaenszel from './methods/mantel-haenszel';
import ancova from './methods/ancova';
import anova from './methods/anova';
import fTest from './methods/f-test';
import levenesTest from './methods/levenes-test';
import manova from './methods/manova';
import oneSampleTTest from './methods/one-sample-t-test';
import pairedTTest from './methods/paired-t-test';
import tost from './methods/tost';
import twoSampleTTest from './methods/two-sample-t-test';
import welchsTTest from './methods/welchs-t-test';
import alwaysValidPValues from './methods/always-valid-p-values';
import bayesianAbTest from './methods/bayesian-ab-test';
import benjaminiHochberg from './methods/benjamini-hochberg';
import bonferroni from './methods/bonferroni';
import cuped from './methods/cuped';
import deltaMethod from './methods/delta-method';
import fisherCombinedP from './methods/fisher-combined-p';
import groupSequentialDesign from './methods/group-sequential-design';
import randomEffectsMetaAnalysis from './methods/random-effects-meta-analysis';
import sprt from './methods/sprt';
import stoufferZ from './methods/stouffer-z';
import tukeyHsd from './methods/tukey-hsd';
import twoProportionZTest from './methods/two-proportion-z-test';
import sampleSizeCalculation from './methods/sample-size-calculation';
import sampleRatioCheck from './methods/sample-ratio-check';
import bootstrapCi from './methods/bootstrap-ci';
import permutationTest from './methods/permutation-test';
import effectSize from './methods/effect-size';
import wilsonInterval from './methods/wilson-interval';
import holmCorrection from './methods/holm-correction';
import dunnettsTest from './methods/dunnetts-test';
import gamesHowell from './methods/games-howell';
import repeatedMeasuresAnova from './methods/repeated-measures-anova';
import surveyDesignEstimation from './methods/survey-design-estimation';

const details: Record<string, MethodDetail> = {
  'one-sample-t-test': oneSampleTTest,
  'two-sample-t-test': twoSampleTTest,
  'paired-t-test': pairedTTest,
  'welchs-t-test': welchsTTest,
  anova,
  ancova,
  manova,
  'f-test': fTest,
  'levenes-test': levenesTest,
  tost,
  'mann-whitney-u-test': mannWhitneyUTest,
  'wilcoxon-signed-rank': wilcoxonSignedRank,
  'kruskal-wallis': kruskalWallis,
  'friedman-test': friedmanTest,
  'moods-median-test': moodsMedianTest,
  'sign-test': signTest,
  'chi-square': chiSquare,
  'fisher-exact': fisherExact,
  'mcnemar': mcnemar,
  'cochrans-q-test': cochransQTest,
  'g-test': gTest,
  'mantel-haenszel': mantelHaenszel,
  'tukey-hsd': tukeyHsd,
  bonferroni,
  'benjamini-hochberg': benjaminiHochberg,
  sprt,
  'group-sequential-design': groupSequentialDesign,
  cuped,
  'bayesian-ab-test': bayesianAbTest,
  'fisher-combined-p': fisherCombinedP,
  'stouffer-z': stoufferZ,
  'random-effects-meta-analysis': randomEffectsMetaAnalysis,
  'always-valid-p-values': alwaysValidPValues,
  'delta-method': deltaMethod,
  'two-proportion-z-test': twoProportionZTest,
  'sample-size-calculation': sampleSizeCalculation,
  'sample-ratio-check': sampleRatioCheck,
  'bootstrap-ci': bootstrapCi,
  'permutation-test': permutationTest,
  'effect-size': effectSize,
  'wilson-interval': wilsonInterval,
  'holm-correction': holmCorrection,
  'dunnetts-test': dunnettsTest,
  'games-howell': gamesHowell,
  'repeated-measures-anova': repeatedMeasuresAnova,
  'survey-design-estimation': surveyDesignEstimation,
};
export default details;
