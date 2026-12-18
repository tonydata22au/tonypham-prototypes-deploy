import { mode } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { barsChart, tex, unifPool } from '../sim';

const detail: MethodDetail = {
  id: 'mode',
  analogy: 'A shoe shop wants to know which size to stock the most. The average size of all customers might be 8.3, a size nobody sells. The mode is the size that most people actually buy, and that is the shelf to fill.',
  formula: {
    latex: '\\sym{mode}{\\text{mode}} = \\underset{v}{\\arg\\max}\\ \\sym{count}{\\text{count}(v)}',
    symbols: {
      mode: 'The mode: the value that shows up most often',
      count: 'How many times a given value v appears in your column',
    },
    substituted: (o) => `\\text{mode} = ${tex(o.values.mode, 0)}\\ \\text{(${tex(o.values.top, 0)}\\ \\text{of}\\ ${tex(o.values.n, 0)})}`,
  },
  howToUse: {
    inputs: ['One column of categories or whole numbers, such as shoe sizes, plan tiers or star ratings', 'Works with text labels too, which the mean and median cannot do', 'A column of exact decimals rarely repeats, so group it into bands first'],
    steps: [
      'Count how many times each distinct value appears.',
      'Pick the value with the highest count. If two tie, report both.',
      'Say how big its share is. A mode holding 60% of rows tells a story; one holding 12% barely does.',
    ],
  },
  keyMetrics: [
    { name: 'Mode', range: 'any value that appears in the data', meaning: 'The most common value.' },
    { name: 'Share of rows at the mode', range: '0 to 100%', meaning: 'How dominant the mode is. A low share means no value really stands out.' },
    { name: 'Ties', range: '1 or more', meaning: 'How many values tie for the top. More than one means the data has several peaks.' },
  ],
  benefits: [
    'The only "typical value" that works for labels such as colours, cities or plan names.',
    'Gives a value that really occurs, unlike a mean that may land between values.',
    'Cannot be moved by extremes.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the mode holds at least 40% of the rows', metric: 'share', op: 'gte', value: 0.4, means: 'one value clearly dominates: the mode is a good headline' },
      { when: 'the mode holds under 40% of the rows', metric: 'share', op: 'lt', value: 0.4, means: 'no value stands out: the mode alone says little, so show the full counts' },
    ],
    answerTheQuestion: 'The mode answers "what is the most common value?". It says nothing about the rest of the values.',
    nextAction: 'Show the bar chart of counts next to the mode. For numeric columns, also report the median and spread.',
  },
  fitsWhen: [
    'Your column holds labels such as colours, cities or plan names.',
    'You want a value that really occurs in the data, not one between values.',
    'Extreme values must not move the answer.',
  ],
  assumptions: [
    { text: 'Values repeat. Exact decimals rarely do, so group them into bands first.' },
    { text: 'The counts are not almost equal: with a flat spread one extra row can change the mode.' },
    { text: 'Several values can tie. Report all of them.' },
  ],
  alternatives: [
    { id: 'median', pickWhen: 'When the column holds numbers and you want the middle value, not the most common one.' },
    { id: 'mean', pickWhen: 'When the column holds numbers and every value should count toward the answer.' },
  ],
  cues: { sql: 'SELECT plan, COUNT(*) AS n FROM customers GROUP BY plan ORDER BY n DESC LIMIT 1;', tool: 'Pivot table: count of rows by value, sorted largest first.' },
  watchOutFor: [
    'With a flat spread of counts the mode is almost arbitrary: a single extra row can change it.',
    'Several values can tie. Report all of them rather than picking one.',
    'For decimals, the mode of raw values is meaningless. Round or group the values first.',
    'It ignores everything except the top value, so the data can look very different around it.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
sizes = rng.choice([6, 7, 8, 9, 10], size=40, p=[0.1, 0.2, 0.4, 0.2, 0.1])
res = stats.mode(sizes)
print(f"mode = {res.mode}, appears {res.count} times out of {len(sizes)}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which shoe size should a store stock the most of?',
      whatTheyDid: 'A shoe retailer counts one season of sales by size and orders the most common size in the largest quantity, then checks the share to decide how much shelf to give the neighbouring sizes.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.mode' },
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'pandas.Series.mode' },
  ],
  sandbox: {
    prep: ['Group exact decimals into bands before counting.', 'Make labels consistent, such as "NY" and "New York".', 'Decide how to report ties, and list every tied value.'],
    sliderHelp: {
      n: { meaning: 'How many rows the column holds.', fromData: 'Count the filled rows in your column.' },
      kinds: { meaning: 'How many different values or labels appear in the column.', fromData: 'Count the distinct values in your column, for example with a pivot table.' },
      popular: { meaning: 'Which value is the favourite, by its place in the list.', fromData: 'Count each value, sort from largest to smallest, and note which one comes first.' },
      share: { meaning: 'How much more often the favourite appears than the other values.', fromData: 'Divide the favourite value\'s row count by the total number of rows.' },
    },
    kind: 'mode', mode: 'real', headline: 'mode',
    params: [
      { key: 'n', label: 'How many rows', min: 5, max: 300, step: 1, default: 60 },
      { key: 'kinds', label: 'How many different values exist', min: 2, max: 12, step: 1, default: 6 },
      { key: 'popular', label: 'Which value is the favourite', min: 1, max: 12, step: 1, default: 3 },
      { key: 'share', label: 'How much the favourite is preferred', min: 0.05, max: 0.9, step: 0.05, default: 0.4 },
    ],
    labels: { mode: 'Mode', share: 'Share of rows at the mode' },
    compute: (p, rng) => {
      const u = unifPool(rng, 300), kinds = Math.round(p.kinds), fav = Math.min(Math.round(p.popular), kinds);
      const rest = (1 - p.share) / (kinds - 1); // the other values split what is left evenly
      const rows = u.slice(0, Math.round(p.n)).map((v) => {
        if (v < p.share) return fav;
        const k = Math.min(kinds - 2, Math.floor((v - p.share) / rest)); // which of the other values
        return k + 1 >= fav ? k + 2 : k + 1;
      });
      const counts = Array.from({ length: kinds }, (_, i) => rows.filter((r) => r === i + 1).length), top = Math.max(...counts);
      return {
        values: { mode: mode(rows), share: top / rows.length, top, n: rows.length, ties: counts.filter((c) => c === top).length },
        chart: barsChart(counts.map((c, i) => [`Value ${i + 1}`, c] as [string, number])),
      };
    },
  },
};
export default detail;
