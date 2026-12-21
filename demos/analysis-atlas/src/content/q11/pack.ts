import type { QuestionPack, TreeNode } from '../types';
import { stubs } from '../stub';
import { tags } from './tags';

const n = (id: string, kind: TreeNode['kind'], label: string, children: string[], extra: Partial<TreeNode> = {}): TreeNode =>
  ({ id, kind, label, children, ...extra });

const nodes: TreeNode[] = [
  n('q11', 'question', 'What are people saying or meaning?', ['q11-source']),
  n('q11-source', 'decision', 'What kind of text do you have?', ['q11-source-lots', 'q11-source-few']),

  n('q11-source-lots', 'answer', 'Thousands of comments, reviews or documents', ['q11-lots-goal']),
  n('q11-lots-goal', 'decision', 'What do you want from it?', ['q11-lots-words', 'q11-lots-topics', 'q11-lots-names', 'q11-lots-feelings', 'q11-lots-label', 'q11-lots-rules', 'q11-lots-group']),
  n('q11-lots-words', 'answer', 'Which words set each document apart', ['m:tf-idf']),
  n('q11-lots-topics', 'answer', 'What topics people talk about', ['m:lda-topic-model', 'm:bertopic']),
  n('q11-lots-names', 'answer', 'Names of people, companies and places', ['m:ner']),
  n('q11-lots-feelings', 'answer', 'How people feel about each part of a product', ['m:aspect-based-sentiment']),
  n('q11-lots-label', 'answer', 'Put each text into a category I choose, with few or no labelled examples', ['m:zero-shot-classification', 'm:setfit', 'm:llm-annotation']),
  n('q11-lots-rules', 'answer', 'Count or score texts with a word list I can read and change', ['m:keyword-coding', 'm:lexicon-sentiment']),
  n('q11-lots-group', 'answer', 'Group texts that mean the same thing', ['m:embedding-clustering']),

  n('q11-source-few', 'answer', 'A small set of interviews, notes or expert opinions', ['q11-few-goal']),
  n('q11-few-goal', 'decision', 'What do you want from it?', ['q11-few-themes', 'q11-few-theory', 'q11-few-cases', 'q11-few-experts', 'q11-few-agree']),
  n('q11-few-themes', 'answer', 'The main themes that keep coming up', ['m:thematic-analysis']),
  n('q11-few-theory', 'answer', 'An explanation built from the data itself', ['m:grounded-theory']),
  n('q11-few-cases', 'answer', 'Which combinations of conditions lead to an outcome across cases', ['m:qca']),
  n('q11-few-experts', 'answer', 'Agreement among experts on an uncertain question', ['m:delphi-method']),
  n('q11-few-agree', 'answer', 'Whether two coders, or a coder and a model, label the text the same way', ['m:inter-rater-agreement']),
];

