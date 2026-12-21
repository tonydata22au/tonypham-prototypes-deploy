import type { MethodDetail } from '../../types';
import { barsChart, normPool, tex } from '../sim';

const SLOT = 20; // the largest cluster any slider allows: person j of cluster c reads fixed draw c * SLOT + j

const detail: MethodDetail = {
  id: 'survey-design-estimation',
  analogy: 'You survey 20 shops, and ask 15 customers in each. Customers of the same shop tend to answer alike, so 300 answers carry less news than 300 strangers would. A plain formula treats them as 300 strangers and gives an error bar that is too small. Design-based estimation counts each shop as one unit and weighs each answer by how many people it stands for.',
  formula: {
    latex: '\\hat{\\bar y} = \\dfrac{\\sum \\sym{w}{w_i}\\,y_i}{\\sum w_i},\\qquad \\text{SE} = \\sqrt{\\dfrac{\\sym{C}{C}}{C-1}\\sum_{c} \\sym{z}{z_c}^{2}},\\qquad z_c = \\sum_{i\\in c}\\dfrac{w_i\\,(y_i-\\hat{\\bar y})}{\\sum w_i}',
    symbols: {
      w: 'The survey weight of one answer: how many people in the whole group that answer stands for',
      C: 'The number of clusters (shops, schools, households) in the sample',
      z: 'One cluster\'s total of weighted gaps from the estimate. A cluster that pulls hard in one direction gives a large value.',
    },
    substituted: (o, p) => `\\hat{\\bar y} = ${tex(o.values.est, 1)},\\ C = ${tex(p.clusters, 0)},\\ \\text{SE}_{\\text{design}} = ${tex(o.values.se, 2)},\\ \\text{SE}_{\\text{plain}} = ${tex(o.values.seNaive, 2)}`,
  },
  howToUse: {
    inputs: ['One column with the answer or score for each person', 'One column with the survey weight of each person', 'One column saying which cluster (shop, school, household) each person belongs to'],
    steps: [
      'Compute the weighted average: multiply each answer by its weight, add them up, and divide by the total weight.',
      'For each person, compute the weight times the gap between their answer and that average, divided by the total weight.',
      'Add those values up inside each cluster. Then combine the cluster totals with the formula to get the standard error.',
      'Compare with the plain formula. If the design-based error bar is clearly bigger, report the design-based one.',
    ],
  },
  keyMetrics: [
    { name: 'Weighted estimate', range: 'same units as your answers', meaning: 'The average after each answer is weighted to match the group you want to describe.' },
    { name: 'Design-based standard error', range: '0 or more', meaning: 'How much the estimate would wobble from one survey draw to the next, counting clusters and weights.' },
    { name: 'Design effect', range: '0 or more', meaning: 'The design-based error variance divided by the plain one. As a rough guide, 1 means the design costs nothing, and 2 means you have about half the information you thought.' },
  ],
  benefits: [
    'Gives honest error bars when answers come in clusters or carry unequal weights.',
    'Shows how much information the survey design costs you, through the design effect.',
    'Uses only the answers, the weights and the cluster labels you already have.',
    'The same steps work for averages, percentages and totals.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the design effect is below 1.2 (a rough guide, not a standard)', metric: 'deff', op: 'lt', value: 1.2, means: 'the plain error bar is close to the honest one, so the design hardly matters here' },
      { when: 'the design effect is 1.2 up to 2 (a rough guide, not a standard)', metric: 'deff', op: 'between', value: [1.2, 2], means: 'the plain error bar is noticeably too small: report the design-based one' },
      { when: 'the design effect is above 2 (a rough guide, not a standard)', metric: 'deff', op: 'gt', value: 2, means: 'the plain error bar is far too small: your effective sample is under half of the rows you hold' },
    ],
    answerTheQuestion: 'The weighted estimate describes the whole group, and the design-based error bar says how far it could be off. Quote that error bar, not the plain one, in any report.',
    nextAction: 'If the design effect is large, plan to survey more clusters rather than more people per cluster. Add more clusters if you need a tighter range.',
  },
  watchOutFor: [
    'This sketch treats the sample as one stage with no strata. Real designs with strata need the formula applied inside each stratum, then added up.',
    'With very few clusters the error bar itself is shaky. Count your clusters before trusting it.',
    'Weights must come from the survey design or be built from it. Weights tuned to make the numbers look good break the method.',
    'Dropping people with missing answers changes the weights. Treat missing answers on purpose, not by accident.',
  ],
  fitsWhen: [
    'Your survey used weights, strata or clusters and a plain error-bar formula would understate the wobble.',
    'You must report percentages or averages for a whole population with an honest margin of error.',
    'You have a column for the weight and one for the cluster of each person.',
  ],
  assumptions: [
    { text: 'You hold enough survey answers in total. As a rule of thumb, at least 100 rows.', check: 'min-rows' },
    { text: 'Each answer has a survey weight that reflects how the sample was drawn.' },
    { text: 'Clusters were picked by chance, so different clusters are independent of each other.' },
    { text: 'There are enough clusters for the error bar to be steady.' },
  ],
  fixedConstants: [],
  alternatives: [
    { id: 'wilson-interval', pickWhen: 'When it is a plain yes/no share from a simple random sample, with no weights or clusters.' },
    { id: 'one-sample-t-test', pickWhen: 'When it is an average from a simple random sample, with no weights or clusters.' },
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
C, m = 20, 15                                   # 20 clusters, 15 people each
cluster = np.repeat(np.arange(C), m)
a = rng.normal(0, 1, C)                         # shared cluster effect
y = 50 + 10 * (0.6 * a[cluster] + 0.8 * rng.normal(0, 1, C * m))
w = np.exp(0.5 * rng.normal(0, 1, C * m))       # unequal survey weights

est = np.sum(w * y) / np.sum(w)                 # weighted mean
z_i = w * (y - est) / np.sum(w)                 # linearised value per person
z_c = np.bincount(cluster, weights=z_i)         # cluster totals
se = np.sqrt(C / (C - 1) * np.sum(z_c ** 2))    # design-based standard error
se_plain = y.std(ddof=1) / np.sqrt(len(y))      # plain formula, ignores weights and clusters
print(f"estimate {est:.2f}, design SE {se:.2f}, plain SE {se_plain:.2f}, design effect {(se / se_plain) ** 2:.2f}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'What share of households in a region have broadband, when 20 villages were picked and 15 households asked in each?',
      whatTheyDid: 'An analyst weights each household by how many it stands for, adds the weighted gaps inside each village, and uses those village totals to get the margin of error.',
    },
    {
      kind: 'typical',
      question: 'What is average satisfaction across all customers, when the survey oversampled one small segment?',
      whatTheyDid: 'The team applies the weights that undo the oversampling, computes the weighted average, and reports the design-based error bar next to it.',
    },
  ],
  repos: [
    { fullName: 'samplics-org/samplics', role: 'implements', module: 'samplics.estimation.TaylorEstimator' },
  ],
  sandbox: {
    prep: ['Put the answer in one column, the survey weight in another and the cluster label in a third.', 'Delete blank cells and rows missing a weight or a cluster label.', 'Count how many clusters you have and how many people sit in each.'],
    kind: 'survey-design-estimation', mode: 'illustrative', headline: 'deff',
    params: [
      { key: 'clusters', label: 'Number of clusters', min: 5, max: 30, step: 1, default: 20, meaning: 'How many shops, schools or households the survey picked.', fromData: 'The number of different values in your cluster column.' },
      { key: 'perCluster', label: 'People per cluster', min: 5, max: 20, step: 1, default: 15, meaning: 'How many people answered in each cluster.', fromData: 'The number of rows for one cluster label in your file.' },
      { key: 'rho', label: 'How alike people in a cluster are', min: 0, max: 0.6, step: 0.05, default: 0.3, meaning: 'Zero means people in a cluster answer like strangers. Higher means they tend to give the same answer.', fromData: 'Compare the average answer of each cluster: the more they differ from each other, the higher this is.' },
      { key: 'wspread', label: 'How unequal the weights are', min: 0, max: 1.5, step: 0.1, default: 0.5, meaning: 'Zero means every person stands for the same number of people. Higher means a few answers carry far more weight.', fromData: 'The largest weight in your weight column divided by the smallest.' },
      { key: 'link', label: 'How much high-weight people answer differently', min: -1, max: 1, step: 0.1, default: 0.3, meaning: 'Zero means weights do not relate to the answer. Away from zero, people with large weights score higher or lower.', fromData: 'Compare the average answer of people in the top quarter of weights with those in the bottom quarter.' },
    ],
    labels: { deff: 'Design effect', est: 'Weighted estimate', plain: 'Plain average', se: 'Design-based standard error', seNaive: 'Plain standard error' },
    compute: (p, rng) => {
      // Fixed draws up front: cluster effects, person noise and weight draws never reshuffle when a slider moves.
      const a = normPool(rng, 30), e = normPool(rng, 30 * SLOT), g = normPool(rng, 30 * SLOT);
      const C = Math.round(p.clusters), m = Math.round(p.perCluster);
      const cl: number[] = [], y: number[] = [], w: number[] = [];
      for (let c = 0; c < C; c++) for (let j = 0; j < m; j++) {
        const i = c * SLOT + j;
        cl.push(c); w.push(Math.exp(p.wspread * g[i]));
        y.push(50 + 10 * (Math.sqrt(p.rho) * a[c] + Math.sqrt(1 - p.rho) * e[i]) + 10 * p.link * g[i]);
      }
      const N = y.length, sw = w.reduce((s, v) => s + v, 0), est = y.reduce((s, v, i) => s + w[i] * v, 0) / sw;
      const zc = new Array(C).fill(0);
      y.forEach((v, i) => { zc[cl[i]] += (w[i] * (v - est)) / sw; });
      const se = Math.sqrt((C / (C - 1)) * zc.reduce((s, v) => s + v * v, 0));
      const plain = y.reduce((s, v) => s + v, 0) / N, sd = Math.sqrt(y.reduce((s, v) => s + (v - plain) ** 2, 0) / (N - 1)), seNaive = sd / Math.sqrt(N);
      return {
        values: { deff: (se / seNaive) ** 2, est, plain, se, seNaive },
        chart: barsChart([['Plain standard error', seNaive], ['Design-based standard error', se]]),
      };
    },
  },
};
export default detail;
