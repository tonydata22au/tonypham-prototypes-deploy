import type { MethodDetail } from '../types';
import tfIdf from './methods/tf-idf';
import ldaTopicModel from './methods/lda-topic-model';
import bertopic from './methods/bertopic';
import ner from './methods/ner';
import aspectBasedSentiment from './methods/aspect-based-sentiment';
import embeddingClustering from './methods/embedding-clustering';
import thematicAnalysis from './methods/thematic-analysis';
import groundedTheory from './methods/grounded-theory';
import qca from './methods/qca';
import delphiMethod from './methods/delphi-method';
import setfit from './methods/setfit';
import zeroShotClassification from './methods/zero-shot-classification';
import llmAnnotation from './methods/llm-annotation';
import lexiconSentiment from './methods/lexicon-sentiment';
import interRaterAgreement from './methods/inter-rater-agreement';
import keywordCoding from './methods/keyword-coding';

const details: Record<string, MethodDetail> = {
  'tf-idf': tfIdf,
  'lda-topic-model': ldaTopicModel,
  bertopic,
  ner,
  'aspect-based-sentiment': aspectBasedSentiment,
  'embedding-clustering': embeddingClustering,
  'thematic-analysis': thematicAnalysis,
  'grounded-theory': groundedTheory,
  qca,
  'delphi-method': delphiMethod,
  setfit,
  'zero-shot-classification': zeroShotClassification,
  'llm-annotation': llmAnnotation,
  'lexicon-sentiment': lexiconSentiment,
  'inter-rater-agreement': interRaterAgreement,
  'keyword-coding': keywordCoding,
};
export default details;