const R = ['setfit', 'zero-shot-classification', 'llm-annotation'];
const methods = stubs('q11', [
  ['tf-idf', 'TF-IDF', ['term frequency inverse document frequency', 'keyword weighting'], 'Scores each word by how often it appears in a document against how common it is everywhere, so distinctive words stand out.',
    ['which words matter in each document', 'find keywords', 'search documents by relevance', 'which words matter most', 'important words in reviews']],
  ['lda-topic-model', 'LDA topic model', ['latent Dirichlet allocation', 'topic modelling'], 'Finds groups of words that tend to appear together and describes each document as a mix of those topics.',
    ['what are people talking about', 'find themes in many documents', 'sort articles by topic']],
  ['bertopic', 'BERTopic', ['embedding topic model', 'neural topic modelling'], 'Finds topics by grouping texts of similar meaning, then names each topic with its most telling words.',
    ['topics in short messages', 'themes in survey answers', 'modern topic discovery']],
  ['ner', 'Named entity recognition (NER)', ['entity extraction', 'name extraction'], 'Picks out the names of people, organisations, places and dates from free text.',
    ['pull company names out of text', 'find places mentioned', 'extract names from documents']],
  ['aspect-based-sentiment', 'Aspect-based sentiment', ['ABSA', 'feature-level sentiment'], 'Tells you how people feel about each part of a product, such as price, delivery or support, instead of one overall score.',
    ['what do customers like and dislike', 'sentiment per feature', 'reviews say good food but slow service']],
  ['embedding-clustering', 'Embedding clustering (RAG)', ['semantic clustering', 'text embeddings', 'semantic search'], 'Turns each text into numbers that capture its meaning, then groups or searches texts by closeness in meaning.',
    ['group similar comments', 'find texts that mean the same thing', 'search by meaning, not exact words']],
  ['thematic-analysis', 'Thematic analysis', ['theme coding', 'qualitative coding'], 'Reads interviews or notes, tags recurring ideas and groups the tags into themes that answer your question.',
    ['themes in interview notes', 'what keeps coming up in feedback', 'code open-ended answers']],
  ['grounded-theory', 'Grounded theory', ['constant comparison', 'theory from data'], 'Builds an explanation step by step from the data itself by coding it and comparing cases, instead of testing a theory set in advance.',
    ['build a theory from interviews', 'no hypothesis yet', 'explain why something happens from field notes']],
  ['qca', 'Qualitative comparative analysis (QCA)', ['QCA', 'fuzzy-set QCA'], 'Compares a modest number of cases to find which combinations of conditions are linked to an outcome.',
    ['what combination of factors leads to success', 'compare 10 to 50 cases', 'several routes to the same result']],
  ['delphi-method', 'Delphi method', ['Delphi technique', 'expert panel consensus'], 'Gathers expert opinions in several anonymous rounds, sharing the group view each time, until opinions settle.',
    ['ask a panel of experts', 'forecast with no data', 'reach agreement without a meeting']],
  ['setfit', 'SetFit (few-shot text classification)', ['SetFit', 'few-shot classifier'], 'Trains an accurate text classifier from only a handful of labelled examples per category.',
    ['classify text with very few labels', 'only 8 examples per class', 'small labelled set']],
  ['zero-shot-classification', 'Zero-shot text classification (NLI)', ['zero-shot classifier', 'NLI classification'], 'Sorts text into categories you name on the spot, with no labelled examples, by checking whether each category fits.',
    ['classify text with no training data', 'sort feedback into my own categories', 'label text by category names']],
  ['llm-annotation', 'LLM-assisted text annotation', ['AI labelling', 'LLM labelling'], 'Has a language model label a sample of texts that people then check, which speeds up building a labelled set.',
    ['label thousands of comments quickly', 'AI to tag my text', 'cheaper than hand labelling']],
  ['keyword-coding', 'Rule-based keyword (dictionary) coding of open text', ['dictionary coding', 'keyword coding', 'codebook lookup', 'dictionary-based content analysis'], 'Turns open answers into countable codes by matching them against a keyword list you can read and change.',
    ['tag open answers using my own list of terms', 'turn survey replies into categories', 'count answers that mention price']],
  ['inter-rater-agreement', 'Inter-rater agreement (Cohen\'s kappa, Krippendorff\'s alpha)', ['inter-coder reliability', 'Fleiss kappa', 'kappa'], 'Checks that two coders, or a coder and a model, give the same label to the same text more often than luck would explain.',
    ['do my coders label things the same way', 'how reliable are our hand labels', 'is the match between reviewers just luck']],
  ['lexicon-sentiment', 'Lexicon-based sentiment scoring', ['dictionary sentiment', 'VADER', 'polarity score', 'AFINN'], 'Scores each text as positive or negative by adding up the scores of its terms from a fixed list, with no model to train.',
    ['quick positive or negative score for replies', 'sentiment without training a model', 'are the customers happy or angry']],
], R, tags);

export const pack: QuestionPack = {
  id: 'q11', title: 'Text & qualitative meaning', question: 'What are people saying or meaning?',
  icon: 'message-square-text', nodes, methods,
};
